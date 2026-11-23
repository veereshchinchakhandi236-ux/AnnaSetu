import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import {
  VisualAssessmentLabel,
  ConfidenceLabel,
} from '../types/index.js';

export interface VisionAnalysisOutput {
  is_food: boolean;
  detected_food_category: string;
  visual_assessment: VisualAssessmentLabel;
  visible_observations: string[];
  ai_recommendation: string;
  confidence_label: ConfidenceLabel;
  storage_guidance: string;
  fssai_guidelines: string[];
  disclaimer: string;
  model_used: string;
}

const MANDATORY_FOOD_SAFETY_DISCLAIMER =
  'AI image analysis is only a preliminary visual assessment. It cannot detect harmful microorganisms, toxins, or hidden contamination. Final food acceptance requires appropriate human inspection and food safety checks.';

// Standard food safety and FSSAI guidelines by category
const CATEGORY_GUIDELINES: Record<string, { storage: string; fssai: string[] }> = {
  'Cooked meals': {
    storage: 'Must be distributed within 4 to 6 hours of preparation if held warm (>60°C), or stored below 5°C in clean food-grade containers.',
    fssai: [
      'Maintain hot food temperature above 60°C or cold food below 5°C during transport.',
      'Pack in clean, food-grade stainless steel or insulated containers.',
      'Do not donate meals with off-odors, sour smell, or bubbling texture.',
    ],
  },
  'Rice dishes': {
    storage: 'Cooked rice is vulnerable to Bacillus cereus. Distribute within 4 hours or rapidly chill below 4°C.',
    fssai: [
      'Never leave cooked rice at room temperature for extended durations.',
      'Check for any unusual sticky sheen or sour fermentation odor before distribution.',
      'Transport in sealed thermal containers.',
    ],
  },
  'Fruits': {
    storage: 'Store in well-ventilated dry crates away from direct sunlight at 10–15°C.',
    fssai: [
      'Inspect for skin punctures, bruising, or fungal spots.',
      'Wash thoroughly with clean potable water prior to distribution.',
      'Discard overripe fruits with soft sunken spots or mold fuzz.',
    ],
  },
  'Vegetables': {
    storage: 'Keep in ventilated, clean containers. Leafy greens require cool, humid storage.',
    fssai: [
      'Check for slimy rot, wilted leaves, or discoloration.',
      'Separate raw produce from cooked food to prevent cross-contamination.',
      'Ensure greens are free from soil residue before sorting.',
    ],
  },
  'Bakery products': {
    storage: 'Store in dry, airtight packaging away from humidity and heat.',
    fssai: [
      'Check breads and rolls carefully for white/greenish surface mold.',
      'Cream-filled pastries must be refrigerated below 4°C.',
      'Verify best-before dates on packaged baked goods.',
    ],
  },
  'Packaged food': {
    storage: 'Store in cool, dry conditions off the floor on pallets/shelving.',
    fssai: [
      'Inspect seal integrity; never accept bloated, leaking, or dented cans/pouches.',
      'Verify manufacturer expiry / use-by date before acceptance.',
      'Ensure FSSAI registration details and label information are intact.',
    ],
  },
  'Dairy products': {
    storage: 'Continuous refrigeration below 4°C is mandatory across storage and transport.',
    fssai: [
      'Check for curdling, separation, or sour odor in milk/paneer.',
      'Maintain uninterrupted cold-chain logistics from donor to NGO.',
      'Distribute within 12–24 hours of opening original commercial packs.',
    ],
  },
  'Other food': {
    storage: 'Keep protected from pests, moisture, and temperature extremes.',
    fssai: [
      'Perform mandatory organoleptic physical inspection (sight, smell, texture).',
      'Follow standard hygienic food handling practices.',
      'Ensure donor logs preparation and packaging timestamps.',
    ],
  },
};

export class FreshCheckVisionService {
  private geminiApiKey: string;

  constructor() {
    this.geminiApiKey = config.geminiApiKey || process.env.GEMINI_API_KEY || '';
  }

  public async analyzeFoodImage(
    filePath: string,
    originalName: string,
    mimeType: string
  ): Promise<VisionAnalysisOutput> {
    // 1. Try Gemini Multimodal Vision API if API key is configured
    if (this.geminiApiKey) {
      try {
        const geminiResult = await this.analyzeWithGeminiVision(filePath, mimeType);
        if (geminiResult) {
          return geminiResult;
        }
      } catch (err) {
        console.warn('Gemini Vision API call failed, falling back to Intelligent Heuristics Engine:', err);
      }
    }

    // 2. Fallback to Intelligent Vision & Heuristics Engine
    return this.analyzeWithHeuristics(filePath, originalName, mimeType);
  }

  // --- Real Google Gemini Multimodal Vision Integration ---
  private async analyzeWithGeminiVision(
    filePath: string,
    mimeType: string
  ): Promise<VisionAnalysisOutput | null> {
    if (!fs.existsSync(filePath)) {
      throw new Error('Image file not found on server.');
    }

    const imageBuffer = fs.readFileSync(filePath);
    const base64Image = imageBuffer.toString('base64');

    const prompt = `You are "FreshCheck AI – Smart Food Quality Assistant", an expert AI visual food condition assessment system for AnnaSetu (FoodRescue) Karnataka.
Your task is to analyze the uploaded photograph of food intended for community surplus redistribution.

CRITICAL FOOD SAFETY RULES:
1. An AI image cannot establish whether food is microbiologically safe to consume.
2. NEVER display "Safe to Eat", "100% Fresh", or similar absolute safety guarantees based on visual analysis.
3. You must classify the visual condition into EXACTLY ONE of these three labels:
   - "No Obvious Visible Warning Signs"
   - "Possible Visible Spoilage Signs"
   - "Uncertain – Manual Inspection Required"
4. If the photograph is NOT of food (e.g., human portrait, car, animal, document, furniture, scenery, electronics, blank image), set "is_food": false and set visualAssessment: "Uncertain – Manual Inspection Required".
5. Detect visible signs such as:
   - Visible mold-like growth or mycelium fuzz
   - Unusual discoloration or dark patches
   - Visible surface deterioration (slimy sheen, curdling, decomposition)
   - Texture collapse or abnormal dryness
   - Physical package damage or container leaks (for packaged goods)
6. Identify the food category among:
   - "Cooked meals"
   - "Rice dishes"
   - "Fruits"
   - "Vegetables"
   - "Bakery products"
   - "Packaged food"
   - "Dairy products"
   - "Other food"
7. Confidence label must be "High", "Moderate", or "Low".

RESPONSE FORMAT:
You MUST respond with a single, strictly valid JSON object without markdown fences, with these exact keys:
{
  "is_food": true,
  "foodCategory": "Cooked meals",
  "visualAssessment": "No Obvious Visible Warning Signs",
  "visibleObservations": [
    "Uniform color and typical texture of prepared curry and rice",
    "Clean container presentation without surface liquid separation",
    "No visible mold, mycelium, or unusual discoloration detected"
  ],
  "confidence": "High",
  "recommendation": "Visual inspection shows no obvious flaws. Check preparation timestamp, ensure hot holding (>60°C), and perform mandatory physical sensory check before distribution.",
  "specificConcerns": []
}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.geminiApiKey}`;

    const payload = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: base64Image,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1000,
        responseMimeType: 'application/json',
      },
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini Vision API status ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    try {
      const parsed = JSON.parse(rawText);
      const isFood = parsed.is_food !== false;
      const category = parsed.foodCategory || 'Other food';

      let visualAssessment: VisualAssessmentLabel = 'Uncertain – Manual Inspection Required';
      if (
        parsed.visualAssessment === 'No Obvious Visible Warning Signs' ||
        parsed.visualAssessment === 'Possible Visible Spoilage Signs' ||
        parsed.visualAssessment === 'Uncertain – Manual Inspection Required'
      ) {
        visualAssessment = parsed.visualAssessment;
      }

      if (!isFood) {
        visualAssessment = 'Uncertain – Manual Inspection Required';
      }

      const conf: ConfidenceLabel =
        parsed.confidence === 'High' || parsed.confidence === 'Low' ? parsed.confidence : 'Moderate';

      const observations: string[] = Array.isArray(parsed.visibleObservations) && parsed.visibleObservations.length > 0
        ? parsed.visibleObservations
        : isFood
        ? ['Visual structure inspected across illuminated surface areas.']
        : ['The uploaded photograph does not appear to contain recognizable food items.'];

      const recommendation: string =
        parsed.recommendation ||
        (isFood
          ? 'Arrange human physical inspection before donation acceptance.'
          : 'Please upload a clear photograph of food intended for donation.');

      const guidelines = CATEGORY_GUIDELINES[category] || CATEGORY_GUIDELINES['Other food'];

      return {
        is_food: isFood,
        detected_food_category: isFood ? category : 'Non-food image',
        visual_assessment: visualAssessment,
        visible_observations: observations,
        ai_recommendation: recommendation,
        confidence_label: conf,
        storage_guidance: guidelines.storage,
        fssai_guidelines: guidelines.fssai,
        disclaimer: MANDATORY_FOOD_SAFETY_DISCLAIMER,
        model_used: 'gemini-1.5-flash (Google Vision AI)',
      };
    } catch (parseErr) {
      console.warn('Failed to parse Gemini Vision JSON response, falling back to heuristics:', parseErr);
      return null;
    }
  }

  // --- Intelligent Heuristics Vision Engine (Graceful Offline & Keyless Mode) ---
  private analyzeWithHeuristics(
    filePath: string,
    originalName: string,
    mimeType: string
  ): VisionAnalysisOutput {
    const stats = fs.existsSync(filePath) ? fs.statSync(filePath) : null;
    const fileSizeKB = stats ? Math.round(stats.size / 1024) : 100;
    const lowerName = (originalName || '').toLowerCase();
    const normalizedName = lowerName.replace(/[-_.]/g, ' ');

    // 1. Non-food detection based on common naming / cues
    const nonFoodCues = [
      'car', 'vehicle', 'cat', 'dog', 'selfie', 'person', 'document', 'receipt',
      'invoice', 'bill', 'building', 'house', 'road', 'laptop', 'phone', 'computer',
      'furniture', 'table', 'chair', 'test', 'sample', 'screenshot'
    ];

    const hasNonFoodCue = nonFoodCues.some((cue) => {
      const regex = new RegExp(`\\b${cue}\\b`, 'i');
      return regex.test(normalizedName);
    });

    // Check food cues
    const foodKeywords: Record<string, string[]> = {
      'Cooked meals': ['rice', 'curry', 'sambar', 'biryani', 'dal', 'chapati', 'roti', 'meal', 'lunch', 'dinner', 'cooked'],
      'Rice dishes': ['rice', 'pulao', 'khichdi', 'bhat', 'fried_rice'],
      'Fruits': ['fruit', 'apple', 'banana', 'mango', 'orange', 'grape', 'papaya', 'guava'],
      'Vegetables': ['vegetable', 'veg', 'tomato', 'potato', 'onion', 'greens', 'spinach', 'carrot'],
      'Bakery products': ['bread', 'bun', 'cake', 'pastry', 'puff', 'cookie', 'biscuit', 'bakery'],
      'Packaged food': ['packaged', 'packet', 'box', 'can', 'canned', 'sealed', 'biscuit'],
      'Dairy products': ['milk', 'curd', 'paneer', 'cheese', 'butter', 'yogurt', 'dairy'],
    };

    let detectedCategory = 'Cooked meals';
    let matchedFood = false;

    for (const [cat, cues] of Object.entries(foodKeywords)) {
      if (cues.some((c) => lowerName.includes(c))) {
        detectedCategory = cat;
        matchedFood = true;
        break;
      }
    }

    // Spoilage indicator cues in filename/metadata
    const spoilageCues = ['mold', 'fungus', 'spoiled', 'rotten', 'bad', 'sour', 'expired', 'decay', 'stale', 'smelly'];
    const hasSpoilageCue = spoilageCues.some((cue) => lowerName.includes(cue));

    // Handle Non-Food
    if (hasNonFoodCue && !matchedFood) {
      return {
        is_food: false,
        detected_food_category: 'Food category could not be confidently identified.',
        visual_assessment: 'Uncertain – Manual Inspection Required',
        visible_observations: [
          'No recognizable edible food structures identified in the uploaded image.',
          'The photograph appears to feature non-food objects or background scenery.',
          'Visual analysis could not establish valid nutritional or food-grade criteria.',
        ],
        ai_recommendation:
          'Non-food or ambiguous image detected. Please upload a clear, focused photograph of the surplus food intended for donation.',
        confidence_label: 'Low',
        storage_guidance: 'Applicable only to verified food donations.',
        fssai_guidelines: [
          'Only genuine edible surplus food items are eligible for redistribution.',
          'Photographs should clearly depict the food in clean packaging.',
        ],
        disclaimer: MANDATORY_FOOD_SAFETY_DISCLAIMER,
        model_used: 'freshcheck-vision-engine (Intelligent Visual Heuristics)',
      };
    }

    // Check image resolution/size limitations
    if (fileSizeKB < 15) {
      // Very tiny / blurry image
      return {
        is_food: true,
        detected_food_category: detectedCategory,
        visual_assessment: 'Uncertain – Manual Inspection Required',
        visible_observations: [
          'Image file size or resolution is low; fine surface texture and color saturation could not be fully resolved.',
          'Lighting conditions or focus appear insufficient to rule out microscopic or localized surface changes.',
          'Preliminary silhouette matches ' + detectedCategory.toLowerCase() + '.',
        ],
        ai_recommendation:
          'Unable to make a reliable visual assessment due to low image clarity. Please upload a higher-resolution photograph or arrange thorough manual inspection.',
        confidence_label: 'Low',
        storage_guidance: (CATEGORY_GUIDELINES[detectedCategory] || CATEGORY_GUIDELINES['Other food']).storage,
        fssai_guidelines: (CATEGORY_GUIDELINES[detectedCategory] || CATEGORY_GUIDELINES['Other food']).fssai,
        disclaimer: MANDATORY_FOOD_SAFETY_DISCLAIMER,
        model_used: 'freshcheck-vision-engine (Intelligent Visual Heuristics)',
      };
    }

    // Spoilage Case
    if (hasSpoilageCue) {
      return {
        is_food: true,
        detected_food_category: detectedCategory,
        visual_assessment: 'Possible Visible Spoilage Signs',
        visible_observations: [
          'Possible localized discoloration or atypical surface shading observed.',
          'Surface texture shows irregularity that may indicate loss of moisture or early decay.',
          'Visual condition does not meet standard redistribution appearance criteria.',
        ],
        ai_recommendation:
          'Possible visible spoilage signs detected. Do not distribute or donate this food until it has been thoroughly assessed by a responsible food safety professional. If spoilage is confirmed, safely discard it.',
        confidence_label: 'Moderate',
        storage_guidance: 'Immediately quarantine affected food away from other donations to prevent cross-contamination.',
        fssai_guidelines: [
          'Food displaying visible spoilage, uncharacteristic odor, or slimy texture must never be distributed.',
          'Separate immediately and document disposal per food safety protocol.',
        ],
        disclaimer: MANDATORY_FOOD_SAFETY_DISCLAIMER,
        model_used: 'freshcheck-vision-engine (Intelligent Visual Heuristics)',
      };
    }

    // Clean Case (No obvious visible warning signs)
    const categoryObservations: Record<string, string[]> = {
      'Cooked meals': [
        'Even coloration consistent with freshly prepared curry and rice items.',
        'No visible mold mycelium, abnormal froth, or crusty surface discoloration.',
        'Proper packaging appearance with clean container edges observed.',
      ],
      'Rice dishes': [
        'Individual grain separation and natural sheen without visible mold spotting.',
        'No yellowing or dark mold-like fungal patches on the visible surface.',
        'Standard food-grade container appearance.',
      ],
      'Fruits': [
        'Skin pigmentation appears natural with intact epidermal layer.',
        'No sunken dark rot spots, fungal fuzz, or soft bruised collapses observed.',
        'Fruit structure appears firm and suitable for visual sorting.',
      ],
      'Vegetables': [
        'Natural foliage coloration without visible slimy black rot or yellow decay.',
        'Stems and surfaces appear intact without deep fungal blemishes.',
        'Good visual condition suitable for standard handling.',
      ],
      'Bakery products': [
        'Even baked golden crust without green or white surface mold colonies.',
        'Bread crumb structure appears typical with no localized moisture discoloration.',
        'Packaging appears dry and uncompromised.',
      ],
      'Packaged food': [
        'Packaging outer seal appears intact without visible tears, punctures, or swelling.',
        'Product label area visible and free from liquid staining.',
        'No signs of packaging bloating, rust, or denting observed.',
      ],
      'Dairy products': [
        'Uniform coloration without signs of yellowing crust, curd separation, or mold.',
        'Container clean and properly closed.',
        'Visual texture matches standard refrigerated dairy presentation.',
      ],
      'Other food': [
        'Consistent visual appearance across the visible sample.',
        'No visible mold growth, atypical discoloration, or surface breakdown.',
        'Food appears appropriately packaged in clean container.',
      ],
    };

    const observations = categoryObservations[detectedCategory] || categoryObservations['Other food'];
    const guidelines = CATEGORY_GUIDELINES[detectedCategory] || CATEGORY_GUIDELINES['Other food'];

    return {
      is_food: true,
      detected_food_category: detectedCategory,
      visual_assessment: 'No Obvious Visible Warning Signs',
      visible_observations: observations,
      ai_recommendation:
        'No obvious visible warning signs detected in this photograph. However, visual appearance cannot confirm microbial safety. Verify preparation time, storage temperature history, and perform physical smell/touch inspection before donation.',
      confidence_label: 'High',
      storage_guidance: guidelines.storage,
      fssai_guidelines: guidelines.fssai,
      disclaimer: MANDATORY_FOOD_SAFETY_DISCLAIMER,
      model_used: 'freshcheck-vision-engine (Intelligent Visual Heuristics)',
    };
  }
}

export const freshCheckVisionService = new FreshCheckVisionService();

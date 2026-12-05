import { config } from '../config.js';
import { db } from '../db/database.js';
import { ChatbotActionButton, NGOProfile, User } from '../types/index.js';

export interface ChatRequestContext {
  message: string;
  sessionId: string;
  language?: 'en' | 'kn' | 'hi';
  user?: User;
  donorProfile?: any;
  ngoProfile?: any;
  volunteerProfile?: any;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
}

export interface ChatResponseResult {
  reply: string;
  language: 'en' | 'kn' | 'hi';
  intent: string;
  action_buttons: ChatbotActionButton[];
  matched_ngos?: any[];
  model: string;
  is_ai_generated: boolean;
}

// 10 Key Bagalkote Taluk Locations
const BAGALKOTE_TALUKS = [
  'Bagalkote',
  'Jamkhandi',
  'Mudhol',
  'Rabkavi-Banhatti',
  'Mahalingpur',
  'Badami',
  'Guledagudda',
  'Bilagi',
  'Hungund',
  'Ilkal',
];

// Detect Kannada script
export function isKannada(text: string): boolean {
  return /[\u0C80-\u0CFF]/.test(text);
}

// Detect Hindi / Devanagari script
export function isHindi(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

// Detect language
export function detectLanguage(text: string, preferred?: 'en' | 'kn' | 'hi'): 'en' | 'kn' | 'hi' {
  if (isHindi(text)) return 'hi';
  if (isKannada(text)) return 'kn';
  if (preferred && ['en', 'kn', 'hi'].includes(preferred)) return preferred;
  return 'en';
}

// Extract location from query
function extractLocation(query: string): string | null {
  const lower = query.toLowerCase();
  for (const taluk of BAGALKOTE_TALUKS) {
    if (lower.includes(taluk.toLowerCase())) {
      return taluk;
    }
  }
  // Common variants in Kannada & Hindi
  if (lower.includes('ಬಾಗಲಕೋಟೆ') || lower.includes('bagalkot') || lower.includes('बागलकोट')) return 'Bagalkote';
  if (lower.includes('ಜಮಖಂಡಿ') || lower.includes('jamakhandi') || lower.includes('जमखंडी')) return 'Jamkhandi';
  if (lower.includes('ಮುಧೋಳ') || lower.includes('mudhol') || lower.includes('मुधोल')) return 'Mudhol';
  if (lower.includes('ಬಾದಾಮಿ') || lower.includes('badami') || lower.includes('बादामी')) return 'Badami';
  if (lower.includes('ಇಳಕಲ್') || lower.includes('ilkal') || lower.includes('इलकल')) return 'Ilkal';
  if (lower.includes('ಗುಳೇದಗುಡ್ಡ') || lower.includes('guledgudd') || lower.includes('गुलेदगुद्दा')) return 'Guledagudda';
  if (lower.includes('ಹುನಗುಂದ') || lower.includes('hungund') || lower.includes('हुनगुंद')) return 'Hungund';
  if (lower.includes('ಬೀಳಗಿ') || lower.includes('bilagi') || lower.includes('बीळगी') || lower.includes('बिलगी')) return 'Bilagi';
  if (lower.includes('ಮಹಾಲಿಂಗಪುರ') || lower.includes('mahalingpur') || lower.includes('महालिंगपुर')) return 'Mahalingpur';
  if (lower.includes('ರಬಕವಿ') || lower.includes('ಬನಹಟ್ಟಿ') || lower.includes('banhatti') || lower.includes('रबकवि') || lower.includes('बनहट्टी')) return 'Rabkavi-Banhatti';

  return null;
}

export class AIService {
  private geminiApiKey: string;
  private openaiApiKey: string;

  constructor() {
    this.geminiApiKey = config.geminiApiKey || process.env.GEMINI_API_KEY || '';
    this.openaiApiKey = config.openaiApiKey || process.env.OPENAI_API_KEY || '';
  }

  public async processMessage(ctx: ChatRequestContext): Promise<ChatResponseResult> {
    const rawMessage = (ctx.message || '').trim();
    const detectedLang: 'en' | 'kn' | 'hi' = detectLanguage(rawMessage, ctx.language);

    // 1. If Gemini API key is configured, invoke Gemini with rich context
    if (this.geminiApiKey) {
      try {
        const geminiRes = await this.callGeminiAPI(rawMessage, detectedLang, ctx);
        if (geminiRes) {
          return geminiRes;
        }
      } catch (err) {
        console.warn('Gemini API call failed, falling back to Intelligent DB Engine:', err);
      }
    }

    // 2. Intelligent Database-Connected Engine (Full multilingual support & real DB queries)
    return this.processWithDatabaseAI(rawMessage, detectedLang, ctx);
  }

  // --- Real Google Gemini API Integration ---
  private async callGeminiAPI(
    message: string,
    lang: 'en' | 'kn' | 'hi',
    ctx: ChatRequestContext
  ): Promise<ChatResponseResult | null> {
    const verifiedNGOs = db
      .getNGOProfiles()
      .filter((n) => n.verification_status === 'verified')
      .map((n) => ({
        name: n.ngo_name,
        city: n.city,
        address: n.address,
        available_capacity_kg: n.available_capacity_kg,
        cold_storage: n.has_cold_storage,
        phone: n.contact_phone,
      }));

    // Build role-specific authorized context
    let authorizedContext = 'User is currently browsing as a guest/visitor.';
    if (ctx.user) {
      authorizedContext = `User is logged in as: ${ctx.user.name} (${ctx.user.role.toUpperCase()}).`;
      if (ctx.user.role === 'donor' && ctx.donorProfile) {
        const userDonations = db
          .getDonations()
          .filter((d) => d.donor_id === ctx.donorProfile.id)
          .slice(0, 5)
          .map((d) => ({
            id: d.id,
            food_name: d.food_name,
            quantity_kg: d.quantity_kg,
            status: d.status,
            created_at: d.created_at,
          }));
        authorizedContext += `\nDonor Organization: ${ctx.donorProfile.organization_name}, City: ${ctx.donorProfile.city}.\nRecent Donations: ${JSON.stringify(userDonations)}`;
      } else if (ctx.user.role === 'ngo' && ctx.ngoProfile) {
        authorizedContext += `\nNGO: ${ctx.ngoProfile.ngo_name}, City: ${ctx.ngoProfile.city}, Capacity: ${ctx.ngoProfile.available_capacity_kg}kg available.`;
      } else if (ctx.user.role === 'volunteer' && ctx.volunteerProfile) {
        const userTasks = db
          .getVolunteerTasks()
          .filter((t) => t.volunteer_id === ctx.volunteerProfile.id)
          .slice(0, 5);
        authorizedContext += `\nVolunteer: ${ctx.volunteerProfile.full_name}, Vehicle: ${ctx.volunteerProfile.vehicle_type}.\nAssigned Tasks: ${JSON.stringify(userTasks)}`;
      }
    }

    const langName = lang === 'kn' ? 'Kannada (ಕನ್ನಡ)' : lang === 'hi' ? 'Hindi (हिन्दी)' : 'English';

    const systemPrompt = `You are "RescueAI – Your Smart Food Rescue Assistant", the official AI conversational assistant for "FoodRescue" (AnnaSetu), a smart food donation and redistribution platform in Karnataka, India, specializing in Bagalkote district and surrounding regions.

PRIMARY OBJECTIVES:
1. Provide helpful, accurate, polite, and actionable answers about food rescue, donations, volunteer operations, NGO capacities, and food safety.
2. Only use real data from the database below. Never invent fake NGO names, contact numbers, or addresses.
3. LANGUAGE REQUIREMENT: The user's query language is "${langName}". You MUST respond in the EXACT same language (${langName}). If Kannada or Hindi, use natural, grammatically correct native script.
4. FOOD SAFETY & FRESHCHECK AI: Always follow standard FSSAI safety norms. Warn against donating spoiled or expired food. Explain that prepared food must be distributed within 4-6 hours and dairy refrigerated below 4°C. State clearly that AI cannot verify food safety; physical inspection by donor/volunteer is mandatory. FreshCheck AI provides preliminary visual assessment (3 labels: 'No Obvious Visible Warning Signs', 'Possible Visible Spoilage Signs', 'Uncertain – Manual Inspection Required') and directs users to /freshcheck.
5. SENSITIVE DATA: Never reveal passwords, private tokens, or unauthorized user records.

PLATFORM & REGIONAL CONTEXT:
- Platform: FoodRescue (AnnaSetu)
- Focus Area: Karnataka State, Bagalkote District (10 Taluks: Bagalkote, Jamkhandi, Mudhol, Rabkavi-Banhatti, Mahalingpur, Badami, Guledagudda, Bilagi, Hungund, Ilkal).
- Authorized User Context:
${authorizedContext}

VERIFIED REGISTERED NGOS IN DATABASE:
${JSON.stringify(verifiedNGOs)}

RESPONSE FORMAT:
You MUST respond with a single valid JSON object containing:
{
  "reply": "Your markdown-formatted helpful answer in ${langName}",
  "language": "${lang}",
  "intent": "find_ngo | donate_guidance | track_donation | volunteer_tasks | food_safety | general_faq | complaint",
  "action_buttons": [
    { "label": "Button Label", "path": "/donor | /map | /volunteer | /ngo | /login | /register" }
  ]
}
Do not wrap with triple backticks or any extra text. Return valid JSON only.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.geminiApiKey}`;

    // Build contents array with history
    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [
      {
        role: 'user',
        parts: [{ text: systemPrompt }],
      },
      {
        role: 'model',
        parts: [{ text: 'Understood. I am RescueAI, ready to assist FoodRescue users in Karnataka with authentic database information in English, Kannada, and Hindi.' }],
      },
    ];

    if (ctx.history && Array.isArray(ctx.history)) {
      for (const h of ctx.history.slice(-4)) {
        contents.push({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: h.text }],
        });
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 800,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    const textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textOutput) return null;

    try {
      const parsed = JSON.parse(textOutput);
      return {
        reply: parsed.reply || textOutput,
        language: parsed.language || lang,
        intent: parsed.intent || 'general_faq',
        action_buttons: Array.isArray(parsed.action_buttons) ? parsed.action_buttons : [],
        model: 'gemini-1.5-flash',
        is_ai_generated: true,
      };
    } catch {
      return {
        reply: textOutput,
        language: lang,
        intent: 'general_faq',
        action_buttons: [{ label: lang === 'kn' ? 'ನಕ್ಷೆ ನೋಡಿ' : lang === 'hi' ? 'मानचित्र देखें' : 'Explore Interactive Map', path: '/map' }],
        model: 'gemini-1.5-flash',
        is_ai_generated: true,
      };
    }
  }

  // --- Intelligent Database-Connected Engine (No external API needed) ---
  public processWithDatabaseAI(
    message: string,
    lang: 'en' | 'kn' | 'hi',
    ctx: ChatRequestContext
  ): ChatResponseResult {
    const lower = message.toLowerCase().trim();

    // 1. Intent: Find Nearby NGOs
    const location = extractLocation(message);
    const mentionsNGO =
      lower.includes('ngo') ||
      lower.includes('find') ||
      lower.includes('near') ||
      lower.includes('ಹತ್ತಿರ') ||
      lower.includes('ಹುಡುಕಿ') ||
      lower.includes('ಎನ್‌ಜಿಒ') ||
      lower.includes('ಸಂಸ್ಥೆ') ||
      lower.includes('एनजीओ') ||
      lower.includes('खोजें') ||
      lower.includes('आश्रम') ||
      lower.includes('नजदीक') ||
      lower.includes('पास');

    if (location || mentionsNGO) {
      return this.handleNGOFinder(location, lang);
    }

    // 2. Intent: FreshCheck AI & Food Freshness Detection
    if (
      lower.includes('freshcheck') ||
      lower.includes('freshness') ||
      lower.includes('spoilage') ||
      lower.includes('mold') ||
      lower.includes('discoloration') ||
      lower.includes('manual inspection') ||
      lower.includes('quality check') ||
      lower.includes('image check') ||
      lower.includes('photo check') ||
      lower.includes('ತಾಜಾತನ') ||
      lower.includes('ಗುಣಮಟ್ಟ') ||
      lower.includes('ಬೂಜು') ||
      lower.includes('ಹಾಳಾದ') ||
      lower.includes('ಪರಿಶೀಲನೆ') ||
      lower.includes('ताजगी') ||
      lower.includes('खराबी') ||
      lower.includes('फफूंद') ||
      lower.includes('गुणवत्ता') ||
      lower.includes('फोटो जांच') ||
      lower.includes('निरीक्षण')
    ) {
      return this.handleFreshCheckAI(message, lang);
    }

    // 3. Intent: Donate Food / How to Donate
    if (
      lower.includes('donate') ||
      lower.includes('food') ||
      lower.includes('post') ||
      lower.includes('ದಾನ') ||
      lower.includes('ಆಹಾರ') ||
      lower.includes('ನೀಡು') ||
      lower.includes('दान') ||
      lower.includes('खाना') ||
      lower.includes('भोजन')
    ) {
      return this.handleDonateGuidance(ctx, lang);
    }

    // 4. Intent: Track Donation / Status
    if (
      lower.includes('track') ||
      lower.includes('status') ||
      lower.includes('delivery') ||
      lower.includes('ಟ್ರ್ಯಾಕ್') ||
      lower.includes('ಸ್ಥಿತಿ') ||
      lower.includes('ತಲುಪ') ||
      lower.includes('ट्रैक') ||
      lower.includes('स्थिति') ||
      lower.includes('कहाँ')
    ) {
      return this.handleTracking(ctx, lang);
    }

    // 5. Intent: Volunteer Opportunities & Tasks
    if (
      lower.includes('volunteer') ||
      lower.includes('delivery task') ||
      lower.includes('pickup') ||
      lower.includes('ಸ್ವಯಂಸೇವಕ') ||
      lower.includes('ಕಾರ್ಯ') ||
      lower.includes('स्वयंसेवक') ||
      lower.includes('वालंटियर') ||
      lower.includes('वितरण')
    ) {
      return this.handleVolunteer(ctx, lang);
    }

    // 6. Intent: NGO Registration / Acceptance
    if (
      lower.includes('register as ngo') ||
      lower.includes('accept food') ||
      lower.includes('ಸ್ವೀಕರಿಸು') ||
      lower.includes('ನೋಂದಣಿ') ||
      lower.includes('पंजीकरण') ||
      lower.includes('स्वीकार')
    ) {
      return this.handleNGORegistration(ctx, lang);
    }

    // 6.5 Intent: Certificates & Verification
    if (
      lower.includes('certificate') ||
      lower.includes('verify') ||
      lower.includes('प्रशंसा') ||
      lower.includes('प्रमाणपत्र') ||
      lower.includes('ಪ್ರಮಾಣಪತ್ರ')
    ) {
      return this.handleCertificates(ctx, lang);
    }

    // 6.6 Intent: NGO Smart Matching Explanation
    if (
      lower.includes('match') ||
      lower.includes('score') ||
      lower.includes('algorithm')
    ) {
      return this.handleMatchingExplanation(ctx, lang);
    }

    // 7. Intent: Food Safety & Standards
    if (
      lower.includes('safe') ||
      lower.includes('hygiene') ||
      lower.includes('expiry') ||
      lower.includes('fssai') ||
      lower.includes('ಸುರಕ್ಷತೆ') ||
      lower.includes('ಹಾಳಾದ') ||
      lower.includes('सुरक्षा') ||
      lower.includes('स्वच्छता') ||
      lower.includes('खराब')
    ) {
      return this.handleFoodSafety(lang);
    }

    // 8. Intent: Complaint & Support
    if (
      lower.includes('complaint') ||
      lower.includes('support') ||
      lower.includes('help') ||
      lower.includes('contact') ||
      lower.includes('ದೂರು') ||
      lower.includes('ಸಂಪರ್ಕ') ||
      lower.includes('सहायता') ||
      lower.includes('संपर्क') ||
      lower.includes('शिकायत')
    ) {
      return this.handleSupport(lang);
    }

    // Default: Welcome & Platform Overview
    return this.handleGeneralOverview(lang, ctx);
  }

  // --- Handlers for Intents ---

  private sanitizePublicNGOs(ngos: NGOProfile[]) {
    return ngos.map((n) => ({
      id: n.id,
      ngo_name: n.ngo_name,
      city: n.city,
      district: n.district,
      address: n.address,
      service_area: n.service_area,
      available_capacity_kg: n.available_capacity_kg,
      has_cold_storage: n.has_cold_storage,
      operating_hours: n.operating_hours,
      verification_status: n.verification_status,
    }));
  }

  private handleNGOFinder(location: string | null, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    const verifiedNGOs = db.getNGOProfiles().filter((n) => n.verification_status === 'verified');

    let matched: NGOProfile[] = [];
    if (location) {
      const targetLoc = location.toLowerCase();
      matched = verifiedNGOs.filter(
        (n) =>
          (n.city || '').toLowerCase().includes(targetLoc) ||
          (n.address || '').toLowerCase().includes(targetLoc) ||
          (n.district || '').toLowerCase().includes(targetLoc) ||
          (n.service_area || '').toLowerCase().includes(targetLoc)
      );
    }

    if (matched.length === 0) {
      matched = verifiedNGOs.slice(0, 4);
    }

    const publicMatched = this.sanitizePublicNGOs(matched);
    const locLabel = location || (lang === 'kn' ? 'ಬಾಗಲಕೋಟೆ ಜಿಲ್ಲೆ' : lang === 'hi' ? 'बागलकोट जिला' : 'Bagalkote District');

    if (lang === 'kn') {
      const ngoListText = matched
        .slice(0, 3)
        .map(
          (n) =>
            `• **${n.ngo_name}**\n  - ವಿಳಾಸ: ${n.address || n.city}\n  - ಸಂಗ್ರಹ ಸಾಮರ್ಥ್ಯ: ${n.available_capacity_kg || 0} ಕೆಜಿ\n  - ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್: ${n.has_cold_storage ? 'ಲಭ್ಯವಿದೆ' : 'ಇಲ್ಲ'}`
        )
        .join('\n\n');

      return {
        reply: `**${locLabel}** ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ನೋಂದಾಯಿತ ಮತ್ತು ಪರಿಶೀಲಿಸಲಾದ NGO ಸಂಸ್ಥೆಗಳು:\n\n${ngoListText}\n\nಇಂಟರಾಕ್ಟಿವ್ ನಕ್ಷೆಯಲ್ಲಿ ಎಲ್ಲಾ ಸಂಸ್ಥೆಗಳ ನಿಖರ ಸ್ಥಳ ಮತ್ತು ಮಾರ್ಗವನ್ನು ನೀವು ವೀಕ್ಷಿಸಬಹುದು.`,
        language: 'kn',
        intent: 'find_ngo',
        action_buttons: [
          { label: 'ನಕ್ಷೆಯಲ್ಲಿ NGOಗಳನ್ನು ವೀಕ್ಷಿಸಿ', path: '/map' },
          { label: 'ಹತ್ತಿರದ NGOಗಳು', path: '/explore-ngos' },
          { label: 'ಆಹಾರ ದಾನ ಮಾಡಿ', path: '/donor' },
        ],
        matched_ngos: publicMatched,
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      const ngoListText = matched
        .slice(0, 3)
        .map(
          (n) =>
            `• **${n.ngo_name}**\n  - पता: ${n.address || n.city}\n  - भंडारण क्षमता: ${n.available_capacity_kg || 0} किलोग्राम\n  - कोल्ड स्टोरेज: ${n.has_cold_storage ? 'उपलब्ध है' : 'नहीं है'}`
        )
        .join('\n\n');

      return {
        reply: `**${locLabel}** क्षेत्र के अंतर्गत पंजीकृत और सत्यापित एनजीओ (NGO):\n\n${ngoListText}\n\nआप इंटरैक्टिव मानचित्र पर इन सभी संस्थाओं का सटीक स्थान और मार्ग देख सकते हैं।`,
        language: 'hi',
        intent: 'find_ngo',
        action_buttons: [
          { label: 'मानचित्र पर एनजीओ देखें', path: '/map' },
          { label: 'नजदीकी एनजीओ', path: '/explore-ngos' },
          { label: 'भोजन दान करें', path: '/donor' },
        ],
        matched_ngos: publicMatched,
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    const ngoListText = matched
      .slice(0, 3)
      .map(
        (n) =>
          `• **${n.ngo_name}**\n  - Address: ${n.address || n.city}\n  - Available Capacity: ${n.available_capacity_kg || 0} kg\n  - Cold Storage: ${n.has_cold_storage ? 'Equipped (Refrigerated)' : 'Dry Storage'}`
      )
      .join('\n\n');

    return {
      reply: `Here are verified NGOs registered near **${locLabel}** retrieved directly from the database:\n\n${ngoListText}\n\nYou can click below to explore all organizations, check live capacities, and calculate delivery routes.`,
      language: 'en',
      intent: 'find_ngo',
      action_buttons: [
        { label: 'Explore Nearby NGOs', path: '/explore-ngos' },
        { label: 'Explore on Karnataka Map', path: '/map' },
        { label: 'Donate Food Now', path: '/donor' },
      ],
      matched_ngos: publicMatched,
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleDonateGuidance(ctx: ChatRequestContext, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    const isDonor = ctx.user?.role === 'donor';

    if (lang === 'kn') {
      return {
        reply: `FoodRescue ಮೂಲಕ ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ದಾನ ಮಾಡಲು ಸುಲಭವಾದ 3 ಹಂತಗಳು:\n\n1. **ದಾನದ ವಿವರ ದಾಖಲಿಸಿ:** ಆಹಾರದ ಹೆಸರು, ಅಳತೆ (ಕೆಜಿ / ಊಟಗಳ ಸಂಖ್ಯೆ), ತಯಾರಿಸಿದ ಸಮಯ ಮತ್ತು ಕೊನೆಯ ಗಡುವು ನಮೂದಿಸಿ.\n2. **ಸ್ಮಾರ್ಟ್ ಮ್ಯಾಚಿಂಗ್:** ವ್ಯವಸ್ಥೆಯು ನಿಮ್ಮ ಸ್ಥಳದಿಂದ ಹತ್ತಿರದ ಪರಿಶೀಲಿತ NGO ಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ವಿನಂತಿ ಕಳುಹಿಸುತ್ತದೆ.\n3. **ಸ್ವಯಂಸೇವಕರ ಸಂಗ್ರಹ:** ಹತ್ತಿರದ ಸ್ವಯಂಸೇವಕರು ಬಂದು ಆಹಾರವನ್ನು ಸಂಗ್ರಹಿಸಿ NGO ಗೆ ಸುರಕ್ಷಿತವಾಗಿ ತಲುಪಿಸುತ್ತಾರೆ.\n\n${isDonor ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆದು ತಕ್ಷಣ ದಾನ ಪೋಸ್ಟ್ ಮಾಡಿ.' : 'ದಾನ ಮಾಡಲು ದಯವಿಟ್ಟು ನೋಂದಾಯಿಸಿ ಅಥವಾ ಲಾಗಿನ್ ಆಗಿ.'}`,
        language: 'kn',
        intent: 'donate_guidance',
        action_buttons: isDonor
          ? [{ label: 'ದಾನ ಪೋಸ್ಟ್ ಮಾಡಿ', path: '/donor' }]
          : [
              { label: 'ದಾತೃವಾಗಿ ನೋಂದಾಯಿಸಿ', path: '/register?role=donor' },
              { label: 'ಲಾಗಿನ್ ಆಗಿ', path: '/login' },
            ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `FoodRescue के माध्यम से अतिरिक्त भोजन दान करने के 3 सरल चरण:\n\n1. **दान विवरण दर्ज करें:** भोजन का नाम, मात्रा (किग्रा / भोजन की संख्या), तैयार होने का समय और पिकअप अंतिम समय दर्ज करें।\n2. **स्मार्ट मिलान:** सिस्टम आपके निकटतम सत्यापित एनजीओ को स्वचालित रूप से मिलान सूचना भेजता है।\n3. **स्वयंसेवक संग्रह:** नजदीकी स्वयंसेवक आकर भोजन एकत्र करते हैं और इसे सुरक्षित रूप से एनजीओ तक पहुँचाते हैं।\n\n${isDonor ? 'अपने दाता डैशबोर्ड से सीधे नया दान पोस्ट करें।' : 'भोजन दान करने के लिए कृपया रजिस्टर करें या लॉग इन करें।'}`,
        language: 'hi',
        intent: 'donate_guidance',
        action_buttons: isDonor
          ? [{ label: 'दान पोस्ट करें', path: '/donor' }]
          : [
              { label: 'दाता के रूप में जुड़ें', path: '/register?role=donor' },
              { label: 'लॉग इन करें', path: '/login' },
            ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `Here is how food donation works on FoodRescue in 3 simple steps:\n\n1. **Post Donation Details:** Enter the food name, quantity in kg, meal count, preparation time, and pickup deadline.\n2. **Smart NGO Matching:** Nearby verified NGOs in Bagalkote/Karnataka receive instant alerts and accept matching donations.\n3. **Volunteer Collection & Delivery:** Dedicated volunteers receive pickup directions, collect the packed food, and safely deliver it.\n\n${isDonor ? 'Open your Donor Dashboard to create a donation right away.' : 'Sign in as a Food Donor or register your restaurant/hotel to get started.'}`,
      language: 'en',
      intent: 'donate_guidance',
      action_buttons: isDonor
        ? [{ label: 'Create Donation', path: '/donor' }]
        : [
            { label: 'Join as Donor', path: '/register?role=donor' },
            { label: 'Log In', path: '/login' },
          ],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleTracking(ctx: ChatRequestContext, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    if (!ctx.user) {
      if (lang === 'kn') {
        return {
          reply: `ನಿಮ್ಮ ಆಹಾರ ದಾನ ಅಥವಾ ವಿತರಣೆಯ ಸ್ಥಿತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು, ದಯವಿಟ್ಟು ನಿಮ್ಮ ಖಾತೆಗೆ ಲಾಗಿನ್ ಆಗಿ.`,
          language: 'kn',
          intent: 'track_donation',
          action_buttons: [{ label: 'ಲಾಗಿನ್ ಆಗಿ', path: '/login' }],
          model: 'database_ai',
          is_ai_generated: false,
        };
      }
      if (lang === 'hi') {
        return {
          reply: `अपने भोजन दान या वितरण की स्थिति को ट्रैक करने के लिए, कृपया अपने खाते में लॉग इन करें।`,
          language: 'hi',
          intent: 'track_donation',
          action_buttons: [{ label: 'लॉग इन करें', path: '/login' }],
          model: 'database_ai',
          is_ai_generated: false,
        };
      }
      return {
        reply: `To track your food donation or delivery tasks, please sign in to your authorized account.`,
        language: 'en',
        intent: 'track_donation',
        action_buttons: [{ label: 'Sign In to Track', path: '/login' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (ctx.user.role === 'donor' && ctx.donorProfile) {
      const donations = db
        .getDonations()
        .filter((d) => d.donor_id === ctx.donorProfile.id)
        .slice(0, 3);

      if (donations.length === 0) {
        const reply = lang === 'kn'
          ? `ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಸದ್ಯ ಯಾವುದೇ ಸಕ್ರಿಯ ಆಹಾರ ದಾನಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ನೀವು ಹೊಸ ದಾನವನ್ನು ಪ್ರಾರಂಭಿಸಬಹುದು.`
          : lang === 'hi'
          ? `आपके खाते में वर्तमान में कोई सक्रिय भोजन दान नहीं मिला। आप अभी एक नया दान पोस्ट कर सकते हैं!`
          : `You do not have any active donations at the moment. You can create one now!`;
        return {
          reply,
          language: lang,
          intent: 'track_donation',
          action_buttons: [{ label: lang === 'kn' ? 'ದಾನ ರಚಿಸಿ' : lang === 'hi' ? 'दान पोस्ट करें' : 'Create Donation', path: '/donor' }],
          model: 'database_ai',
          is_ai_generated: false,
        };
      }

      const statusMap: Record<string, string> = {
        available: lang === 'kn' ? 'ಸ್ವೀಕಾರಕ್ಕೆ ಲಭ್ಯವಿದೆ' : lang === 'hi' ? 'स्वीकृति के लिए उपलब्ध' : 'Available for NGO',
        requested: lang === 'kn' ? 'NGO ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ' : lang === 'hi' ? 'एनजीओ समीक्षाधीन' : 'Requested by NGO',
        accepted: lang === 'kn' ? 'NGO ಸ್ವೀಕರಿಸಿದೆ • ಸ್ವಯಂಸೇವಕರು ನಿಯೋಜಿತರಾಗಿದ್ದಾರೆ' : lang === 'hi' ? 'एनजीओ द्वारा स्वीकृत • स्वयंसेवक नियुक्त' : 'Accepted • Volunteer Assigned',
        in_transit: lang === 'kn' ? 'ಮಾರ್ಗಮಧ್ಯದಲ್ಲಿದೆ (In Transit)' : lang === 'hi' ? 'रास्ते में है (In Transit)' : 'In Transit with Volunteer',
        completed: lang === 'kn' ? 'ಯಶಸ್ವಿಯಾಗಿ ತಲುಪಿಸಲಾಗಿದೆ' : lang === 'hi' ? 'सफलतापूर्वक वितरित' : 'Delivered & Completed',
      };

      const itemsText = donations
        .map(
          (d) =>
            `• **${d.food_name}** (${d.quantity_kg} kg)\n  - ${lang === 'kn' ? 'ಸ್ಥಿತಿ' : lang === 'hi' ? 'स्थिति' : 'Status'}: ${statusMap[d.status] || d.status}\n  - ${lang === 'kn' ? 'ದಿನಾಂಕ' : lang === 'hi' ? 'दिनांक' : 'Date'}: ${new Date(d.created_at).toLocaleDateString(lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN')}`
        )
        .join('\n\n');

      return {
        reply: lang === 'kn'
          ? `ನಿಮ್ಮ ಇತ್ತೀಚಿನ ಆಹಾರ ದಾನಗಳ ನೇರ ಸ್ಥಿತಿ:\n\n${itemsText}\n\nಹೆಚ್ಚಿನ ವಿವರಗಳಿಗಾಗಿ ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪರಿಶೀಲಿಸಿ.`
          : lang === 'hi'
          ? `आपके हालिया भोजन दानों की लाइव स्थिति:\n\n${itemsText}\n\nअधिक जानकारी और सत्यापन कोड के लिए अपना डैशबोर्ड देखें।`
          : `Here is the live status of your recent donations:\n\n${itemsText}\n\nView the full timeline and delivery verification code in your dashboard.`,
        language: lang,
        intent: 'track_donation',
        action_buttons: [
          { label: lang === 'kn' ? 'ನನ್ನ ದಾನಗಳನ್ನು ವೀಕ್ಷಿಸಿ' : lang === 'hi' ? 'मेरे दान देखें' : 'View My Donations', path: '/donor/dashboard' },
          { label: lang === 'kn' ? 'ನನ್ನ ಪ್ರಮಾಣಪತ್ರಗಳು' : lang === 'hi' ? 'मेरे प्रमाणपत्र' : 'View My Certificates', path: '/donor/dashboard?tab=certificates' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (ctx.user.role === 'volunteer' && ctx.volunteerProfile) {
      const assigned = db.getVolunteerTasks().filter(
        t => t.volunteer_id === ctx.volunteerProfile.id && ['accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(t.status)
      );
      const pendingOpen = db.getVolunteerTasks().filter(t => t.status === 'pending').length;
      const summary = assigned.length > 0
        ? `You currently have active task **${assigned[0].food_name}** (${assigned[0].status.replace(/_/g, ' ')}) and ${pendingOpen} open tasks available.`
        : `You have no active task right now. There are **${pendingOpen}** open rescue tasks available nearby.`;
      return {
        reply: lang === 'kn'
          ? `ಸ್ವಯಂಸೇವಕರಾಗಿ ನಿಮಗೆ ನಿಯೋಜಿಸಲಾದ ಪಿಕಪ್ ಮತ್ತು ವಿತರಣಾ ಕಾರ್ಯಗಳನ್ನು ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನೇರ ನಕ್ಷೆಯೊಂದಿಗೆ ವೀಕ್ಷಿಸಬಹುದು.`
          : lang === 'hi'
          ? `स्वयंसेवक के रूप में आपके लिए निर्धारित पिकअप और डिलीवरी कार्यों को लाइव मानचित्र के साथ आपके स्वयंसेवक डैशबोर्ड में देखा जा सकता है।`
          : `${summary} Open your Volunteer Dashboard to view route navigation.`,
        language: lang,
        intent: 'volunteer_tasks',
        action_buttons: [{ label: lang === 'kn' ? 'ಲಭ್ಯವಿರುವ ಕಾರ್ಯಗಳು' : lang === 'hi' ? 'उपलब्ध कार्य देखें' : 'View Available Tasks', path: '/volunteer/dashboard' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (ctx.user.role === 'ngo' && ctx.ngoProfile) {
      const pendingReqs = db.getDonationRequests().filter(
        r => r.ngo_id === ctx.ngoProfile.id && r.status === 'pending'
      ).length;
      return {
        reply: lang === 'kn'
          ? `ನೋಂದಾಯಿತ NGO ಸಂಸ್ಥೆಯಾಗಿ ನೀವು ಸ್ವೀಕರಿಸಿದ ಆಹಾರ ದಾನಗಳ ವಿವರ (${pendingReqs} ಬಾಕಿ ವಿನಂತಿಗಳು) ಮತ್ತು ಬರುವ ಸ್ವಯಂಸೇವಕರ ಸ್ಥಿತಿಯನ್ನು NGO ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ವೀಕ್ಷಿಸಬಹುದು.`
          : lang === 'hi'
          ? `पंजीकृत एनजीओ के रूप में आप ${pendingReqs} लंबित अनुरोध और आने वाले भोजन दान की लाइव स्थिति एनजीओ डैशबोर्ड में देख सकते हैं।`
          : `You have **${pendingReqs}** pending incoming donation request(s) and **${ctx.ngoProfile.available_capacity_kg} kg** free storage capacity.`,
        language: lang,
        intent: 'track_donation',
        action_buttons: [{ label: lang === 'kn' ? 'NGO ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : lang === 'hi' ? 'एनजीओ डैशबोर्ड' : 'Manage NGO Requests', path: '/ngo/dashboard' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `Sign in with a Donor, NGO, or Volunteer account to inspect role-specific donation or delivery records.`,
      language: lang,
      intent: 'track_donation',
      action_buttons: [{ label: 'Check Public Donations', path: '/live-donations' }],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleCertificates(ctx: ChatRequestContext, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    const isDonor = ctx.user?.role === 'donor';
    const buttons: ChatbotActionButton[] = [
      {
        label: lang === 'kn' ? 'ಪ್ರಮಾಣಪತ್ರ ಪರಿಶೀಲಿಸಿ' : lang === 'hi' ? 'प्रमाणपत्र सत्यापित करें' : 'Verify a Certificate',
        path: '/verify-certificate',
      },
    ];
    if (isDonor) {
      buttons.unshift({
        label: lang === 'kn' ? 'ನನ್ನ ಪ್ರಮಾಣಪತ್ರಗಳು' : lang === 'hi' ? 'मेरे प्रमाणपत्र देखें' : 'View My Certificates',
        path: '/donor/dashboard?tab=certificates',
      });
    }
    return {
      reply:
        lang === 'kn'
          ? `ಪ್ರತಿ ಯಶಸ್ವಿ ವಿತರಣೆಯ ನಂತರ ದಾತೃಗಳಿಗೆ ಡಿಜಿಟಲ್ ಇಂಪ್ಯಾಕ್ಟ್ ಪ್ರಮಾಣಪತ್ರ ನೀಡಲಾಗುತ್ತದೆ. ಯಾರಾದರೂ ಪ್ರಮಾಣಪತ್ರದ ಸಂಖ್ಯೆಯ ಮೂಲಕ ಸಾರ್ವಜನಿಕವಾಗಿ ಪರಿಶೀಲಿಸಬಹುದು.`
          : lang === 'hi'
          ? `प्रत्येक सफल डिलीवरी के बाद दाताओं को आधिकारिक डिजिटल इम्पैक्ट प्रमाणपत्र जारी किया जाता है। इसे सर्टिफिकेट आईडी से सार्वजनिक रूप से सत्यापित किया जा सकता है।`
          : `Official Digital Impact Certificates (with downloadable PDF and verification ID) are automatically issued once an NGO confirms food receipt. Anyone can verify authenticity publicly by Certificate Number.`,
      language: lang,
      intent: 'certificate_verification',
      action_buttons: buttons,
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleMatchingExplanation(ctx: ChatRequestContext, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    return {
      reply:
        lang === 'kn'
          ? `AnnaSetu ಸ್ಮಾರ್ಟ್ ಮ್ಯಾಚಿಂಗ್: ಪರಿಶೀಲಿತ NGO ಗಳನ್ನು ದೂರ, ಸಂಗ್ರಹ ಸಾಮರ್ಥ್ಯ, ಆಹಾರದ ವರ್ಗ, ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್, ಕಾರ್ಯಾಚರಣೆಯ ಸಮಯ ಮತ್ತು ಮುಕ್ತಾಯ ಗಡುವಿನ ಆಧಾರದ ಮೇಲೆ 0–100 ಅಂಕಗಳಲ್ಲಿ ಶ್ರೇಣೀಕರಿಸುತ್ತದೆ.`
          : lang === 'hi'
          ? `AnnaSetu स्मार्ट मैचिंग: सत्यापित एनजीओ को दूरी, भंडारण क्षमता, खाद्य श्रेणी, कोल्ड स्टोरेज, कार्य समय और एक्सपायरी समय के आधार पर 0–100 स्कोर देकर प्राथमिकता देता है।`
          : `AnnaSetu’s Smart NGO Matching ranks verified, currently available NGOs out of 100 using: Distance & travel feasibility (35 pts), Available Storage Capacity (20 pts), Food Category + Cold Storage + Dietary match (20 pts), Expiry Urgency (15 pts), and Operating Hours, Active Workload & Acceptance History (10 pts).`,
      language: lang,
      intent: 'matching_explanation',
      action_buttons: [
        { label: ctx.user?.role === 'donor' ? 'View My Donations' : 'Explore Nearby NGOs', path: ctx.user?.role === 'donor' ? '/donor/dashboard' : '/explore-ngos' },
      ],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleVolunteer(ctx: ChatRequestContext, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    const isVolunteer = ctx.user?.role === 'volunteer';

    if (lang === 'kn') {
      return {
        reply: `FoodRescue ಸ್ವಯಂಸೇವಕರಾಗಿ ಸೇರಿ ಬಾಗಲಕೋಟೆ ಮತ್ತು ಕರ್ನಾಟಕದಾದ್ಯಂತ ಆಹಾರ ವ್ಯರ್ಥವಾಗುವುದನ್ನು ತಡೆಗಟ್ಟಲು ಸಹಾಯ ಮಾಡಿ!\n\n**ಸ್ವಯಂಸೇವಕರ ಜವಾಬ್ದಾರಿಗಳು:**\n• ಹತ್ತಿರದ ದಾತೃಗಳಿಂದ (ಹೋಟೆಲ್, ಮದುವೆ ಮಂಟಪ) ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ಸಂಗ್ರಹಿಸುವುದು.\n• ಇಂಟರಾಕ್ಟಿವ್ ಮ್ಯಾಪ್ ಮೂಲಕ ಹತ್ತಿರದ NGO ಕೇಂದ್ರಕ್ಕೆ ತ್ವರಿತವಾಗಿ ತಲುಪಿಸುವುದು.\n• ಮೊಬೈಲ್ ಮೂಲಕ ಡೆಲಿವರಿ ದೃಢೀಕರಣ ಕೋಡ್ ಅಪ್‌ಡೇಟ್ ಮಾಡುವುದು.\n\n${isVolunteer ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ಲಭ್ಯವಿರುವ ಹೊಸ ಕಾರ್ಯಗಳನ್ನು ಸ್ವೀಕರಿಸಿ.' : 'ಸ್ವಯಂಸೇವಕರಾಗಿ ನೋಂದಾಯಿಸಿಕೊಳ್ಳಿ.'}`,
        language: 'kn',
        intent: 'volunteer_tasks',
        action_buttons: isVolunteer
          ? [{ label: 'ವಿತರಣಾ ಕಾರ್ಯಗಳನ್ನು ನೋಡಿ', path: '/volunteer' }]
          : [{ label: 'ಸ್ವಯಂಸೇವಕರಾಗಿ ಸೇರಿ', path: '/register?role=volunteer' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `FoodRescue स्वयंसेवक बनकर बागलकोट और कर्नाटक में भोजन की बर्बादी को रोकने और भूखों को भोजन पहुँचाने में सहायता करें!\n\n**स्वयंसेवकों की मुख्य जिम्मेदारियां:**\n• नजदीकी दाताओं (होटल, रेस्तरां, बैंक्वेट) से अतिरिक्त भोजन एकत्र करना।\n• इंटरैक्टिव मानचित्र की मदद से नजदीकी एनजीओ आश्रयों तक सुरक्षित पहुँचाना।\n• डिलीवरी कोड और पुष्टि दर्ज करना।\n\n${isVolunteer ? 'अपने डैशबोर्ड पर नए कार्य स्वीकार करें।' : 'आज ही स्वयंसेवक के रूप में रजिस्टर करें।'}`,
        language: 'hi',
        intent: 'volunteer_tasks',
        action_buttons: isVolunteer
          ? [{ label: 'उपलब्ध कार्य देखें', path: '/volunteer' }]
          : [{ label: 'स्वयंसेवक बनें', path: '/register?role=volunteer' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `Join FoodRescue as a Community Volunteer to transport surplus edible food from donors to local shelters and NGOs in Bagalkote and Karnataka.\n\n**Key Volunteer Activities:**\n• Receive alerts for nearby food pickups.\n• View live GPS navigation routes to restaurants and destination NGOs.\n• Confirm collection and upload delivery proof on your dashboard.\n\n${isVolunteer ? 'Open your Volunteer Dashboard to accept open delivery tasks.' : 'Sign up today to become an active food rescue hero.'}`,
      language: 'en',
      intent: 'volunteer_tasks',
      action_buttons: isVolunteer
        ? [{ label: 'View Available Tasks', path: '/volunteer' }]
        : [{ label: 'Join as Volunteer', path: '/register?role=volunteer' }],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleNGORegistration(ctx: ChatRequestContext, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    const isNGO = ctx.user?.role === 'ngo';

    if (lang === 'kn') {
      return {
        reply: `NGO ಸಂಸ್ಥೆಗಳು FoodRescue ನಲ್ಲಿ ನೋಂದಾಯಿಸುವ ವಿಧಾನ:\n\n1. **ಸಂಸ್ಥೆಯ ನೋಂದಣಿ:** NGO ಹೆಸರು, ನೋಂದಣಿ ಸಂಖ್ಯೆ ಮತ್ತು ಸೇವಾ ಪ್ರದೇಶವನ್ನು ನಮೂದಿಸಿ.\n2. **ಸಾಮರ್ಥ್ಯ ನಿಗದಿ:** ದಿನಂಪ್ರತಿ ನೀವು ಸಂಗ್ರಹಿಸಬಹುದಾದ ಆಹಾರದ ಗರಿಷ್ಠ ಪ್ರಮಾಣ (ಕೆಜಿ) ಮತ್ತು ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ವಿವರ ನೀಡಿ.\n3. **ಆಹಾರ ಸ್ವೀಕಾರ:** ಹತ್ತಿರದಲ್ಲಿ ಆಹಾರ ಲಭ್ಯವಿದ್ದಾಗ ತಕ್ಷಣ ನೋಟಿಫಿಕೇಶನ್ ಬರುತ್ತದೆ; ಸ್ವೀಕರಿಸಿ ಅಥವಾ ನಿರಾಕರಿಸಿ.\n\n${isNGO ? 'ನಿಮ್ಮ NGO ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ.' : 'ನಿಮ್ಮ NGO ಅನ್ನು ಇಂದೇ ನೋಂದಾಯಿಸಿ.'}`,
        language: 'kn',
        intent: 'ngo_registration',
        action_buttons: isNGO
          ? [{ label: 'NGO ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', path: '/ngo' }]
          : [{ label: 'NGO ಆಗಿ ನೋಂದಾಯಿಸಿ', path: '/register?role=ngo' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `एनजीओ (NGO) FoodRescue से कैसे जुड़ें:\n\n1. **संस्था का पंजीकरण:** एनजीओ का नाम, पंजीकरण नंबर और सेवा क्षेत्र दर्ज करें।\n2. **भंडारण क्षमता:** दैनिक भंडारण क्षमता (किग्रा) और कोल्ड स्टोरेज की उपलब्धता बताएं।\n3. **भोजन स्वीकृति:** जब भी पास में भोजन उपलब्ध होगा, आपको तत्काल सूचना मिलेगी जिसे आप स्वीकार या अस्वीकार कर सकते हैं।\n\n${isNGO ? 'अपना एनजीओ डैशबोर्ड खोलें।' : 'अपने एनजीओ को आज ही पंजीकृत करें।'}`,
        language: 'hi',
        intent: 'ngo_registration',
        action_buttons: isNGO
          ? [{ label: 'एनजीओ डैशबोर्ड', path: '/ngo' }]
          : [{ label: 'एनजीओ रजिस्टर करें', path: '/register?role=ngo' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `How NGOs partner with FoodRescue:\n\n1. **Register Organization:** Submit your NGO details, registration number, and service area.\n2. **Specify Storage Capacity:** Enter your daily storage capacity in kg and whether you have refrigeration facilities.\n3. **Accept Donations:** Receive instant matched donation alerts from local donors in Bagalkote. Review and accept directly.\n\n${isNGO ? 'Manage your requests in your NGO Dashboard.' : 'Register your NGO to start receiving regular surplus food supplies.'}`,
      language: 'en',
      intent: 'ngo_registration',
      action_buttons: isNGO
        ? [{ label: 'NGO Dashboard', path: '/ngo' }]
        : [{ label: 'Register as NGO', path: '/register?role=ngo' }],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleFreshCheckAI(_message: string, lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    if (lang === 'kn') {
      return {
        reply: `🔍 **FreshCheck AI – ಸ್ಮಾರ್ಟ್ ಆಹಾರ ಗುಣಮಟ್ಟ ಸಹಾಯಕ:**\n\n• **ಇದು ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?** ಹೆಚ್ಚುವರಿ ಆಹಾರದ ಛಾಯಾಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. AI ಮಾದರಿಯು ಮೇಲ್ಮೈ ಬಣ್ಣ, ರಚನೆ, ಬೂಜು (Mold), ಮತ್ತು ಪ್ಯಾಕೇಜಿಂಗ್ ಅನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಪ್ರಾಥಮಿಕ ದೃಶ್ಯ ವರದಿಯನ್ನು ನೀಡುತ್ತದೆ.\n• **3 ಫಲಿತಾಂಶ ಹಂತಗಳು:**\n  1. ಯಾವುದೇ ಸ್ಪಷ್ಟ ಎಚ್ಚರಿಕೆಯ ಚಿಹ್ನೆಗಳಿಲ್ಲ (No Obvious Warning Signs)\n  2. ಸಂಭವನೀಯ ಹಾಳಾದ ಲಕ್ಷಣಗಳು ಕಂಡುಬಂದಿವೆ (Possible Spoilage Signs)\n  3. ಅನಿಶ್ಚಿತ – ಮಾನವ ಪರಿಶೀಲನೆ ಅಗತ್ಯ (Uncertain – Inspection Required)\n\n⚠️ **ಪ್ರಮುಖ ಆಹಾರ ಸುರಕ್ಷತಾ ನಿಯಮ:** AI ಚಿತ್ರ ವಿಶ್ಲೇಷಣೆಯು ಕೇವಲ ಪ್ರಾಥಮಿಕ ದೃಶ್ಯ ಮೌಲ್ಯಮಾಪನವಾಗಿದೆ. ಇದು ಹಾನಿಕಾರಕ ಸೂಕ್ಷ್ಮಜೀವಿಗಳನ್ನು ಪತ್ತೆಹಚ್ಚಲು ಸಾಧ್ಯವಿಲ್ಲ. ಆಹಾರ ಸ್ವೀಕಾರಕ್ಕೆ ಮಾನವ ಪರಿಶೀಲನೆ ಅತ್ಯಗತ್ಯ.\n\nನಿಮ್ಮ ಆಹಾರದ ಫೋಟೋ ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ.`,
        language: 'kn',
        intent: 'freshcheck_ai',
        action_buttons: [
          { label: 'FreshCheck AI ತೆರೆಯಿರಿ', path: '/freshcheck' },
          { label: 'ದಾನ ಫಾರ್ಮ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ', path: '/donor' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `🔍 **FreshCheck AI – स्मार्ट खाद्य गुणवत्ता सहायक:**\n\n• **यह कैसे काम करता है?** दान करने से पहले भोजन की तस्वीर अपलोड करें। FreshCheck AI दृश्य रंग, बनावट, फफूंद (Mold) और पैकेजिंग का विश्लेषण करके एक प्रारंभिक रिपोर्ट प्रदान करता है।\n• **3 आधिकारिक मूल्यांकन लेबल:**\n  1. **कोई स्पष्ट दृश्य चेतावनी संकेत नहीं (No Obvious Warning Signs)** – दृश्य रूप से सामान्य दिखता है, लेकिन मानव निरीक्षण अनिवार्य है।\n  2. **संभावित दृश्य खराबी के संकेत (Possible Spoilage Signs)** – खराबी के लक्षण मिले हैं। इसे कदापि दान न करें।\n  3. **अनिश्चित – भौतिक निरीक्षण आवश्यक (Uncertain – Manual Inspection Required)** – तस्वीर अस्पष्ट होने पर।\n\n⚠️ **अनिवार्य खाद्य सुरक्षा नियम:**\nएआई छवि विश्लेषण पूरी तरह से एक प्रारंभिक दृश्य मूल्यांकन है। यह हानिकारक सूक्ष्मजीवों, विषाक्त पदार्थों या छिपे हुए संदूषण का पता नहीं लगा सकता है। अंतिम भोजन स्वीकृति के लिए उचित मानवीय निरीक्षण और खाद्य सुरक्षा जांच आवश्यक है।`,
        language: 'hi',
        intent: 'freshcheck_ai',
        action_buttons: [
          { label: 'FreshCheck AI खोलें', path: '/freshcheck' },
          { label: 'दान फॉर्म में जांचें', path: '/donor' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `🔍 **FreshCheck AI – Smart Food Quality Assistant:**\n\n• **How it works:** Upload a food photograph before donating. FreshCheck AI scans surface color, texture consistency, visible mold-like growth, packaging integrity, and discoloration to generate a preliminary visual assessment.\n• **The 3 Official Visual Assessment Labels:**\n  1. **No Obvious Visible Warning Signs** – Looks visually normal, but requires checking preparation time, storage temperature, and human inspection.\n  2. **Possible Visible Spoilage Signs** – Visible signs of deterioration detected. Must NOT be distributed.\n  3. **Uncertain – Manual Inspection Required** – Lighting or image clarity is insufficient.\n\n⚠️ **Mandatory Food Safety Rule:**\nAI image analysis is only a preliminary visual assessment. It cannot detect harmful microorganisms, toxins, or hidden contamination. Final food acceptance requires appropriate human inspection and sensory checks.\n\nClick below to try FreshCheck AI right now!`,
      language: 'en',
      intent: 'freshcheck_ai',
      action_buttons: [
        { label: 'Launch FreshCheck AI', path: '/freshcheck' },
        { label: 'Check in Donation Form', path: '/donor' },
      ],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleFoodSafety(lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    if (lang === 'kn') {
      return {
        reply: `⚠️ **ಆಹಾರ ಸುರಕ್ಷತೆ ಮತ್ತು FSSAI ಮಾರ್ಗಸೂಚಿಗಳು:**\n\n• **ತಯಾರಿಸಿದ ಆಹಾರ:** ಅಡುಗೆ ಮಾಡಿದ 4 ರಿಂದ 6 ಗಂಟೆಗಳ ಒಳಗೆ ಶುಚಿಯಾದ ಮುಚ್ಚಳವಿರುವ ಪಾತ್ರೆಗಳಲ್ಲಿ ಪ್ಯಾಕ್ ಮಾಡಿ ವಿತರಿಸಬೇಕು.\n• **ಹಾಲಿನ ಉತ್ಪನ್ನಗಳು:** ಹಾಲು, ಪನೀರ್ ಮತ್ತು ಮೊಸರನ್ನು 4°C ಗಿಂತ ಕಡಿಮೆ ತಾಪಮಾನದಲ್ಲಿ ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್‌ನಲ್ಲಿಡಬೇಕು.\n• **ಪ್ಯಾಕೇಜ್ಡ್ ಆಹಾರ:** ಸೀಲ್ ಮಾಡಲಾದ ಮತ್ತು ಮುಕ್ತಾಯ ದಿನಾಂಕ (Expiry Date) ಮೀರದ ಆಹಾರವನ್ನು ಮಾತ್ರ ದಾನ ಮಾಡಬಹುದು.\n\n**ಪ್ರಮುಖ ಸೂಚನೆ:** ಯಾವುದೇ ಆಹಾರವು ಬಣ್ಣಗೆಟ್ಟಿದ್ದರೆ, ಅಸಹಜ ವಾಸನೆ ಹೊಂದಿದ್ದರೆ ಅಥವಾ ಕೆಟ್ಟಿದ್ದರೆ ದಯವಿಟ್ಟು ದಾನ ಮಾಡಬೇಡಿ. AI ಕೇವಲ ಸಾಮಾನ್ಯ ಮಾಹಿತಿ ನೀಡುತ್ತದೆ; ಮಾನವ ಪರಿಶೀಲನೆ ಅತ್ಯಗತ್ಯ.`,
        language: 'kn',
        intent: 'food_safety',
        action_buttons: [
          { label: 'ದಾನ ರಚಿಸಿ', path: '/donor' },
          { label: 'ಹೆಚ್ಚಿನ ಮಾಹಿತಿ', path: '/how-it-works' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `⚠️ **खाद्य सुरक्षा और FSSAI स्वच्छता दिशानिर्देश:**\n\n• **पकाया गया भोजन:** तैयार होने के 4 से 6 घंटे के भीतर साफ, ढके हुए बर्तनों में पैक करके वितरित किया जाना चाहिए।\n• **डेयरी उत्पाद:** दूध, पनीर और दही को 4°C से कम तापमान पर कोल्ड स्टोरेज में रखा जाना चाहिए।\n• **पैकेज्ड खाद्य पदार्थ:** केवल सीलबंद और वैध समाप्ति तिथि (Expiry Date) वाले खाद्य पदार्थों को ही स्वीकार किया जा सकता है।\n\n**अनिवार्य सुरक्षा सूचना:** एआई केवल सूचनात्मक मार्गदर्शन प्रदान करता है। यदि भोजन में असामान्य गंध, रंग परिवर्तन या अनुचित भंडारण हो, तो उसे वितरित न करें। मानवीय भौतिक निरीक्षण हमेशा अनिवार्य है।`,
        language: 'hi',
        intent: 'food_safety',
        action_buttons: [
          { label: 'भोजन दान करें', path: '/donor' },
          { label: 'सुरक्षा मानक पढ़ें', path: '/how-it-works' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `⚠️ **Food Safety & Hygiene Guidelines (FSSAI Standards):**\n\n• **Cooked Food:** Must be packed in clean, food-grade containers within 4 to 6 hours of preparation.\n• **Dairy Products:** Milk, paneer, and curd must be stored below 4°C in refrigerated cold storage.\n• **Packaged Goods:** Only unopened, sealed food with valid expiry dates can be accepted.\n\n**Mandatory Safety Notice:** AI provides informational guidance only and cannot inspect food quality. If food has an off odor, visible discoloration, or was improperly stored, it must be flagged and NOT distributed. Donor and volunteer physical inspection is always required.`,
      language: 'en',
      intent: 'food_safety',
      action_buttons: [
        { label: 'Create Donation', path: '/donor' },
        { label: 'Read Safety Standards', path: '/how-it-works' },
      ],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleSupport(lang: 'en' | 'kn' | 'hi'): ChatResponseResult {
    if (lang === 'kn') {
      return {
        reply: `FoodRescue ಬೆಂಬಲ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಲು:\n\n• **ದೂರವಾಣಿ:** +91 8354 220000 (ಬೆಳಗ್ಗೆ 9 ರಿಂದ ರಾತ್ರಿ 8 ರವರೆಗೆ)\n• **ಇಮೇಲ್:** support@annasetu.org\n• **ಕೇಂದ್ರ ಕಚೇರಿ:** ನವನಗರ, ಬಾಗಲಕೋಟೆ, ಕರ್ನಾಟಕ 587102\n\nಯಾವುದೇ ತಾಂತ್ರಿಕ ದೂರು ಅಥವಾ ವಿತರಣಾ ಸಮಸ್ಯೆಯನ್ನು ಪರಿಹರಿಸಲು ನಮ್ಮ ತಂಡ ಸದಾ ಸಿದ್ಧವಿದೆ.`,
        language: 'kn',
        intent: 'complaint',
        action_buttons: [{ label: 'ಹೋಮ್ ಪೇಜ್', path: '/' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `FoodRescue सहायता एवं शिकायत निवारण टीम से संपर्क करें:\n\n• **हेल्पडेस्क फ़ोन:** +91 8354 220000 (सुबह 9:00 से रात 8:00 बजे तक)\n• **ईमेल सहायता:** support@annasetu.org\n• **क्षेत्रीय केंद्र:** नवानगर, बागलकोट, कर्नाटक 587102\n\nकिसी भी तकनीकी समस्या या दान संबंधी सहायता के लिए हमारी टीम सदैव उपलब्ध है।`,
        language: 'hi',
        intent: 'complaint',
        action_buttons: [{ label: 'होम पेज', path: '/' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `To reach the FoodRescue Support & Grievance Team:\n\n• **Helpdesk Phone:** +91 8354 220000 (Mon–Sun, 9:00 AM – 8:00 PM)\n• **Email Support:** support@annasetu.org\n• **Regional Hub:** Navanagar, Bagalkote, Karnataka 587102\n\nIf you have a delivery issue or account complaint, please contact us with your donation/task reference ID for priority resolution.`,
      language: 'en',
      intent: 'complaint',
      action_buttons: [{ label: 'Go to Home', path: '/' }],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleGeneralOverview(lang: 'en' | 'kn' | 'hi', _ctx: ChatRequestContext): ChatResponseResult {
    if (lang === 'kn') {
      return {
        reply: `ನಮಸ್ಕಾರ! ನಾನು **RescueAI**, ನಿಮ್ಮ ಸ್ಮಾರ್ಟ್ ಆಹಾರ ಸಂರಕ್ಷಣಾ ಸಹಾಯಕ.\n\nFoodRescue ಕರ್ನಾಟಕದ ಬಾಗಲಕೋಟೆ ಜಿಲ್ಲೆ ಹಾಗೂ ಸುತ್ತಮುತ್ತಲ ಪ್ರದೇಶಗಳಲ್ಲಿ ಹೋಟೆಲ್‌ಗಳು, ರೆಸ್ಟೋರೆಂಟ್‌ಗಳು ಮತ್ತು ಸಮಾರಂಭಗಳಿಂದ ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ಸಂಗ್ರಹಿಸಿ, ಅಗತ್ಯವಿರುವವರಿಗೆ ಹಂಚುವ ಪರಿಶೀಲಿತ NGOಗಳಿಗೆ ತಲುಪಿಸುತ್ತದೆ.\n\nನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ಕೆಳಗಿನ ಆಯ್ಕೆಗಳನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ನೇರವಾಗಿ ಟೈಪ್ ಮಾಡಿ.`,
        language: 'kn',
        intent: 'general_faq',
        action_buttons: [
          { label: 'ಹತ್ತಿರದ NGOಗಳನ್ನು ಹುಡುಕಿ', path: '/map' },
          { label: 'ಆಹಾರ ದಾನ ಮಾಡಿ', path: '/donor' },
          { label: 'ಸ್ವಯಂಸೇವಕರಾಗಿ ಸೇರಿ', path: '/register?role=volunteer' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (lang === 'hi') {
      return {
        reply: `नमस्ते! मैं **RescueAI** हूँ, आपका स्मार्ट खाद्य बचाव सहायक।\n\nFoodRescue कर्नाटक के बागलकोट जिले और आसपास के क्षेत्रों में होटलों, रेस्तरां और आयोजनों से अतिरिक्त ताजा भोजन एकत्र करके जरूरतमंदों को भोजन कराने वाले सत्यापित एनजीओ तक पहुँचाता है।\n\nआज मैं आपकी क्या सहायता कर सकता हूँ? नीचे दिए गए विकल्पों पर क्लिक करें या सीधे अपना प्रश्न लिखें!`,
        language: 'hi',
        intent: 'general_faq',
        action_buttons: [
          { label: 'मानचित्र पर एनजीओ खोजें', path: '/map' },
          { label: 'भोजन दान करें', path: '/donor' },
          { label: 'स्वयंसेवक बनें', path: '/register?role=volunteer' },
        ],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: `Welcome to **FoodRescue**! I'm **RescueAI**, your smart food rescue assistant.\n\nFoodRescue connects restaurants, event organizers, and households across Bagalkote and Karnataka with verified NGOs and volunteer delivery partners to ensure good surplus food feeds people in need rather than going to landfills.\n\nHow can I help you today? You can choose a quick action below or ask me any question!`,
      language: 'en',
      intent: 'general_faq',
      action_buttons: [
        { label: 'Explore NGOs on Map', path: '/map' },
        { label: 'Donate Food', path: '/donor' },
        { label: 'Join as Volunteer', path: '/register?role=volunteer' },
      ],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }
}

export const aiService = new AIService();

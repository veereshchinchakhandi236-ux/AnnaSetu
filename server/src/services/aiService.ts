import { config } from '../config.js';
import { db } from '../db/database.js';
import { ChatbotActionButton, NGOProfile, User } from '../types/index.js';

export interface ChatRequestContext {
  message: string;
  sessionId: string;
  language?: 'en' | 'kn';
  user?: User;
  donorProfile?: any;
  ngoProfile?: any;
  volunteerProfile?: any;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
}

export interface ChatResponseResult {
  reply: string;
  language: 'en' | 'kn';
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

// Extract location from query
function extractLocation(query: string): string | null {
  const lower = query.toLowerCase();
  for (const taluk of BAGALKOTE_TALUKS) {
    if (lower.includes(taluk.toLowerCase())) {
      return taluk;
    }
  }
  // Common variants and Kannada names
  if (lower.includes('ಬಾಗಲಕೋಟೆ') || lower.includes('bagalkot')) return 'Bagalkote';
  if (lower.includes('ಜಮಖಂಡಿ') || lower.includes('jamakhandi')) return 'Jamkhandi';
  if (lower.includes('ಮುಧೋಳ') || lower.includes('mudhol')) return 'Mudhol';
  if (lower.includes('ಬಾದಾಮಿ') || lower.includes('badami')) return 'Badami';
  if (lower.includes('ಇಳಕಲ್') || lower.includes('ilkal')) return 'Ilkal';
  if (lower.includes('ಗುಳೇದಗುಡ್ಡ') || lower.includes('guledgudd')) return 'Guledagudda';
  if (lower.includes('ಹುನಗುಂದ') || lower.includes('hungund')) return 'Hungund';
  if (lower.includes('ಬೀಳಗಿ') || lower.includes('bilagi')) return 'Bilagi';
  if (lower.includes('ಮಹಾಲಿಂಗಪುರ') || lower.includes('mahalingpur')) return 'Mahalingpur';
  if (lower.includes('ರಬಕವಿ') || lower.includes('ಬನಹಟ್ಟಿ') || lower.includes('banhatti')) return 'Rabkavi-Banhatti';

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
    const detectedLang: 'en' | 'kn' = ctx.language || (isKannada(rawMessage) ? 'kn' : 'en');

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

    // 2. Intelligent Database-Connected Engine (Full bilingual support & real DB queries)
    return this.processWithDatabaseAI(rawMessage, detectedLang, ctx);
  }

  // --- Real Google Gemini API Integration ---
  private async callGeminiAPI(
    message: string,
    lang: 'en' | 'kn',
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

    const systemPrompt = `You are "RescueAI – Your Smart Food Rescue Assistant", the official AI conversational assistant for "FoodRescue" (AnnaSetu), a smart food donation and redistribution platform in Karnataka, India, specializing in Bagalkote district and surrounding regions.

PRIMARY OBJECTIVES:
1. Provide helpful, accurate, polite, and actionable answers about food rescue, donations, volunteer operations, NGO capacities, and food safety.
2. Only use real data from the database below. Never invent fake NGO names, contact numbers, or addresses.
3. LANGUAGE REQUIREMENT: The user's query language is "${lang === 'kn' ? 'Kannada (ಕನ್ನಡ)' : 'English'}". You MUST respond in the EXACT same language (${lang === 'kn' ? 'Kannada' : 'English'}). If Kannada, use natural, grammatically correct Kannada script.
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
  "reply": "Your markdown-formatted helpful answer in ${lang === 'kn' ? 'Kannada' : 'English'}",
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
        parts: [{ text: 'Understood. I am RescueAI, ready to assist FoodRescue users in Karnataka with authentic database information.' }],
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
        action_buttons: [{ label: 'Explore Interactive Map', path: '/map' }],
        model: 'gemini-1.5-flash',
        is_ai_generated: true,
      };
    }
  }

  // --- Intelligent Database-Connected Engine (No external API needed) ---
  public processWithDatabaseAI(
    message: string,
    lang: 'en' | 'kn',
    ctx: ChatRequestContext
  ): ChatResponseResult {
    const lower = message.toLowerCase().trim();
    const isKn = lang === 'kn' || isKannada(message);

    // 1. Intent: Find Nearby NGOs
    const location = extractLocation(message);
    const mentionsNGO =
      lower.includes('ngo') ||
      lower.includes('find') ||
      lower.includes('near') ||
      lower.includes('ಹತ್ತಿರ') ||
      lower.includes('ಹುಡುಕಿ') ||
      lower.includes('ಎನ್‌ಜಿಒ') ||
      lower.includes('ಸಂಸ್ಥೆ');

    if (location || mentionsNGO) {
      return this.handleNGOFinder(location, isKn);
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
      lower.includes('ಪರಿಶೀಲನೆ')
    ) {
      return this.handleFreshCheckAI(message, isKn);
    }

    // 2. Intent: Donate Food / How to Donate
    if (
      lower.includes('donate') ||
      lower.includes('food') ||
      lower.includes('post') ||
      lower.includes('ದಾನ') ||
      lower.includes('ಆಹಾರ') ||
      lower.includes('ನೀಡು')
    ) {
      return this.handleDonateGuidance(ctx, isKn);
    }

    // 3. Intent: Track Donation / Status
    if (
      lower.includes('track') ||
      lower.includes('status') ||
      lower.includes('delivery') ||
      lower.includes('ಟ್ರ್ಯಾಕ್') ||
      lower.includes('ಸ್ಥಿತಿ') ||
      lower.includes('ತಲುಪ')
    ) {
      return this.handleTracking(ctx, isKn);
    }

    // 4. Intent: Volunteer Opportunities & Tasks
    if (
      lower.includes('volunteer') ||
      lower.includes('delivery task') ||
      lower.includes('pickup') ||
      lower.includes('ಸ್ವಯಂಸೇವಕ') ||
      lower.includes('ಕಾರ್ಯ')
    ) {
      return this.handleVolunteer(ctx, isKn);
    }

    // 5. Intent: NGO Registration / Acceptance
    if (
      lower.includes('register as ngo') ||
      lower.includes('accept food') ||
      lower.includes('ಸ್ವೀಕರಿಸು') ||
      lower.includes('ನೋಂದಣಿ')
    ) {
      return this.handleNGORegistration(ctx, isKn);
    }

    // 6. Intent: Food Safety & Standards
    if (
      lower.includes('safe') ||
      lower.includes('hygiene') ||
      lower.includes('expiry') ||
      lower.includes('fssai') ||
      lower.includes('ಸುರಕ್ಷತೆ') ||
      lower.includes('ಹಾಳಾದ')
    ) {
      return this.handleFoodSafety(isKn);
    }

    // 7. Intent: Complaint & Support
    if (
      lower.includes('complaint') ||
      lower.includes('support') ||
      lower.includes('help') ||
      lower.includes('contact') ||
      lower.includes('ದೂರು') ||
      lower.includes('ಸಂಪರ್ಕ')
    ) {
      return this.handleSupport(isKn);
    }

    // Default: Welcome & Platform Overview
    return this.handleGeneralOverview(isKn, ctx);
  }

  // --- Handlers for Intents ---

  private handleNGOFinder(location: string | null, isKn: boolean): ChatResponseResult {
    const verifiedNGOs = db.getNGOProfiles().filter((n) => n.verification_status === 'verified');

    let matched: NGOProfile[] = [];
    if (location) {
      matched = verifiedNGOs.filter(
        (n) =>
          n.city.toLowerCase().includes(location.toLowerCase()) ||
          n.address.toLowerCase().includes(location.toLowerCase()) ||
          n.district.toLowerCase().includes(location.toLowerCase()) ||
          n.service_area.toLowerCase().includes(location.toLowerCase())
      );
    }

    if (matched.length === 0) {
      // If no exact match for taluk, return Bagalkote cluster NGOs
      matched = verifiedNGOs.slice(0, 4);
    }

    const locLabel = location || (isKn ? 'ಬಾಗಲಕೋಟೆ ಜಿಲ್ಲೆ' : 'Bagalkote District');

    if (isKn) {
      const ngoListText = matched
        .slice(0, 3)
        .map(
          (n) =>
            `• **${n.ngo_name}**\n  - ವಿಳಾಸ: ${n.address || n.city}\n  - ಸಂಗ್ರಹ ಸಾಮರ್ಥ್ಯ: ${n.available_capacity_kg || 0} ಕೆಜಿ\n  - ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್: ${n.has_cold_storage ? 'ಲಭ್ಯವಿದೆ' : 'ಇಲ್ಲ'}\n  - ಸಂಪರ್ಕ: ${n.contact_phone || 'ಲಭ್ಯವಿದೆ'}`
        )
        .join('\n\n');

      return {
        reply: `**${locLabel}** ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ನೋಂದಾಯಿತ ಮತ್ತು ಪರಿಶೀಲಿಸಲಾದ NGO ಸಂಸ್ಥೆಗಳು:\n\n${ngoListText}\n\nಇಂಟರಾಕ್ಟಿವ್ ನಕ್ಷೆಯಲ್ಲಿ ಎಲ್ಲಾ ಸಂಸ್ಥೆಗಳ ನಿಖರ ಸ್ಥಳ ಮತ್ತು ಮಾರ್ಗವನ್ನು ನೀವು ವೀಕ್ಷಿಸಬಹುದು.`,
        language: 'kn',
        intent: 'find_ngo',
        action_buttons: [
          { label: 'ನಕ್ಷೆಯಲ್ಲಿ NGOಗಳನ್ನು ವೀಕ್ಷಿಸಿ', path: '/map' },
          { label: 'ಆಹಾರ ದಾನ ಮಾಡಿ', path: '/donor' },
        ],
        matched_ngos: matched,
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    const ngoListText = matched
      .slice(0, 3)
      .map(
        (n) =>
          `• **${n.ngo_name}**\n  - Address: ${n.address || n.city}\n  - Available Capacity: ${n.available_capacity_kg || 0} kg\n  - Cold Storage: ${n.has_cold_storage ? 'Equipped (Refrigerated)' : 'Dry Storage'}\n  - Contact: ${n.contact_phone || 'Verified'}`
      )
      .join('\n\n');

    return {
      reply: `Here are verified NGOs registered near **${locLabel}** retrieved directly from the database:\n\n${ngoListText}\n\nYou can click below to explore all organizations, check live capacities, and calculate delivery routes.`,
      language: 'en',
      intent: 'find_ngo',
      action_buttons: [
        { label: 'Explore NGOs on Map', path: '/map' },
        { label: 'Donate Food Now', path: '/donor' },
      ],
      matched_ngos: matched,
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleDonateGuidance(ctx: ChatRequestContext, isKn: boolean): ChatResponseResult {
    const isDonor = ctx.user?.role === 'donor';

    if (isKn) {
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

  private handleTracking(ctx: ChatRequestContext, isKn: boolean): ChatResponseResult {
    if (!ctx.user) {
      if (isKn) {
        return {
          reply: `ನಿಮ್ಮ ಆಹಾರ ದಾನ ಅಥವಾ ವಿತರಣೆಯ ಸ್ಥಿತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು, ದಯವಿಟ್ಟು ನಿಮ್ಮ ಖಾತೆಗೆ ಲಾಗಿನ್ ಆಗಿ.`,
          language: 'kn',
          intent: 'track_donation',
          action_buttons: [{ label: 'ಲಾಗಿನ್ ಆಗಿ', path: '/login' }],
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
        const reply = isKn
          ? `ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಸದ್ಯ ಯಾವುದೇ ಸಕ್ರಿಯ ಆಹಾರ ದಾನಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ನೀವು ಹೊಸ ದಾನವನ್ನು ಪ್ರಾರಂಭಿಸಬಹುದು.`
          : `You do not have any active donations at the moment. You can create one now!`;
        return {
          reply,
          language: isKn ? 'kn' : 'en',
          intent: 'track_donation',
          action_buttons: [{ label: isKn ? 'ದಾನ ರಚಿಸಿ' : 'Create Donation', path: '/donor' }],
          model: 'database_ai',
          is_ai_generated: false,
        };
      }

      const statusMap: Record<string, string> = {
        available: isKn ? 'ಸ್ವೀಕಾರಕ್ಕೆ ಲಭ್ಯವಿದೆ' : 'Available for NGO',
        requested: isKn ? 'NGO ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ' : 'Requested by NGO',
        accepted: isKn ? 'NGO ಸ್ವೀಕರಿಸಿದೆ • ಸ್ವಯಂಸೇವಕರು ನಿಯೋಜಿತರಾಗಿದ್ದಾರೆ' : 'Accepted • Volunteer Assigned',
        in_transit: isKn ? 'ಮಾರ್ಗಮಧ್ಯದಲ್ಲಿದೆ (In Transit)' : 'In Transit with Volunteer',
        completed: isKn ? 'ಯಶಸ್ವಿಯಾಗಿ ತಲುಪಿಸಲಾಗಿದೆ' : 'Delivered & Completed',
      };

      const itemsText = donations
        .map(
          (d) =>
            `• **${d.food_name}** (${d.quantity_kg} kg)\n  - ಸ್ಥಿತಿ: ${statusMap[d.status] || d.status}\n  - ದಿನಾಂಕ: ${new Date(d.created_at).toLocaleDateString('en-IN')}`
        )
        .join('\n\n');

      return {
        reply: isKn
          ? `ನಿಮ್ಮ ಇತ್ತೀಚಿನ ಆಹಾರ ದಾನಗಳ ನೇರ ಸ್ಥಿತಿ:\n\n${itemsText}\n\nಹೆಚ್ಚಿನ ವಿವರಗಳಿಗಾಗಿ ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪರಿಶೀಲಿಸಿ.`
          : `Here is the live status of your recent donations:\n\n${itemsText}\n\nView the full timeline and delivery verification code in your dashboard.`,
        language: isKn ? 'kn' : 'en',
        intent: 'track_donation',
        action_buttons: [{ label: isKn ? 'ದಾತೃ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Donor Dashboard', path: '/donor' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    if (ctx.user.role === 'volunteer' && ctx.volunteerProfile) {
      return {
        reply: isKn
          ? `ಸ್ವಯಂಸೇವಕರಾಗಿ ನಿಮಗೆ ನಿಯೋಜಿಸಲಾದ ಪಿಕಪ್ ಮತ್ತು ವಿತರಣಾ ಕಾರ್ಯಗಳನ್ನು ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನೇರ ನಕ್ಷೆಯೊಂದಿಗೆ ವೀಕ್ಷಿಸಬಹುದು.`
          : `As a volunteer, you can view your assigned pickup and delivery tasks, along with interactive turn navigation, in your Volunteer Dashboard.`,
        language: isKn ? 'kn' : 'en',
        intent: 'volunteer_tasks',
        action_buttons: [{ label: isKn ? 'ಕಾರ್ಯಗಳನ್ನು ವೀಕ್ಷಿಸಿ' : 'View Tasks', path: '/volunteer' }],
        model: 'database_ai',
        is_ai_generated: false,
      };
    }

    return {
      reply: isKn
        ? `ನೋಂದಾಯಿತ NGO ಸಂಸ್ಥೆಯಾಗಿ ನೀವು ಸ್ವೀಕರಿಸಿದ ಆಹಾರ ದಾನಗಳ ವಿವರ ಮತ್ತು ಬರುವ ಸ್ವಯಂಸೇವಕರ ಸ್ಥಿತಿಯನ್ನು NGO ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ವೀಕ್ಷಿಸಬಹುದು.`
        : `As a registered NGO, you can monitor incoming surplus food deliveries and confirmed meals in your NGO Dashboard.`,
      language: isKn ? 'kn' : 'en',
      intent: 'track_donation',
      action_buttons: [{ label: isKn ? 'NGO ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'NGO Dashboard', path: '/ngo' }],
      model: 'database_ai',
      is_ai_generated: false,
    };
  }

  private handleVolunteer(ctx: ChatRequestContext, isKn: boolean): ChatResponseResult {
    const isVolunteer = ctx.user?.role === 'volunteer';

    if (isKn) {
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

  private handleNGORegistration(ctx: ChatRequestContext, isKn: boolean): ChatResponseResult {
    const isNGO = ctx.user?.role === 'ngo';

    if (isKn) {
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

  private handleFreshCheckAI(message: string, isKn: boolean): ChatResponseResult {
    if (isKn) {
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

  private handleFoodSafety(isKn: boolean): ChatResponseResult {
    if (isKn) {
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

  private handleSupport(isKn: boolean): ChatResponseResult {
    if (isKn) {
      return {
        reply: `FoodRescue ಬೆಂಬಲ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಲು:\n\n• **ದೂರವಾಣಿ:** +91 8354 220000 (ಬೆಳಗ್ಗೆ 9 ರಿಂದ ರಾತ್ರಿ 8 ರವರೆಗೆ)\n• **ಇಮೇಲ್:** support@annasetu.org\n• **ಕೇಂದ್ರ ಕಚೇರಿ:** ನವನಗರ, ಬಾಗಲಕೋಟೆ, ಕರ್ನಾಟಕ 587102\n\nಯಾವುದೇ ತಾಂತ್ರಿಕ ದೂರು ಅಥವಾ ವಿತರಣಾ ಸಮಸ್ಯೆಯನ್ನು ಪರಿಹರಿಸಲು ನಮ್ಮ ತಂಡ ಸದಾ ಸಿದ್ಧವಿದೆ.`,
        language: 'kn',
        intent: 'complaint',
        action_buttons: [{ label: 'ಹೋಮ್ ಪೇಜ್', path: '/' }],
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

  private handleGeneralOverview(isKn: boolean, _ctx: ChatRequestContext): ChatResponseResult {
    if (isKn) {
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

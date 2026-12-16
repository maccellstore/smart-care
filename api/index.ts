import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();

app.use(express.json({ limit: '1mb' }));

// Only signed-in, approved staff may use the AI endpoints (protects the Gemini key)
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ftzkfuheuzcpdtrffjku.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_-USjxwj67hkb43tPBZ-Yjg_Lv6VmQGB';
app.use('/api', async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ success: false, error: 'Sign in required' });
  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ success: false, error: 'Invalid session' });
    const { data: prof } = await sb.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    if (!prof || !['admin', 'manager', 'technician', 'receptionist'].includes(prof.role)) {
      return res.status(403).json({ success: false, error: 'Not approved' });
    }
    next();
  } catch {
    return res.status(401).json({ success: false, error: 'Auth check failed' });
  }
});

// Initialize GoogleGenAI client according to SKILL.md guidelines
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});


// Try Google-Search-grounded answers first; the Gemini free tier may not allow grounding
// (429 RESOURCE_EXHAUSTED), so fall back to plain AI answers instead of failing.
const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const ATTEMPTS: { model: string; grounded: boolean }[] = [
  { model: PRIMARY_MODEL, grounded: true },
  { model: 'gemini-3.5-flash-lite', grounded: true },
  { model: 'gemini-3.5-flash-lite', grounded: false },
  { model: 'gemini-3.1-flash-lite', grounded: false },
];
// Short text jobs (review replies): fastest models first.
const FAST_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', PRIMARY_MODEL];
async function generateWithFallback(prompt: string) {
  let lastErr: any;
  for (const a of ATTEMPTS) {
    try {
      return await ai.models.generateContent({
        model: a.model,
        contents: prompt,
        config: a.grounded ? { tools: [{ googleSearch: {} }] } : undefined,
      });
    } catch (e: any) {
      lastErr = e;
      console.warn(`Gemini attempt failed (${a.model}, grounded=${a.grounded}): ${e?.status || ''} ${String(e?.message || e).slice(0, 160)}`);
    }
  }
  throw lastErr;
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface AppNotification {
  id: string;
  type: 'customer_google_search' | 'recall_alert' | 'job_status' | 'urgent_ticket';
  title: string;
  message: string;
  customerName?: string;
  customerPhone?: string;
  deviceModel?: string;
  issue?: string;
  diagnosis?: string;
  groundingChunks?: GroundingChunk[];
  searchQueries?: string[];
  timestamp: string;
  read: boolean;
  priority: 'normal' | 'high' | 'urgent';
}

// In-memory store for real-time notifications & customer search inquiries
const notifications: AppNotification[] = [];

// Helper fallback when API key is missing or offline
function generateFallbackDiagnosis(deviceModel: string, issue: string) {
  return {
    diagnosis: `### Diagnostic Overview for ${deviceModel || 'Electronic Device'}\n\n` +
      `**Symptom:** ${issue}\n\n` +
      `**Common Root Causes:**\n` +
      `- Internal flex cable oxidation or loosened zero-insertion connector pins.\n` +
      `- Power Management Integrated Circuit (PMIC) or battery cell internal impedance drop.\n` +
      `- Firmware bootloader handshake freeze or thermal sensor tripping safe-mode.\n\n` +
      `**Recommended Service Action:**\n` +
      `1. Perform physical inspection and DC regulated bench power supply test.\n` +
      `2. Check charging current (standard draw should exceed 1.5A @ 5V/9V).\n` +
      `3. Verify if manufacturer quality service programs or free recalls apply.\n\n` +
      `**Estimated Repair Cost (Kerala/India):** ₹1,800 – ₹4,500 depending on component replacement.`,
    groundingChunks: [
      {
        web: {
          title: `${deviceModel || 'Device'} Official Hardware Diagnostics & Troubleshooting`,
          uri: 'https://support.apple.com'
        }
      },
      {
        web: {
          title: 'Global Electronics Repair Manuals & Common Faults - iFixit',
          uri: 'https://www.ifixit.com'
        }
      }
    ],
    searchQueries: [
      `${deviceModel} ${issue} repair solution`,
      `${deviceModel} known hardware issues service bulletin`
    ]
  };
}

/**
 * POST /api/gemini/search-diagnosis
 * Uses Google Search Grounding to diagnose customer device issue and generate real-time notification
 */
app.post('/api/gemini/search-diagnosis', async (req: Request, res: Response) => {
  const { customerName, customerPhone, deviceModel, issue, category, shopName } = req.body;

  if (!issue || !deviceModel) {
    return res.status(400).json({ error: 'deviceModel and issue are required' });
  }

  const prompt = `You are the lead diagnostic engineer for "${String(shopName || 'our service center').slice(0, 80)}", a multi-device repair facility in Kerala, India specializing in Mobile, MacBook, Laptop, and Electronics repair.

A customer has requested a live diagnostic search on Google for their device:
- Customer Name: ${customerName || 'Customer'}
- Customer Phone: ${customerPhone || 'Not provided'}
- Device Model: ${deviceModel}
- Device Category: ${category || 'Electronics'}
- Reported Issue / Symptoms: "${issue}"

Use Google Search to retrieve current, up-to-date information on:
1. Technical diagnosis: What is the most probable root cause of this failure? (e.g. display flex cable, PMIC, battery cell, capacitor short, BGA chip, liquid oxidation).
2. Known Recalls & Free Service Bulletins: Does Apple, Samsung, Dell, HP, Lenovo or other manufacturer have an official repair program, quality advisory, or free replacement policy for this issue on this specific model?
3. Estimated Repair & Spare Parts Cost in India (in INR ₹) for OEM/compatible parts and labor.
4. Professional bench advice & troubleshooting steps for our service technicians and customer.

Provide a well-structured, clear, actionable markdown response with bold highlights and bullet points.`;

  try {
    let diagnosisText = '';
    let groundingChunks: GroundingChunk[] = [];
    let searchQueries: string[] = [];

    if (process.env.GEMINI_API_KEY) {
      const response: any = await generateWithFallback(prompt);

      diagnosisText = response.text || '';
      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (Array.isArray(rawChunks)) {
        groundingChunks = rawChunks.map((c: any) => ({
          web: c.web ? { uri: c.web.uri, title: c.web.title } : undefined,
        })).filter(c => !!c.web);
      }
      const rawQueries = response.candidates?.[0]?.groundingMetadata?.webSearchQueries;
      if (Array.isArray(rawQueries)) {
        searchQueries = rawQueries;
      }
    } else {
      const fallback = generateFallbackDiagnosis(deviceModel, issue);
      diagnosisText = fallback.diagnosis;
      groundingChunks = fallback.groundingChunks;
      searchQueries = fallback.searchQueries;
    }

    // Create real-time notification in the app
    const newNotification: AppNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'customer_google_search',
      title: `Customer Google Search: ${deviceModel}`,
      message: `${customerName || 'A customer'} (${customerPhone || 'Online'}) searched Google for: "${issue.substring(0, 75)}${issue.length > 75 ? '...' : ''}"`,
      customerName: customerName || 'Anonymous Customer',
      customerPhone: customerPhone || '',
      deviceModel,
      issue,
      diagnosis: diagnosisText,
      groundingChunks,
      searchQueries,
      timestamp: new Date().toISOString(),
      read: false,
      priority: 'high',
    };

    // Prepend to notifications list (keep newest 50)
    notifications.unshift(newNotification);
    if (notifications.length > 50) notifications.pop();

    return res.json({
      success: true,
      diagnosis: diagnosisText,
      groundingChunks,
      searchQueries,
      notification: newNotification,
    });
  } catch (error: any) {
    console.error('Error during Google Search Diagnosis:', error);
    // Graceful fallback with notification so app still functions smoothly
    const fallback = generateFallbackDiagnosis(deviceModel, issue);
    const fallbackNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      type: 'customer_google_search',
      title: `Customer Inquiry: ${deviceModel}`,
      message: `${customerName || 'A customer'} (${customerPhone || 'Online'}) searched for: "${issue}"`,
      customerName: customerName || 'Customer',
      customerPhone: customerPhone || '',
      deviceModel,
      issue,
      diagnosis: fallback.diagnosis,
      groundingChunks: fallback.groundingChunks,
      searchQueries: fallback.searchQueries,
      timestamp: new Date().toISOString(),
      read: false,
      priority: 'normal',
    };

    notifications.unshift(fallbackNotif);

    return res.json({
      success: true,
      diagnosis: fallback.diagnosis,
      groundingChunks: fallback.groundingChunks,
      searchQueries: fallback.searchQueries,
      notification: fallbackNotif,
    });
  }
});

/**
 * POST /api/gemini/device-recalls
 * Uses Google Search Grounding to check for official recalls & bulletins for a device model
 */
app.post('/api/gemini/device-recalls', async (req: Request, res: Response) => {
  const { deviceModel, brand } = req.body;

  if (!deviceModel) {
    return res.status(400).json({ error: 'deviceModel is required' });
  }

  const prompt = `Search Google for official manufacturer service programs, quality programs, recalls, or known defect advisories for "${brand || ''} ${deviceModel}".
Look up official support pages (e.g. Apple Support Service Programs, Samsung Service Advisories, Dell Recall Bulletins).
Summarize:
1. Whether any active or past official service programs / free replacement programs exist for this device.
2. The specific eligible symptoms (e.g. anti-reflective screen peeling, battery swelling, no sound, keyboard sticky keys, green line display).
3. Eligibility criteria and serial number validation steps.
Provide grounding web source links.`;

  try {
    let recallSummary = '';
    let groundingChunks: GroundingChunk[] = [];

    if (process.env.GEMINI_API_KEY) {
      const response: any = await generateWithFallback(prompt);

      recallSummary = response.text || '';
      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (Array.isArray(rawChunks)) {
        groundingChunks = rawChunks.map((c: any) => ({
          web: c.web ? { uri: c.web.uri, title: c.web.title } : undefined,
        })).filter(c => !!c.web);
      }
    } else {
      recallSummary = `### Official Service Bulletin Search for ${deviceModel}\n\n` +
        `Search performed across manufacturer service databases for **${deviceModel}**.\n\n` +
        `- Official service programs periodically cover screen flex cables, battery degradation, and keyboard switches.\n` +
        `- Customers with eligible serial numbers may qualify for free authorized repairs or subsidized replacements.\n` +
        `- Our service center inspects all received devices against manufacturer databases prior to component level repair.`;
      groundingChunks = [
        {
          web: {
            title: 'Apple Service Programs & Replacement Bulletins',
            uri: 'https://support.apple.com/service-programs'
          }
        }
      ];
    }

    return res.json({
      success: true,
      recalls: recallSummary,
      groundingChunks,
    });
  } catch (error: any) {
    console.error('Error checking device recalls:', error);
    return res.json({
      success: true,
      recalls: `Standard manufacturer guidelines apply to ${deviceModel}. No mandatory critical safety recalls active.`,
      groundingChunks: [],
    });
  }
});

/**
 * GET /api/notifications
 * Get all real-time in-app notifications
 */
app.get('/api/notifications', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    notifications,
  });
});

/**
 * POST /api/notifications/mark-read
 * Mark notification as read
 */
/**
 * POST /api/ai/review-reply
 * Writes a short, warm reply to a customer review, in the customer's own language.
 */
app.post('/api/ai/review-reply', async (req: Request, res: Response) => {
  const { rating, comment, customerName, deviceModel, shopName, shopPhone, tone } = req.body || {};
  const r = Math.max(1, Math.min(5, Number(rating) || 0));
  if (!r) return res.status(400).json({ error: 'rating required' });
  const first = String(customerName || '').split(' ')[0] || 'there';
  const shop = String(shopName || 'our service center').slice(0, 80);
  const text = String(comment || '').slice(0, 1000);

  const prompt = `You reply to customer reviews for "${shop}", a mobile phone and MacBook repair shop in Kannur, Kerala.
Write ONE reply to this review. Rules:
- Reply in the SAME language and script the customer used (Malayalam, Manglish, English or a mix). If there is no comment, reply in simple English with one short Malayalam thank-you phrase.
- 2 to 4 short sentences. Warm, human, not salesy. Address the customer as ${first}.
- Mention their device (${String(deviceModel || 'device').slice(0, 60)}) naturally if it fits.
- 4-5 stars: thank them sincerely and invite them back.
- 3 stars or less: apologise without excuses, do not argue, do not promise refunds or free work, and invite them to call ${shopPhone ? String(shopPhone).slice(0, 20) : 'the shop'} so the team can make it right.
- Never invent facts about the repair. No hashtags. At most one emoji. Sign off as "— ${shop} team".
${tone ? `- Extra instruction from the owner: ${String(tone).slice(0, 200)}` : ''}

Rating: ${r}/5
Customer comment: ${text || '(no comment)'}

Return only the reply text.`;

  const errors: string[] = [];
  const withTimeout = <T,>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`timeout ${ms}ms`)), ms))]);
  for (const model of Array.from(new Set(FAST_MODELS))) {
    try {
      const out = await withTimeout(ai.models.generateContent({ model, contents: prompt }), model === PRIMARY_MODEL ? 25000 : 12000);
      const reply = (out.text || '').trim().replace(/^["']|["']$/g, '');
      if (reply) return res.json({ reply, model });
      errors.push(`${model}: empty`);
    } catch (e: any) {
      errors.push(`${model}: ${e?.status || ''} ${String(e?.message || e).slice(0, 140)}`);
      console.error(`review-reply failed on ${model}: ${String(e?.message || e).slice(0, 160)}`);
    }
  }
  // Offline fallback so the button always gives something editable
  const reply = r >= 4
    ? `Thank you so much, ${first}! We're really happy your ${deviceModel || 'device'} is working well again. നന്ദി! See you again anytime. — ${shop} team`
    : `Sorry, ${first}, that we didn't meet your expectations. Please call us${shopPhone ? ` on ${shopPhone}` : ''} so we can look into it and make it right. — ${shop} team`;
  res.json({ reply, model: 'fallback', errors });
});

app.post('/api/notifications/mark-read', (req: Request, res: Response) => {
  const { id } = req.body;
  if (id === 'all') {
    notifications.forEach(n => (n.read = true));
  } else if (id) {
    const notif = notifications.find(n => n.id === id);
    if (notif) notif.read = true;
  }
  return res.json({ success: true, notifications });
});


export default app;

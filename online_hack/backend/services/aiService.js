import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import {
  COMPLAINT_CATEGORIES,
  SEVERITY_LEVELS,
  SEVERITY_PRIORITY_BASE,
  VERIFICATION_STATUSES,
} from '../config/constants.js';
import { getRecommendedDepartmentName } from './departmentService.js';
import { AppError } from '../middleware/errorHandler.js';

export const getGeminiConfigStatus = () => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || '').trim();
  const isPlaceholder =
    !apiKey ||
    apiKey === 'your_api_key' ||
    apiKey === 'your_gemini_api_key_here';

  return {
    configured: !isPlaceholder && Boolean(model),
    hasApiKey: !isPlaceholder,
    model: model || null,
  };
};

const getClientAndModel = () => {
  const status = getGeminiConfigStatus();
  if (!status.hasApiKey) {
    throw new AppError(
      'Gemini AI is not configured. Set GEMINI_API_KEY and GEMINI_MODEL in backend/.env to enable AI image analysis, or submit your complaint manually.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  if (!status.model) {
    throw new AppError(
      'GEMINI_MODEL is missing in backend/.env. Set a supported multimodal model such as gemini-2.5-flash.',
      503,
      'AI_MODEL_MISSING'
    );
  }
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
  return { ai, model: status.model };
};

const extractJsonObject = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Gemini returned an empty response.');
  }
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error('Gemini response did not contain a valid JSON object.');
  }
  return JSON.parse(cleaned.slice(startIdx, endIdx + 1));
};

const clampScore = (value, fallback) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
};

const normalizeSeverity = (severity) => {
  const match = SEVERITY_LEVELS.find(
    (s) => s.toLowerCase() === String(severity || '').trim().toLowerCase()
  );
  return match || null;
};

const normalizeCategory = (category) => {
  const raw = String(category || '').trim().toLowerCase();
  const exact = COMPLAINT_CATEGORIES.find((c) => c.toLowerCase() === raw);
  if (exact) return exact;

  if (raw.includes('pothole')) return 'Pothole';
  if (raw.includes('garbage') || raw.includes('trash') || raw.includes('waste') || raw.includes('litter')) {
    return 'Garbage accumulation';
  }
  if (raw.includes('water') || raw.includes('leak') || raw.includes('pipe')) return 'Water leakage';
  if (raw.includes('street') && raw.includes('light')) return 'Broken streetlight';
  if (raw.includes('drain') || raw.includes('sewer') || raw.includes('clog')) return 'Drainage blockage';
  if (raw.includes('road')) return 'Damaged road';
  if (raw.includes('infrastructure') || raw.includes('sidewalk') || raw.includes('bench') || raw.includes('bridge')) {
    return 'Damaged public infrastructure';
  }
  return 'Other';
};

/**
 * Consistent severity-aligned priority scoring (0-100).
 * Anchors the model's score within a sensible band for its severity level.
 */
const computeConsistentPriority = (severity, rawPriority) => {
  const ranges = {
    Low: [10, 39],
    Medium: [40, 64],
    High: [65, 84],
    Critical: [85, 100],
  };
  const [min, max] = ranges[severity] || [40, 64];
  const base = SEVERITY_PRIORITY_BASE[severity] || 50;
  const num = Number(rawPriority);
  if (!Number.isFinite(num)) return base;
  return Math.max(min, Math.min(max, Math.round(num)));
};

const validateIssueAnalysis = (parsed) => {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI response structure is invalid.');
  }
  const severity = normalizeSeverity(parsed.severity);
  if (!severity) {
    throw new Error(`AI returned invalid severity value: "${parsed.severity}"`);
  }
  const category = normalizeCategory(parsed.category);
  const description = String(parsed.description || '').trim();
  const reason = String(parsed.reason || '').trim();
  if (!description || !reason) {
    throw new Error('AI response is missing required description or reason fields.');
  }

  const confidence = clampScore(parsed.confidence, 0);
  const priority = computeConsistentPriority(severity, parsed.priority);
  const recommendedDepartment = getRecommendedDepartmentName(category);

  return {
    category,
    description,
    severity,
    confidence,
    priority,
    department: recommendedDepartment,
    reason,
    isValidCivicImage: parsed.isValidCivicImage !== false,
  };
};

/**
 * Analyzes an uploaded civic issue photograph using Google Gemini Vision.
 */
export const analyzeIssueImage = async ({ filePath, mimeType }) => {
  const { ai, model } = getClientAndModel();

  if (!filePath || !fs.existsSync(filePath)) {
    throw new AppError('Uploaded image file could not be read for AI analysis.', 400);
  }

  const base64Image = fs.readFileSync(filePath).toString('base64');
  const prompt = `You are CivicEye AI, a municipal infrastructure inspection assistant.
Analyze this photograph carefully and identify any visible public civic or infrastructure issue.

Allowed categories (choose exactly one):
${COMPLAINT_CATEGORIES.map((c) => `- ${c}`).join('\n')}

Severity rubric:
- Low: Minor infrastructure problems (priority 10-39).
- Medium: Issues requiring attention but not presenting an immediate major risk (priority 40-64).
- High: Issues that may create safety problems or significantly affect public infrastructure (priority 65-84).
- Critical: Issues indicating an immediate serious public safety concern (priority 85-100).

Important rules:
- Base your response strictly on what is visible in the image. Do not fabricate invisible hazards.
- If the image clearly does NOT show a public/civic infrastructure problem (e.g., selfie, blank screen, meme, unrelated indoor object), set "isValidCivicImage": false, "category": "Other", "severity": "Low", and explain honestly in "description" and "reason".
- Return ONLY a single valid JSON object with these exact keys:
{
  "isValidCivicImage": true,
  "category": "Pothole",
  "description": "Concise factual description of what is visible in the image.",
  "severity": "High",
  "confidence": 90,
  "priority": 78,
  "department": "Road Maintenance",
  "reason": "Clear explanation of why this severity was assigned."
}`;

  try {
    const response = await ai.models.generateContent({
      model,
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
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    });

    const parsed = extractJsonObject(response.text);
    const validated = validateIssueAnalysis(parsed);

    return {
      ...validated,
      model,
      disclaimer:
        'AI analysis is an automated prediction based on the submitted image and should be reviewed by citizens and municipal staff.',
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    const msg = error?.message || 'Unknown Gemini API error';
    if (/free tier is not available|billing/i.test(msg)) {
      throw new AppError(
        'Your Gemini API key was accepted, but Google returned HTTP 403: the free tier is not available for this project. Enable billing at https://aistudio.google.com/billing or use a project/key with Gemini API quota.',
        502,
        'AI_BILLING_REQUIRED'
      );
    }
    if (/API key|API_KEY|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)) {
      throw new AppError(
        'Gemini API authentication failed. Please verify GEMINI_API_KEY in backend/.env.',
        502,
        'AI_AUTH_FAILED'
      );
    }
    if (/model.*not found|NOT_FOUND/i.test(msg)) {
      throw new AppError(
        `Configured GEMINI_MODEL ("${model}") was not found or is unsupported. Update GEMINI_MODEL in backend/.env.`,
        502,
        'AI_MODEL_INVALID'
      );
    }
    throw new AppError(
      `AI image analysis failed: ${msg}`,
      502,
      'AI_ANALYSIS_FAILED'
    );
  }
};

/**
 * Compares before-repair and after-repair photographs with Gemini Vision.
 */
export const verifyRepairImages = async ({ beforeImage, afterImage, category, description, address }) => {
  const { ai, model } = getClientAndModel();

  const prompt = `You are CivicEye AI, assisting a municipal administrator in reviewing a repair claim.
You are given TWO images:
- Image 1 (BEFORE): Original reported civic issue.
- Image 2 (AFTER): Photograph submitted as evidence of repair.

Reported issue context:
- Category: ${category || 'Unknown'}
- Citizen description: ${description || 'Not provided'}
- Location note: ${address || 'Not provided'}

Evaluate honestly whether visible improvement occurred. NEVER claim certainty beyond what the pixels show.
If the images appear to be different locations, blurry, unrelated, or inconclusive, return verification_status "Inconclusive" and recommend manual field verification.

Allowed verification_status values (choose exactly one):
${VERIFICATION_STATUSES.map((v) => `- ${v}`).join('\n')}

Return ONLY a single valid JSON object with these exact keys:
{
  "original_issue": "Short description of the issue visible in the BEFORE image",
  "visible_improvement": "Objective comparison of what changed between BEFORE and AFTER",
  "verification_status": "Likely Resolved",
  "confidence": 85,
  "recommendation": "Awaiting human approval"
}`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { text: 'Image 1 (BEFORE - Original Issue):' },
            { inlineData: { mimeType: beforeImage.mimeType, data: beforeImage.base64 } },
            { text: 'Image 2 (AFTER - Repair Evidence):' },
            { inlineData: { mimeType: afterImage.mimeType, data: afterImage.base64 } },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    });

    const parsed = extractJsonObject(response.text);
    const statusMatch = VERIFICATION_STATUSES.find(
      (s) => s.toLowerCase() === String(parsed.verification_status || '').trim().toLowerCase()
    );

    if (!parsed.original_issue || !parsed.visible_improvement || !statusMatch) {
      throw new Error('Gemini repair verification response did not match the expected schema.');
    }

    return {
      original_issue: String(parsed.original_issue).trim(),
      visible_improvement: String(parsed.visible_improvement).trim(),
      verification_status: statusMatch,
      confidence: clampScore(parsed.confidence, 0),
      recommendation: String(
        parsed.recommendation || 'Awaiting human approval'
      ).trim(),
      model,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      `AI repair verification failed: ${error?.message || 'Unknown error'}`,
      502,
      'AI_VERIFICATION_FAILED'
    );
  }
};

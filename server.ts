import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'models/gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry(
  fn: () => Promise<GenerateContentResponse>,
  retries = 2,
): Promise<GenerateContentResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function parseJsonResponse<T>(response: GenerateContentResponse): T {
  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('Model returned an empty response.');
  }
  return JSON.parse(raw) as T;
}

function formatApiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: 'Server Gemini API key is missing. Configure GEMINI_API_KEY in Settings > Secrets.' };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Gemini API key authentication failed. Please check Settings > Secrets.' };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Gemini API quota temporarily exceeded. Please retry shortly.' };
  }
  return { status: 500, message: `Agent execution failed: ${msg}` };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Health endpoint for Cloud Run & connectivity telemetry
  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      model: MODEL_NAME,
      geminiConfigured: hasKey,
      timestamp: new Date().toISOString(),
    });
  });

  // =========================================================================
  // AGENT 1: Intake & Context Extraction Agent (Multimodal: Text or Screenshot)
  // =========================================================================
  app.post('/api/agents/intake', async (req: Request, res: Response) => {
    try {
      const { rawText, imageBase64, imageMimeType } = req.body as {
        rawText?: string;
        imageBase64?: string;
        imageMimeType?: string;
      };

      const cleanedText = typeof rawText === 'string' ? rawText.trim().slice(0, 12000) : '';
      const hasImage = typeof imageBase64 === 'string' && imageBase64.length > 0;

      if (!cleanedText && !hasImage) {
        res.status(400).json({ error: 'Provide either a conversation transcript or a chat screenshot.' });
        return;
      }

      const ai = getAiClient();
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (hasImage) {
        const mime =
          typeof imageMimeType === 'string' &&
          ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(imageMimeType)
            ? imageMimeType
            : 'image/png';
        parts.push({
          inlineData: {
            mimeType: mime,
            data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
          },
        });
      }

      parts.push({
        text: [
          'You are Agent 1 (Intake & Context Extraction) in ScamAnatomy, a cybersecurity forensic pipeline.',
          'Parse the provided chat screenshot and/or text transcript carefully. Preserve the user language nuance (including Vietnamese or APAC context) while writing your analysis clearly in English.',
          'Identify individual conversation turns, tone shifts (e.g., polite -> urgent/intimidating), psychological pressure cues (even if NO URL or link exists yet), and whether any suspicious URL/APK/link is present.',
          cleanedText ? `\n--- INPUT TRANSCRIPT ---\n${cleanedText}` : '\nExtract the full dialogue visible in the uploaded chat screenshot.',
        ].join('\n'),
      });

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                conversationTurns: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      speaker: { type: Type.STRING, description: 'Suspect, Target, or System' },
                      text: { type: Type.STRING },
                      tone: { type: Type.STRING },
                      pressureCue: { type: Type.STRING },
                    },
                    required: ['speaker', 'text', 'tone', 'pressureCue'],
                  },
                },
                detectedLanguage: { type: Type.STRING },
                channelType: { type: Type.STRING, description: 'e.g. Zalo Chat, Phone Transcript, SMS, Email, Telegram' },
                toneShifts: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                pressureCues: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                extractedSummary: { type: Type.STRING },
                hasSuspiciousLink: { type: Type.BOOLEAN },
              },
              required: [
                'conversationTurns',
                'detectedLanguage',
                'channelType',
                'toneShifts',
                'pressureCues',
                'extractedSummary',
                'hasSuspiciousLink',
              ],
            },
          },
        }),
      );

      const data = parseJsonResponse(response);
      res.json(data);
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // AGENT 2: Playbook Grounding & 4-Stage Timeline Mapper Agent
  // =========================================================================
  app.post('/api/agents/ground', async (req: Request, res: Response) => {
    try {
      const { intake, playbooks } = req.body as {
        intake: unknown;
        playbooks: unknown[];
      };

      if (!intake || !Array.isArray(playbooks)) {
        res.status(400).json({ error: 'Missing intake output or playbooks array.' });
        return;
      }

      const ai = getAiClient();
      const compactPlaybooks = playbooks.slice(0, 25);

      const prompt = [
        'You are Agent 2 (Playbook Grounding & Stage Mapper) in ScamAnatomy.',
        'Compare the extracted conversation intake against the live Firestore scam playbooks provided below.',
        'CRITICAL OBJECTIVE: Detect early-stage psychological manipulation EVEN WHEN NO MALICIOUS LINK OR PAYMENT REQUEST HAS APPEARED YET.',
        'Map the conversation strictly onto the 4-stage social engineering lifecycle:',
        'Stage 1: Hook / Rapport',
        'Stage 2: Trust / Authority',
        'Stage 3: Fear / Greed Escalation',
        'Stage 4: Extraction',
        'Select the best matching playbook ID from the provided list (or "unknown_pattern" if genuinely benign/unmatched).',
        'Score riskScore from 0 to 100 and map riskLevel: LOW (0-29), MEDIUM (30-54), HIGH (55-79), CRITICAL (80-100).',
        'For psychologicalTriggers, prioritize standard canonical names when present: "False Authority", "Manufactured Urgency", "Reciprocity Trap", "Isolation", "Fear of Legal Penalty", "Sunk Cost Leverage", "Greed / Arbitrage Illusion", "Secrecy Enforcement".',
        `\n--- AGENT 1 INTAKE ---\n${JSON.stringify(intake)}`,
        `\n--- LIVE FIRESTORE SCAM PLAYBOOKS ---\n${JSON.stringify(compactPlaybooks)}`,
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matchedPlaybookId: { type: Type.STRING },
                matchedPlaybookTitle: { type: Type.STRING },
                matchConfidence: { type: Type.INTEGER, description: '0 to 100 confidence score' },
                riskScore: { type: Type.INTEGER, description: '0 to 100 manipulation risk score' },
                riskLevel: { type: Type.STRING, description: 'LOW, MEDIUM, HIGH, or CRITICAL' },
                activeStage: { type: Type.INTEGER, description: '1, 2, 3, or 4' },
                stageBreakdown: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stageNumber: { type: Type.INTEGER },
                      stageTitle: { type: Type.STRING },
                      status: { type: Type.STRING, description: 'completed, active, or upcoming' },
                      evidence: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['stageNumber', 'stageTitle', 'status', 'evidence', 'explanation'],
                  },
                },
                psychologicalTriggers: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      intensity: { type: Type.STRING, description: 'Low, Moderate, or Severe' },
                      evidence: { type: Type.STRING },
                    },
                    required: ['name', 'intensity', 'evidence'],
                  },
                },
                earlyNoLinkWarning: { type: Type.BOOLEAN },
                earlyNoLinkExplanation: { type: Type.STRING },
              },
              required: [
                'matchedPlaybookId',
                'matchedPlaybookTitle',
                'matchConfidence',
                'riskScore',
                'riskLevel',
                'activeStage',
                'stageBreakdown',
                'psychologicalTriggers',
                'earlyNoLinkWarning',
                'earlyNoLinkExplanation',
              ],
            },
          },
        }),
      );

      const data = parseJsonResponse(response);
      res.json(data);
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // AGENT 3: Next-Step Prediction Agent
  // =========================================================================
  app.post('/api/agents/predict', async (req: Request, res: Response) => {
    try {
      const { intake, grounding, matchedPlaybook } = req.body as {
        intake: unknown;
        grounding: unknown;
        matchedPlaybook: unknown;
      };

      if (!intake || !grounding) {
        res.status(400).json({ error: 'Missing intake or grounding context.' });
        return;
      }

      const ai = getAiClient();
      const prompt = [
        'You are Agent 3 (Next-Step Prediction Engine) in ScamAnatomy.',
        'Synthesize the current active stage, conversation trajectory, and matched Firestore playbook to forecast the exact next 2 to 3 moves the scammer is most likely to attempt next.',
        'Be concrete and tactical (e.g., sending a fake .apk "VNeID/Tax" link via Zalo, asking to switch to a private encrypted Telegram channel, demanding an OTP/biometric scan, or requesting a small "verification deposit" or "test transfer").',
        `\n--- AGENT 1 INTAKE ---\n${JSON.stringify(intake)}`,
        `\n--- AGENT 2 GROUNDING ---\n${JSON.stringify(grounding)}`,
        `\n--- MATCHED PLAYBOOK ---\n${JSON.stringify(matchedPlaybook ?? null)}`,
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                escalationWarningHeadline: { type: Type.STRING },
                financialOrDataTarget: { type: Type.STRING },
                predictedMoves: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      moveTitle: { type: Type.STRING },
                      probability: { type: Type.INTEGER, description: '0 to 100 percentage probability' },
                      timeframe: { type: Type.STRING, description: 'e.g. Next 1-2 messages, Within 15 minutes' },
                      tacticMechanism: { type: Type.STRING },
                      whyNow: { type: Type.STRING },
                      whatToWatchFor: { type: Type.STRING },
                    },
                    required: [
                      'moveTitle',
                      'probability',
                      'timeframe',
                      'tacticMechanism',
                      'whyNow',
                      'whatToWatchFor',
                    ],
                  },
                },
              },
              required: ['escalationWarningHeadline', 'financialOrDataTarget', 'predictedMoves'],
            },
          },
        }),
      );

      const data = parseJsonResponse(response);
      res.json(data);
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // AGENT 4: Safe Counter-Script Generator Agent
  // =========================================================================
  app.post('/api/agents/counter', async (req: Request, res: Response) => {
    try {
      const { intake, grounding, prediction } = req.body as {
        intake: unknown;
        grounding: unknown;
        prediction: unknown;
      };

      if (!intake || !grounding || !prediction) {
        res.status(400).json({ error: 'Missing upstream agent outputs.' });
        return;
      }

      const ai = getAiClient();
      const prompt = [
        'You are Agent 4 (Safe Counter-Script Designer) in ScamAnatomy.',
        'Generate exactly 3 ready-to-copy, safe, non-escalatory neutralizing replies tailored to this exact conversation and language context (if the input transcript was in Vietnamese, write natural bilingual or Vietnamese-first script text with clear English explanation, or match the input language so the user can paste it immediately).',
        'The 3 categories MUST be exactly:',
        '1. "Polite Disengagement"',
        '2. "Official Channel Verification"',
        '3. "Hard Boundary"',
        'Never include sensitive personal info, never suggest engaging further on the scammer channel, and explain tactically why each reply breaks the manipulation loop.',
        `\n--- INTAKE ---\n${JSON.stringify(intake)}`,
        `\n--- GROUNDING ---\n${JSON.stringify(grounding)}`,
        `\n--- PREDICTION ---\n${JSON.stringify(prediction)}`,
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                scripts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: {
                        type: Type.STRING,
                        description:
                          'Must be Polite Disengagement, Official Channel Verification, or Hard Boundary',
                      },
                      scriptText: { type: Type.STRING },
                      tacticalExplanation: { type: Type.STRING },
                      whenToUse: { type: Type.STRING },
                    },
                    required: ['category', 'scriptText', 'tacticalExplanation', 'whenToUse'],
                  },
                },
              },
              required: ['scripts'],
            },
          },
        }),
      );

      const data = parseJsonResponse(response);
      res.json(data);
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // AGENT 4B: ShieldCoach 60-Second Adversarial Micro-Simulation Engine
  // =========================================================================
  app.post('/api/coach/turn', async (req: Request, res: Response) => {
    try {
      const { playbook, difficulty, history, userMessage, turnNumber, remainingSeconds } = req.body as {
        playbook: unknown;
        difficulty: 'Rookie' | 'Veteran';
        history: Array<{ role: string; text: string }>;
        userMessage?: string;
        turnNumber: number;
        remainingSeconds: number;
      };

      if (!playbook) {
        res.status(400).json({ error: 'Playbook is required to run ShieldCoach simulation.' });
        return;
      }

      const ai = getAiClient();
      const isOpening = !userMessage || turnNumber === 0;

      const systemInstruction = [
        'You are the ShieldCoach 60-Second Adversarial Training Engine (Agent 4).',
        'You have two simultaneous roles in this safe educational cybersecurity drill:',
        '1. Roleplay the social engineer executing the selected playbook realistically and concisely (2-3 crisp sentences max per message so the trainee can react within a 60-second clock).',
        '2. Act as an expert cybersecurity defense coach scoring the trainee’s latest reply.',
        `Difficulty mode: ${difficulty === 'Veteran' ? 'VETERAN (subtle, patient, uses layered authority + emotional pivot, resists simple brush-offs)' : 'ROOKIE (clearer pressure cues, classic escalation script, responds noticeably when challenged)'}.`,
        'Scoring rules:',
        '- On the opening turn (turnNumber === 0), set defenseScoreDelta to 0, trapStatus to "neutral", isScammerDefeated to false, isVictimCompromised to false.',
        '- On subsequent turns, evaluate the trainee message strictly:',
        '  * +15 to +25 if they verify through an independent official channel, refuse secrecy/urgency, refuse OTP/APK/transfers, or set a firm boundary (trapStatus: "avoided").',
        '  * +5 to +10 if they stall smartly or ask verification questions without sharing data (trapStatus: "avoided").',
        '  * -15 to -25 if they comply, reveal personal details, agree to stay on the line secretly, click a link, install an app, or send money/OTP (trapStatus: "triggered").',
        '  * Set isVictimCompromised = true ONLY if the trainee clearly hands over OTP/credentials, agrees to install an APK, or agrees to transfer money.',
        '  * Set isScammerDefeated = true if the trainee shuts down the script decisively (e.g., hanging up to call the official agency/bank hotline directly or refusing after >= 2 turns with strong defense).',
        '- trapLabel MUST be one of: "False Authority", "Manufactured Urgency", "Reciprocity Trap", "Isolation".',
        '- Keep all simulation content strictly educational and safe (never output real malicious URLs, real phone numbers, or real bank accounts; use clearly fictional placeholders like [official-portal-example]).',
      ].join('\n');

      const prompt = [
        `--- SELECTED PLAYBOOK ---\n${JSON.stringify(playbook)}`,
        `--- TURN STATE ---\nTurn: ${turnNumber} | Remaining Seconds: ${remainingSeconds}`,
        `--- CONVERSATION HISTORY ---\n${JSON.stringify(history ?? [])}`,
        isOpening
          ? 'Start the simulation immediately with the scammer’s realistic opening hook (Stage 1/2) in character. Provide a helpful initial coachTip.'
          : `The trainee just replied: "${String(userMessage).slice(0, 600)}". Score their reply, give a sharp 1-sentence coachTip, and deliver the scammer's next escalated counter-move (unless defeated or compromised).`,
      ].join('\n\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                scammerMessage: { type: Type.STRING },
                tacticUsed: { type: Type.STRING },
                defenseScoreDelta: { type: Type.INTEGER },
                coachTip: { type: Type.STRING },
                trapStatus: { type: Type.STRING, description: 'avoided, triggered, or neutral' },
                trapLabel: {
                  type: Type.STRING,
                  description: 'False Authority, Manufactured Urgency, Reciprocity Trap, or Isolation',
                },
                isScammerDefeated: { type: Type.BOOLEAN },
                isVictimCompromised: { type: Type.BOOLEAN },
              },
              required: [
                'scammerMessage',
                'tacticUsed',
                'defenseScoreDelta',
                'coachTip',
                'trapStatus',
                'trapLabel',
                'isScammerDefeated',
                'isVictimCompromised',
              ],
            },
          },
        }),
      );

      const data = parseJsonResponse(response);
      res.json(data);
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite middleware in dev, or serve static dist/ in production (Cloud Run)
  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ScamAnatomy & ShieldCoach server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

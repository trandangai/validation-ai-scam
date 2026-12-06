import { getPlaybooks } from '../services/firebaseService';
import {
  Agent1IntakeResult,
  Agent2GroundingResult,
  Agent3PredictionResult,
  Agent4CounterResult,
  AgentTraceStep,
  CoachTurnResponse,
  FullAnalysisReport,
  ScamPlaybook,
  SimulationDifficulty,
  SimulationMessage,
} from '../types/scam';

export interface OrchestratorInput {
  rawText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  playbooksOverride?: ScamPlaybook[];
  onTraceUpdate: (steps: AgentTraceStep[]) => void;
}

export function createInitialTrace(): AgentTraceStep[] {
  return [
    {
      id: 'agent1',
      label: 'Agent 1 · Intake & Context Extraction',
      detail: 'Parse dialogue turns, tone shifts & hidden pressure cues',
      status: 'idle',
    },
    {
      id: 'agent2',
      label: 'Agent 2 · Firestore Playbook Grounding',
      detail: 'Query live scam_playbooks & map 4-stage lifecycle',
      status: 'idle',
    },
    {
      id: 'agent3',
      label: 'Agent 3 · Next-Step Trajectory Predictor',
      detail: 'Forecast the next 1–3 scammer escalation moves',
      status: 'idle',
    },
    {
      id: 'agent4',
      label: 'Agent 4 · Safe Counter-Script Designer',
      detail: 'Synthesize 3 neutralizing responses tailored to context',
      status: 'idle',
    },
  ];
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      typeof (payload as { error?: string }).error === 'string'
        ? (payload as { error: string }).error
        : `Server returned HTTP ${response.status}`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function runScamAnalysisPipeline(input: OrchestratorInput): Promise<FullAnalysisReport> {
  const trace = createInitialTrace();

  const updateStep = (
    id: AgentTraceStep['id'],
    patch: Partial<AgentTraceStep>,
  ) => {
    const idx = trace.findIndex((s) => s.id === id);
    if (idx >= 0) {
      trace[idx] = { ...trace[idx], ...patch };
      input.onTraceUpdate([...trace]);
    }
  };

  // --- AGENT 1: Intake & Context Extraction ---
  const t1 = performance.now();
  updateStep('agent1', {
    status: 'running',
    detail: input.imageBase64
      ? 'Analyzing chat screenshot via Gemini 3.5 Flash Lite multimodal vision...'
      : 'Extracting conversation turns, tone shifts, and early pressure cues...',
  });

  let intake: Agent1IntakeResult;
  try {
    intake = await postJson<Agent1IntakeResult>('/api/agents/intake', {
      rawText: input.rawText,
      imageBase64: input.imageBase64,
      imageMimeType: input.imageMimeType,
    });
    updateStep('agent1', {
      status: 'completed',
      durationMs: Math.round(performance.now() - t1),
      detail: `Extracted ${intake.conversationTurns.length} turn(s) · ${intake.channelType} · ${intake.pressureCues.length} pressure cues`,
    });
  } catch (err) {
    updateStep('agent1', {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Intake extraction failed',
    });
    throw err;
  }

  // --- AGENT 2: Live Firestore Playbook Grounding & 4-Stage Mapper ---
  const t2 = performance.now();
  updateStep('agent2', {
    status: 'running',
    detail: 'Querying live Firestore scam_playbooks and mapping 4-stage progression...',
  });

  let playbooks: ScamPlaybook[] = [];
  let grounding: Agent2GroundingResult;
  try {
    if (input.playbooksOverride && input.playbooksOverride.length > 0) {
      playbooks = input.playbooksOverride;
    } else {
      const fetched = await getPlaybooks();
      playbooks = fetched.playbooks;
    }

    const compactPlaybooks = playbooks.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      region: p.region,
      severity: p.severity,
      summary: p.summary,
      psychologicalTriggers: p.psychologicalTriggers,
      stages: p.stages,
      redFlags: p.redFlags,
    }));

    grounding = await postJson<Agent2GroundingResult>('/api/agents/ground', {
      intake,
      playbooks: compactPlaybooks,
    });

    updateStep('agent2', {
      status: 'completed',
      durationMs: Math.round(performance.now() - t2),
      detail: `Matched "${grounding.matchedPlaybookTitle}" (${grounding.matchConfidence}%) · Stage ${grounding.activeStage}/4`,
    });
  } catch (err) {
    updateStep('agent2', {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Playbook grounding failed',
    });
    throw err;
  }

  // --- AGENT 3: Next-Step Prediction ---
  const t3 = performance.now();
  updateStep('agent3', {
    status: 'running',
    detail: 'Synthesizing matched playbook trajectory to predict next 1–3 moves...',
  });

  const matchedPlaybook = playbooks.find((p) => p.id === grounding.matchedPlaybookId) || null;
  let prediction: Agent3PredictionResult;
  try {
    prediction = await postJson<Agent3PredictionResult>('/api/agents/predict', {
      intake,
      grounding,
      matchedPlaybook,
    });
    updateStep('agent3', {
      status: 'completed',
      durationMs: Math.round(performance.now() - t3),
      detail: `Forecasted ${prediction.predictedMoves.length} probable escalation moves`,
    });
  } catch (err) {
    updateStep('agent3', {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Next-step prediction failed',
    });
    throw err;
  }

  // --- AGENT 4: Safe Counter-Script Generation ---
  const t4 = performance.now();
  updateStep('agent4', {
    status: 'running',
    detail: 'Generating Polite Disengagement, Official Verification & Hard Boundary scripts...',
  });

  let counter: Agent4CounterResult;
  try {
    counter = await postJson<Agent4CounterResult>('/api/agents/counter', {
      intake,
      grounding,
      prediction,
    });
    updateStep('agent4', {
      status: 'completed',
      durationMs: Math.round(performance.now() - t4),
      detail: `Prepared ${counter.scripts.length} ready-to-copy neutralizing counter-scripts`,
    });
  } catch (err) {
    updateStep('agent4', {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Counter-script generation failed',
    });
    throw err;
  }

  const inputPreview = input.rawText?.trim()
    ? input.rawText.trim().slice(0, 280)
    : `Screenshot analysis (${intake.channelType}): ${intake.extractedSummary.slice(0, 220)}`;

  return {
    intake,
    grounding,
    prediction,
    counter,
    analyzedAt: new Date().toISOString(),
    inputType: input.imageBase64 ? 'screenshot' : 'text',
    inputPreview,
    sourcePlaybookCount: playbooks.length,
  };
}

export async function runShieldCoachTurn(params: {
  playbook: ScamPlaybook;
  difficulty: SimulationDifficulty;
  history: SimulationMessage[];
  userMessage?: string;
  turnNumber: number;
  remainingSeconds: number;
}): Promise<CoachTurnResponse> {
  return postJson<CoachTurnResponse>('/api/coach/turn', {
    playbook: {
      id: params.playbook.id,
      title: params.playbook.title,
      category: params.playbook.category,
      region: params.playbook.region,
      summary: params.playbook.summary,
      psychologicalTriggers: params.playbook.psychologicalTriggers,
      stages: params.playbook.stages,
      predictedNextMoves: params.playbook.predictedNextMoves,
    },
    difficulty: params.difficulty,
    history: params.history.map((m) => ({ role: m.role, text: m.text })),
    userMessage: params.userMessage,
    turnNumber: params.turnNumber,
    remainingSeconds: params.remainingSeconds,
  });
}

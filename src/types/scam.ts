export type PlaybookCategory =
  | 'Government Impersonation'
  | 'Financial & Banking'
  | 'Task & Employment'
  | 'Crypto & Romance'
  | 'Enterprise BEC'
  | 'Deepfake & Family'
  | 'Utility & Billing'
  | 'Malicious App & APK';

export type SeverityLevel = 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type SimulationDifficulty = 'Rookie' | 'Veteran';

export interface PlaybookStage {
  stageNumber: 1 | 2 | 3 | 4;
  name: string;
  tactic: string;
  examplePhrase: string;
}

export interface ScamPlaybook {
  id: string;
  ownerId: string;
  title: string;
  category: PlaybookCategory;
  region: string;
  severity: SeverityLevel;
  summary: string;
  psychologicalTriggers: string[];
  stages: PlaybookStage[];
  redFlags: string[];
  predictedNextMoves: string[];
  safeCounterScripts: string[];
  visibility: 'public' | 'private';
  isSeed: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface NewPlaybookInput {
  title: string;
  category: PlaybookCategory;
  region: string;
  severity: SeverityLevel;
  summary: string;
  psychologicalTriggers: string[];
  stages: PlaybookStage[];
  redFlags: string[];
  predictedNextMoves: string[];
  safeCounterScripts: string[];
  visibility?: 'public' | 'private';
}

export interface ScanHistoryRecord {
  id: string;
  ownerId: string;
  inputPreview: string;
  inputType: 'text' | 'screenshot';
  riskScore: number;
  riskLevel: RiskLevel;
  matchedPlaybookId: string;
  matchedPlaybookTitle: string;
  activeStage: 1 | 2 | 3 | 4;
  psychologicalTriggers: string[];
  summary: string;
  createdAt: string;
}

export interface VulnerabilityMetrics {
  authorityResistance: number;
  urgencyResistance: number;
  reciprocityResistance: number;
  isolationResistance: number;
}

export interface ImmunityProfile {
  ownerId: string;
  displayName: string;
  immunityScore: number;
  drillsCompleted: number;
  scansCompleted: number;
  trapsAvoided: number;
  trapsTriggered: number;
  vulnerabilityMetrics: VulnerabilityMetrics;
  recentDrillIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ConversationTurn {
  speaker: 'Suspect' | 'Target' | 'System';
  text: string;
  tone: string;
  pressureCue: string;
}

export interface Agent1IntakeResult {
  conversationTurns: ConversationTurn[];
  detectedLanguage: string;
  channelType: string;
  toneShifts: string[];
  pressureCues: string[];
  extractedSummary: string;
  hasSuspiciousLink: boolean;
}

export interface StageEvaluation {
  stageNumber: 1 | 2 | 3 | 4;
  stageTitle: string;
  status: 'completed' | 'active' | 'upcoming';
  evidence: string;
  explanation: string;
}

export interface TriggerDetection {
  name: string;
  intensity: 'Low' | 'Moderate' | 'Severe';
  evidence: string;
}

export interface Agent2GroundingResult {
  matchedPlaybookId: string;
  matchedPlaybookTitle: string;
  matchConfidence: number;
  riskScore: number;
  riskLevel: RiskLevel;
  activeStage: 1 | 2 | 3 | 4;
  stageBreakdown: StageEvaluation[];
  psychologicalTriggers: TriggerDetection[];
  earlyNoLinkWarning: boolean;
  earlyNoLinkExplanation: string;
}

export interface PredictedMove {
  moveTitle: string;
  probability: number;
  timeframe: string;
  tacticMechanism: string;
  whyNow: string;
  whatToWatchFor: string;
}

export interface Agent3PredictionResult {
  escalationWarningHeadline: string;
  financialOrDataTarget: string;
  predictedMoves: PredictedMove[];
}

export interface CounterScript {
  category: 'Polite Disengagement' | 'Official Channel Verification' | 'Hard Boundary';
  scriptText: string;
  tacticalExplanation: string;
  whenToUse: string;
}

export interface Agent4CounterResult {
  scripts: CounterScript[];
}

export interface FullAnalysisReport {
  intake: Agent1IntakeResult;
  grounding: Agent2GroundingResult;
  prediction: Agent3PredictionResult;
  counter: Agent4CounterResult;
  analyzedAt: string;
  inputType: 'text' | 'screenshot';
  inputPreview: string;
  sourcePlaybookCount: number;
}

export type TraceStepStatus = 'idle' | 'running' | 'completed' | 'error';

export interface AgentTraceStep {
  id: 'agent1' | 'agent2' | 'agent3' | 'agent4';
  label: string;
  detail: string;
  status: TraceStepStatus;
  durationMs?: number;
}

export interface SimulationMessage {
  id: string;
  role: 'scammer' | 'user';
  text: string;
  tacticUsed?: string;
  defenseScoreDelta?: number;
  coachTip?: string;
  trapStatus?: 'avoided' | 'triggered' | 'neutral';
  trapLabel?: string;
  timestamp: string;
}

export interface CoachTurnResponse {
  scammerMessage: string;
  tacticUsed: string;
  defenseScoreDelta: number;
  coachTip: string;
  trapStatus: 'avoided' | 'triggered' | 'neutral';
  trapLabel: string;
  isScammerDefeated: boolean;
  isVictimCompromised: boolean;
}

export interface DrillDebrief {
  playbookId: string;
  playbookTitle: string;
  difficulty: SimulationDifficulty;
  finalDefenseScore: number;
  immunityPointsEarned: number;
  turnsSurvived: number;
  outcome: 'defended' | 'compromised' | 'time_up';
  trapsAvoided: string[];
  trapsTriggered: string[];
  metricAdjustments: Partial<VulnerabilityMetrics>;
}

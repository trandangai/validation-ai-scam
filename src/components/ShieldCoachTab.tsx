import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Send,
  Timer,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Award,
  X,
} from 'lucide-react';
import { runShieldCoachTurn } from '../agents/scamOrchestrator';
import {
  DrillDebrief,
  ImmunityProfile,
  ScamPlaybook,
  SimulationDifficulty,
  SimulationMessage,
  VulnerabilityMetrics,
} from '../types/scam';

interface ShieldCoachTabProps {
  playbooks: ScamPlaybook[];
  preselectedPlaybookId: string | null;
  immunityProfile: ImmunityProfile;
  onSaveDrillDebrief: (debrief: DrillDebrief) => Promise<void>;
}

const MAX_TURNS = 6;
const DRILL_DURATION_SECONDS = 60;

export const ShieldCoachTab: React.FC<ShieldCoachTabProps> = ({
  playbooks,
  preselectedPlaybookId,
  immunityProfile,
  onSaveDrillDebrief,
}) => {
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string>(
    preselectedPlaybookId || playbooks[0]?.id || '',
  );
  const [difficulty, setDifficulty] = useState<SimulationDifficulty>('Rookie');

  // Active Arena State
  const [isActive, setIsActive] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(DRILL_DURATION_SECONDS);
  const [defenseScore, setDefenseScore] = useState<number>(50);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [turnNumber, setTurnNumber] = useState<number>(0);
  const [messages, setMessages] = useState<SimulationMessage[]>([]);
  const [userInput, setUserInput] = useState<string>('');
  const [isWaitingForAi, setIsWaitingForAi] = useState<boolean>(false);
  const [latestCoachTip, setLatestCoachTip] = useState<string>(
    'Verify independently on an official channel. Never share OTPs, install APKs, or accept secrecy demands.',
  );
  const [latestTactic, setLatestTactic] = useState<string>('Waiting for opening hook');
  const [trapsAvoided, setTrapsAvoided] = useState<string[]>([]);
  const [trapsTriggered, setTrapsTriggered] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Debrief Modal State
  const [debrief, setDebrief] = useState<DrillDebrief | null>(null);
  const [isSavingDebrief, setIsSavingDebrief] = useState<boolean>(false);
  const [debriefSaved, setDebriefSaved] = useState<boolean>(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const hasEndedRef = useRef<boolean>(false);

  useEffect(() => {
    if (preselectedPlaybookId && playbooks.some((p) => p.id === preselectedPlaybookId)) {
      setSelectedPlaybookId(preselectedPlaybookId);
    } else if (!selectedPlaybookId && playbooks.length > 0) {
      setSelectedPlaybookId(playbooks[0].id);
    }
  }, [preselectedPlaybookId, playbooks, selectedPlaybookId]);

  const selectedPlaybook =
    playbooks.find((p) => p.id === selectedPlaybookId) || playbooks[0] || null;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isWaitingForAi]);

  const computeMetricAdjustments = (
    avoided: string[],
    triggered: string[],
  ): Partial<VulnerabilityMetrics> => {
    const adj: VulnerabilityMetrics = {
      authorityResistance: 0,
      urgencyResistance: 0,
      reciprocityResistance: 0,
      isolationResistance: 0,
    };

    const applyLabel = (label: string, delta: number) => {
      const lower = label.toLowerCase();
      if (lower.includes('authority')) adj.authorityResistance += delta;
      else if (lower.includes('urgency')) adj.urgencyResistance += delta;
      else if (lower.includes('reciprocity')) adj.reciprocityResistance += delta;
      else if (lower.includes('isolation')) adj.isolationResistance += delta;
      else adj.authorityResistance += delta;
    };

    avoided.forEach((l) => applyLabel(l, 4));
    triggered.forEach((l) => applyLabel(l, -5));
    return adj;
  };

  const finalizeDrill = async (
    outcome: 'defended' | 'compromised' | 'time_up',
    finalScore: number,
    finalAvoided: string[],
    finalTriggered: string[],
    finalTurns: number,
  ) => {
    if (hasEndedRef.current || !selectedPlaybook) return;
    hasEndedRef.current = true;
    setIsActive(false);

    const difficultyMultiplier = difficulty === 'Veteran' ? 1.35 : 1.0;
    const basePoints =
      outcome === 'defended'
        ? Math.round((30 + finalScore * 0.4) * difficultyMultiplier)
        : outcome === 'time_up'
          ? Math.round(Math.max(10, finalScore * 0.25) * difficultyMultiplier)
          : 5;

    const result: DrillDebrief = {
      playbookId: selectedPlaybook.id,
      playbookTitle: selectedPlaybook.title,
      difficulty,
      finalDefenseScore: Math.max(0, Math.min(100, Math.round(finalScore))),
      immunityPointsEarned: basePoints,
      turnsSurvived: finalTurns,
      outcome,
      trapsAvoided: finalAvoided,
      trapsTriggered: finalTriggered,
      metricAdjustments: computeMetricAdjustments(finalAvoided, finalTriggered),
    };

    setDebrief(result);
    setIsSavingDebrief(true);
    setDebriefSaved(false);
    try {
      await onSaveDrillDebrief(result);
      setDebriefSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save drill score.');
    } finally {
      setIsSavingDebrief(false);
    }
  };

  // 60-Second Countdown Timer
  useEffect(() => {
    if (!isActive) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          void finalizeDrill(
            defenseScore >= 65 ? 'defended' : 'time_up',
            defenseScore,
            trapsAvoided,
            trapsTriggered,
            turnNumber,
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isActive, defenseScore, trapsAvoided, trapsTriggered, turnNumber]);

  const handleStartSimulation = async () => {
    if (!selectedPlaybook) return;
    hasEndedRef.current = false;
    setErrorMsg(null);
    setDebrief(null);
    setDebriefSaved(false);
    setMessages([]);
    setSecondsLeft(DRILL_DURATION_SECONDS);
    setDefenseScore(50);
    setLastDelta(null);
    setTurnNumber(0);
    setTrapsAvoided([]);
    setTrapsTriggered([]);
    setUserInput('');
    setIsActive(true);
    setIsWaitingForAi(true);

    try {
      const opening = await runShieldCoachTurn({
        playbook: selectedPlaybook,
        difficulty,
        history: [],
        turnNumber: 0,
        remainingSeconds: DRILL_DURATION_SECONDS,
      });

      const openingMsg: SimulationMessage = {
        id: `msg_0`,
        role: 'scammer',
        text: opening.scammerMessage,
        tacticUsed: opening.tacticUsed,
        defenseScoreDelta: 0,
        coachTip: opening.coachTip,
        trapStatus: 'neutral',
        trapLabel: opening.trapLabel,
        timestamp: new Date().toISOString(),
      };
      setMessages([openingMsg]);
      setLatestTactic(opening.tacticUsed);
      setLatestCoachTip(opening.coachTip);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to launch simulation.');
      setIsActive(false);
    } finally {
      setIsWaitingForAi(false);
    }
  };

  const handleSendReply = async (replyText?: string) => {
    const trimmed = (replyText ?? userInput).trim();
    if (!trimmed || !isActive || isWaitingForAi || !selectedPlaybook) return;

    const nextTurn = turnNumber + 1;
    const userMsg: SimulationMessage = {
      id: `user_${nextTurn}_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setUserInput('');
    setTurnNumber(nextTurn);
    setIsWaitingForAi(true);
    setErrorMsg(null);

    try {
      const response = await runShieldCoachTurn({
        playbook: selectedPlaybook,
        difficulty,
        history: nextHistory,
        userMessage: trimmed,
        turnNumber: nextTurn,
        remainingSeconds: secondsLeft,
      });

      const clampedDelta = Math.max(-25, Math.min(25, Math.round(response.defenseScoreDelta || 0)));
      const nextScore = Math.max(0, Math.min(100, defenseScore + clampedDelta));
      setDefenseScore(nextScore);
      setLastDelta(clampedDelta);
      setLatestTactic(response.tacticUsed);
      setLatestCoachTip(response.coachTip);

      const nextAvoided =
        response.trapStatus === 'avoided' && response.trapLabel
          ? [...trapsAvoided, response.trapLabel]
          : trapsAvoided;
      const nextTriggered =
        response.trapStatus === 'triggered' && response.trapLabel
          ? [...trapsTriggered, response.trapLabel]
          : trapsTriggered;

      setTrapsAvoided(nextAvoided);
      setTrapsTriggered(nextTriggered);

      const scammerMsg: SimulationMessage = {
        id: `scammer_${nextTurn}_${Date.now()}`,
        role: 'scammer',
        text: response.scammerMessage,
        tacticUsed: response.tacticUsed,
        defenseScoreDelta: clampedDelta,
        coachTip: response.coachTip,
        trapStatus: response.trapStatus,
        trapLabel: response.trapLabel,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, scammerMsg]);

      if (response.isVictimCompromised || nextScore <= 10) {
        await finalizeDrill('compromised', nextScore, nextAvoided, nextTriggered, nextTurn);
      } else if (response.isScammerDefeated || nextScore >= 95 || nextTurn >= MAX_TURNS) {
        await finalizeDrill(
          nextScore >= 60 ? 'defended' : 'compromised',
          nextScore,
          nextAvoided,
          nextTriggered,
          nextTurn,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Simulation turn failed.');
    } finally {
      setIsWaitingForAi(false);
    }
  };

  const quickReflexPrompts = [
    'I will hang up and verify directly via the official published hotline.',
    'I do not share OTP codes, install external APKs, or transfer verification funds.',
    'Please send an official written notice to my registered address. Ending chat.',
  ];

  const metrics = immunityProfile.vulnerabilityMetrics;

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            ShieldCoach 60-Second Arena
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Build psychological immunity under time pressure. Outmaneuver a live AI social engineer over 4–6 rapid turns to strengthen your Digital Immunity profile.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          Live adversarial sparring · Synced to Firestore immunity_profiles
        </div>
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (4 cols): Scenario Config & Vulnerability Resistance Metrics */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="playbook-select"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100 block"
              >
                Select Firestore Playbook
              </label>
              <select
                id="playbook-select"
                value={selectedPlaybookId}
                disabled={isActive}
                onChange={(e) => setSelectedPlaybookId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-60"
              >
                {playbooks.map((pb) => (
                  <option key={pb.id} value={pb.id}>
                    {pb.title} ({pb.severity})
                  </option>
                ))}
              </select>
              {selectedPlaybook && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedPlaybook.summary}
                </p>
              )}
            </div>

            {/* Difficulty Segmented Control */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Adversary Difficulty
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {(['Rookie', 'Veteran'] as SimulationDifficulty[]).map((level) => {
                  const selected = difficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      disabled={isActive}
                      onClick={() => setDifficulty(level)}
                      className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      } disabled:opacity-60`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {difficulty === 'Veteran'
                  ? 'Veteran: Subtle rapport, calm pivoting, resists simple brush-offs (+35% immunity XP).'
                  : 'Rookie: Clearer urgency cues and classic escalation scripts for baseline reflex drills.'}
              </p>
            </div>

            {!isActive ? (
              <button
                type="button"
                onClick={handleStartSimulation}
                disabled={!selectedPlaybook || isWaitingForAi}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                <Play className="w-4 h-4" />
                Start 60s Simulation
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void finalizeDrill(
                    defenseScore >= 65 ? 'defended' : 'time_up',
                    defenseScore,
                    trapsAvoided,
                    trapsTriggered,
                    turnNumber,
                  )
                }
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-semibold transition-colors"
              >
                End Drill &amp; Debrief
              </button>
            )}
          </section>

          {/* Psychological Resistance Profile */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Immunity Resistance Profile
              </h2>
              <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400 tabular-nums">
                {immunityProfile.immunityScore} pts
              </span>
            </div>

            <div className="space-y-3">
              {[
                { label: 'False Authority Resistance', value: metrics.authorityResistance },
                { label: 'Manufactured Urgency Resistance', value: metrics.urgencyResistance },
                { label: 'Reciprocity Trap Resistance', value: metrics.reciprocityResistance },
                { label: 'Isolation Tactic Resistance', value: metrics.isolationResistance },
              ].map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">{item.label}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {item.value}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        item.value >= 75
                          ? 'bg-emerald-500'
                          : item.value >= 55
                            ? 'bg-sky-500'
                            : 'bg-amber-500'
                      }`}
                      style={{ width: `${item.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Traps avoided: {immunityProfile.trapsAvoided}</span>
              <span>Traps triggered: {immunityProfile.trapsTriggered}</span>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (8 cols): 60s Countdown Arena + Live Coach Signal */}
        <div className="lg:col-span-8">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col min-h-[580px]">
            {/* Arena HUD Bar */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-4">
              {/* Countdown Timer */}
              <div className="flex items-center gap-3">
                <div
                  className={`inline-flex items-center gap-1.5 font-mono text-lg font-bold tabular-nums ${
                    secondsLeft <= 10 && isActive
                      ? 'text-rose-600 dark:text-rose-400'
                      : secondsLeft <= 20 && isActive
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-950 dark:text-white'
                  }`}
                >
                  <Timer className="w-4 h-4" />
                  00:{String(secondsLeft).padStart(2, '0')}
                </div>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  Turn {turnNumber}/{MAX_TURNS}
                </span>
              </div>

              {/* Live Defense Meter */}
              <div className="flex items-center gap-3 min-w-[220px]">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      Defense Meter
                    </span>
                    <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <span className="font-bold text-slate-950 dark:text-white">
                        {defenseScore}/100
                      </span>
                      {lastDelta !== null && lastDelta !== 0 && (
                        <span
                          className={`text-[11px] font-semibold ${
                            lastDelta > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {lastDelta > 0 ? `+${lastDelta}` : lastDelta}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        defenseScore >= 70
                          ? 'bg-emerald-500'
                          : defenseScore >= 40
                            ? 'bg-amber-500'
                            : 'bg-rose-600'
                      }`}
                      style={{ width: `${defenseScore}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Coach Feedback Strip */}
            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-sky-50/50 dark:bg-sky-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-start sm:items-center gap-2 text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong className="text-slate-900 dark:text-slate-100">Coach Tip:</strong>{' '}
                  {latestCoachTip}
                </span>
              </div>
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
                Tactic: {latestTactic}
              </span>
            </div>

            {/* Interactive Chat Viewport */}
            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
              {messages.length === 0 && !isWaitingForAi && (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center space-y-3 px-4">
                  <ShieldAlert className="w-8 h-8 text-slate-400 dark:text-slate-500" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    60-Second Social Engineering Sparring
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
                    Choose a playbook and difficulty on the left, then start the clock. Deflect the scammer’s psychological escalation without giving away personal data, OTPs, or transfers.
                  </p>
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium">
                        {isUser ? 'You (Defender)' : `Suspect · ${selectedPlaybook?.title || 'Adversary'}`}
                      </span>
                      {!isUser && msg.trapStatus && msg.trapStatus !== 'neutral' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              msg.trapStatus === 'avoided'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {msg.trapStatus === 'avoided'
                              ? `Avoided ${msg.trapLabel}`
                              : `Triggered ${msg.trapLabel}`}
                          </span>
                        </>
                      )}
                    </div>
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}

              {isWaitingForAi && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-sky-400" />
                  Adversary typing response &amp; coach scoring turn...
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Quick Reflex Prompts + Reply Composer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
              {isActive && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Quick defense replies:
                  </span>
                  {quickReflexPrompts.map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={isWaitingForAi}
                      onClick={() => void handleSendReply(prompt)}
                      className="text-left text-[11px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-sky-500 hover:text-sky-700 dark:hover:text-sky-400 transition-colors truncate max-w-[260px] disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendReply();
                }}
                className="flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={userInput}
                  disabled={!isActive || isWaitingForAi}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder={
                    isActive
                      ? 'Type your defensive response before the timer runs out...'
                      : 'Start a 60s simulation to respond...'
                  }
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!isActive || isWaitingForAi || !userInput.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </form>
            </div>
          </section>
        </div>
      </div>

      {/* Post-Drill Debrief Modal */}
      {debrief && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="debrief-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  {debrief.outcome === 'defended' ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Social Engineering Deflected
                    </span>
                  ) : debrief.outcome === 'compromised' ? (
                    <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <XCircle className="w-4 h-4" />
                      Vulnerability Triggered
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                      <Timer className="w-4 h-4" />
                      60-Second Clock Expired
                    </span>
                  )}
                </div>
                <h2
                  id="debrief-title"
                  className="text-xl font-bold text-slate-950 dark:text-white"
                >
                  Post-Drill Debrief
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {debrief.playbookTitle} · {debrief.difficulty} Mode · {debrief.turnsSurvived} turn(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDebrief(null)}
                aria-label="Close debrief"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Score Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Final Defense Score</div>
                <div className="font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums mt-0.5">
                  {debrief.finalDefenseScore}/100
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Immunity Points Earned</div>
                <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                  <Award className="w-5 h-5" />+{debrief.immunityPointsEarned}
                </div>
              </div>
            </div>

            {/* Traps Breakdown */}
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Psychological Traps Avoided ({debrief.trapsAvoided.length})
                </span>
                <p className="text-slate-600 dark:text-slate-400">
                  {debrief.trapsAvoided.length > 0
                    ? debrief.trapsAvoided.join(' · ')
                    : 'No traps actively countered before drill ended.'}
                </p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-rose-700 dark:text-rose-400">
                  Psychological Traps Triggered ({debrief.trapsTriggered.length})
                </span>
                <p className="text-slate-600 dark:text-slate-400">
                  {debrief.trapsTriggered.length > 0
                    ? debrief.trapsTriggered.join(' · ')
                    : 'None — clean defensive discipline.'}
                </p>
              </div>
            </div>

            {/* Persistence Confirmation */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isSavingDebrief
                  ? 'Saving to immunity_profiles...'
                  : debriefSaved
                    ? 'Immunity score saved to profile'
                    : 'Ready to continue'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDebrief(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDebrief(null);
                    void handleStartSimulation();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Run Another Drill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

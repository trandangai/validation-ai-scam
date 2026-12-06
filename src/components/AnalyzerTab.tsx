import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  Sparkles,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Copy,
  Check,
  ShieldAlert,
  ArrowRight,
  Image as ImageIcon,
  X,
  Clock,
  Swords,
} from 'lucide-react';
import { SAMPLE_SCENARIOS } from '../data/seedPlaybooks';
import { createInitialTrace, runScamAnalysisPipeline } from '../agents/scamOrchestrator';
import {
  AgentTraceStep,
  FullAnalysisReport,
  ScamPlaybook,
  ScanHistoryRecord,
} from '../types/scam';

interface AnalyzerTabProps {
  playbooks: ScamPlaybook[];
  scanHistory: ScanHistoryRecord[];
  onAnalysisComplete: (report: FullAnalysisReport) => Promise<void>;
  onLaunchDrillForPlaybook: (playbookId: string) => void;
}

const STAGE_NAMES: Record<number, string> = {
  1: 'Hook / Rapport',
  2: 'Trust / Authority',
  3: 'Fear / Greed Escalation',
  4: 'Extraction',
};

export const AnalyzerTab: React.FC<AnalyzerTabProps> = ({
  playbooks,
  scanHistory,
  onAnalysisComplete,
  onLaunchDrillForPlaybook,
}) => {
  const [rawText, setRawText] = useState<string>(SAMPLE_SCENARIOS[0].transcript);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(SAMPLE_SCENARIOS[0].id);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/png');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [traceSteps, setTraceSteps] = useState<AgentTraceStep[]>(createInitialTrace());
  const [report, setReport] = useState<FullAnalysisReport | null>(null);
  const [inspectedStage, setInspectedStage] = useState<number>(2);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectSample = (sampleId: string) => {
    const sample = SAMPLE_SCENARIOS.find((s) => s.id === sampleId);
    if (!sample) return;
    setSelectedSampleId(sample.id);
    setRawText(sample.transcript);
    setImagePreview(null);
    setErrorMsg(null);
  };

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a PNG, JPG, or WEBP chat screenshot.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Screenshot file exceeds 6 MB. Please upload a smaller image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
        setImageMimeType(file.type || 'image/png');
        setSelectedSampleId(null);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleImageFile(file);
  };

  const handleRunAnalysis = async () => {
    if (!rawText.trim() && !imagePreview) {
      setErrorMsg('Paste a suspicious conversation or upload a chat screenshot to analyze.');
      return;
    }

    setIsRunning(true);
    setErrorMsg(null);
    setReport(null);
    setTraceSteps(createInitialTrace());

    try {
      const result = await runScamAnalysisPipeline({
        rawText: rawText.trim() || undefined,
        imageBase64: imagePreview || undefined,
        imageMimeType: imagePreview ? imageMimeType : undefined,
        playbooksOverride: playbooks,
        onTraceUpdate: (steps) => setTraceSteps(steps),
      });

      setReport(result);
      setInspectedStage(result.grounding.activeStage);
      await onAnalysisComplete(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis pipeline failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopyScript = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Clipboard API fallback
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex(null), 2000);
    }
  };

  const getRiskAccent = (level: string) => {
    switch (level) {
      case 'CRITICAL':
        return {
          text: 'text-rose-600 dark:text-rose-400',
          bar: 'bg-rose-600 dark:bg-rose-500',
          surface: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900',
        };
      case 'HIGH':
        return {
          text: 'text-amber-600 dark:text-amber-400',
          bar: 'bg-amber-500',
          surface: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
        };
      case 'MEDIUM':
        return {
          text: 'text-sky-600 dark:text-sky-400',
          bar: 'bg-sky-500',
          surface: 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900',
        };
      default:
        return {
          text: 'text-emerald-600 dark:text-emerald-400',
          bar: 'bg-emerald-500',
          surface: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
        };
    }
  };

  const inspectedStageObj = report?.grounding.stageBreakdown.find(
    (s) => s.stageNumber === inspectedStage,
  );

  const matchedPlaybookExists = report
    ? playbooks.some((p) => p.id === report.grounding.matchedPlaybookId)
    : false;

  return (
    <div className="space-y-8">
      {/* Page Title Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Social Engineering Decoder
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Detect early-stage psychological manipulation before any malicious link appears. Grounded against live Firestore scam playbooks via a 4-agent Gemini 3.5 Flash Lite pipeline.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          Multimodal text &amp; screenshot intake · 4-stage lifecycle map
        </div>
      </div>

      {/* Main 12-Column Asymmetric Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 cols): Multimodal Input + Sample Scenarios + Recent Scans */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            {/* One-Click Localized Sample Scenarios */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Localized APAC Sample Scenarios
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">One-click load</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {SAMPLE_SCENARIOS.map((sample) => {
                  const active = selectedSampleId === sample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSelectSample(sample.id)}
                      className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                        active
                          ? 'border-sky-600 dark:border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {sample.title}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {sample.regionTag}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {sample.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px bg-slate-200 dark:bg-slate-800" />

            {/* Transcript Textarea */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="transcript-input"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2"
                >
                  <FileText className="w-4 h-4 text-slate-500" />
                  Chat Log, Call Transcript, or Email
                </label>
                {rawText && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawText('');
                      setSelectedSampleId(null);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                  >
                    Clear text
                  </button>
                )}
              </div>
              <textarea
                id="transcript-input"
                rows={8}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setSelectedSampleId(null);
                }}
                placeholder="Paste suspicious Zalo, Telegram, SMS, email, or phone call transcript here (even early turns without links)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 leading-relaxed resize-y"
              />
            </div>

            {/* Multimodal Drag-and-Drop Chat Screenshot Upload */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                Or Upload Chat Screenshot (Multimodal Vision)
              </span>

              {imagePreview ? (
                <div className="relative rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center gap-3">
                  <img
                    src={imagePreview}
                    alt="Uploaded chat screenshot preview"
                    className="w-16 h-16 object-cover rounded-md border border-slate-200 dark:border-slate-800 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      Chat screenshot attached
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ready for Agent 1 multimodal OCR &amp; cue extraction
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setImagePreview(null)}
                    aria-label="Remove screenshot"
                    className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                  className={`rounded-lg border border-dashed px-4 py-4 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-sky-500 bg-sky-50/60 dark:bg-sky-950/30'
                      : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-950/40'
                  }`}
                >
                  <Upload className="w-4 h-4 mx-auto text-slate-500 dark:text-slate-400 mb-1.5" />
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Drop a Zalo / WhatsApp / SMS screenshot or click to browse
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    PNG, JPG, WEBP up to 6 MB
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageFile(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={isRunning}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running 4-Agent Pipeline...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyze Conversation
                </>
              )}
            </button>
          </section>

          {/* Recent Scan History (Persisted in Firestore scan_history) */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Scan History
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {scanHistory.length} recorded
              </span>
            </div>

            {scanHistory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                Completed analyses will appear here with matched playbooks and risk scores.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {scanHistory.slice(0, 5).map((scan) => {
                  const accent = getRiskAccent(scan.riskLevel);
                  return (
                    <div key={scan.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {scan.matchedPlaybookTitle}
                        </span>
                        <span className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${accent.text}`}>
                          {scan.riskScore}/100 · {scan.riskLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {scan.inputPreview}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                        <span>Stage {scan.activeStage}/4</span>
                        <span aria-hidden="true">·</span>
                        <span>{scan.inputType === 'screenshot' ? 'Screenshot' : 'Transcript'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(scan.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (7 cols): Live Agent Execution Trace + Diagnostic Dashboard */}
        <div className="lg:col-span-7 space-y-6">
          {/* Live Agent Execution Trace */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Multi-Agent Execution Trace
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                models/gemini-3.5-flash-lite · structured JSON
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {traceSteps.map((step) => {
                const isStepRunning = step.status === 'running';
                const isDone = step.status === 'completed';
                const isError = step.status === 'error';
                return (
                  <div
                    key={step.id}
                    className={`rounded-lg border px-3.5 py-3 transition-colors ${
                      isStepRunning
                        ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/20'
                        : isDone
                          ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/30 dark:bg-emerald-950/10'
                          : isError
                            ? 'border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 min-w-0">
                        {isStepRunning ? (
                          <Loader2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 animate-spin shrink-0" />
                        ) : isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : isError ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {step.label}
                        </span>
                      </div>
                      {step.durationMs !== undefined && (
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {(step.durationMs / 1000).toFixed(1)}s
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-snug">
                      {step.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Diagnostic Output Dashboard */}
          {!report && !isRunning && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <ShieldAlert className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Ready for Forensic Inspection
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Select one of the localized APAC scenarios on the left or paste a suspicious conversation, then click <strong>Analyze Conversation</strong> to map the scammer’s 4-stage script and predict their next move.
              </p>
            </div>
          )}

          {isRunning && !report && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                ))}
              </div>
              <div className="h-28 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
            </div>
          )}

          {report && (
            <div className="space-y-6">
              {/* 1. Risk Score + Playbook Match + Psychological Triggers */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Matched Firestore Playbook</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {report.grounding.matchConfidence}% confidence
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{report.intake.channelType}</span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                      {report.grounding.matchedPlaybookTitle}
                    </h2>
                  </div>

                  {/* Risk Score Readout */}
                  <div className="sm:text-right shrink-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Manipulation Risk Score
                    </div>
                    <div className="flex sm:justify-end items-baseline gap-2">
                      <span
                        className={`font-mono text-3xl font-bold tabular-nums ${
                          getRiskAccent(report.grounding.riskLevel).text
                        }`}
                      >
                        {report.grounding.riskScore}
                      </span>
                      <span className="text-xs font-mono text-slate-400">/100</span>
                      <span
                        className={`text-xs font-semibold tracking-wide ${
                          getRiskAccent(report.grounding.riskLevel).text
                        }`}
                      >
                        {report.grounding.riskLevel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Risk Meter Bar */}
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      getRiskAccent(report.grounding.riskLevel).bar
                    }`}
                    style={{ width: `${Math.max(4, Math.min(100, report.grounding.riskScore))}%` }}
                  />
                </div>

                {/* Early No-Link Manipulation Detection Banner */}
                {report.grounding.earlyNoLinkWarning && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-0.5 text-xs">
                      <p className="font-semibold text-amber-900 dark:text-amber-200">
                        Zero-Link Psychological Grooming Detected
                      </p>
                      <p className="text-amber-800 dark:text-amber-300/90 leading-relaxed">
                        {report.grounding.earlyNoLinkExplanation}
                      </p>
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {report.intake.extractedSummary}
                </p>

                {/* Psychological Triggers Breakdown */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Active Psychological Triggers ({report.grounding.psychologicalTriggers.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {report.grounding.psychologicalTriggers.map((trigger, i) => (
                      <div
                        key={`${trigger.name}-${i}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {trigger.name}
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              trigger.intensity === 'Severe'
                                ? 'text-rose-600 dark:text-rose-400'
                                : trigger.intensity === 'Moderate'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {trigger.intensity} intensity
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {trigger.evidence}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* 2. Interactive 4-Stage "Scam Script Map" */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Interactive Scam Script Map
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select any stage to inspect forensic evidence and manipulation mechanics.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-rose-600 dark:text-rose-400 tabular-nums">
                    Current Active Stage: {report.grounding.activeStage} of 4
                  </span>
                </div>

                {/* 4-Stage Interactive Timeline Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[1, 2, 3, 4].map((num) => {
                    const evalItem = report.grounding.stageBreakdown.find(
                      (s) => s.stageNumber === num,
                    );
                    const status =
                      evalItem?.status ??
                      (num < report.grounding.activeStage
                        ? 'completed'
                        : num === report.grounding.activeStage
                          ? 'active'
                          : 'upcoming');
                    const isSelected = inspectedStage === num;

                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setInspectedStage(num)}
                        className={`text-left rounded-lg border p-3 transition-colors ${
                          isSelected
                            ? 'border-sky-600 dark:border-sky-400 ring-1 ring-sky-500/30 bg-slate-50 dark:bg-slate-800/70'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                            0{num}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              status === 'active'
                                ? 'text-rose-600 dark:text-rose-400'
                                : status === 'completed'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {status === 'active'
                              ? 'Active Now'
                              : status === 'completed'
                                ? 'Completed'
                                : 'Upcoming'}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {evalItem?.stageTitle || STAGE_NAMES[num]}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Stage Forensic Detail */}
                {inspectedStageObj && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Stage {inspectedStageObj.stageNumber}: {inspectedStageObj.stageTitle}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        Status: {inspectedStageObj.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {inspectedStageObj.explanation}
                    </p>
                    <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        Observed Evidence:{' '}
                      </span>
                      {inspectedStageObj.evidence}
                    </div>
                  </div>
                )}
              </section>

              {/* 3. Next-Step Prediction Card (High-Contrast Warning) */}
              <section className="rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/25 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
                      <ShieldAlert className="w-4 h-4" />
                      Predicted Next Scammer Moves
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      {report.prediction.escalationWarningHeadline}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Primary extraction target:{' '}
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {report.prediction.financialOrDataTarget}
                      </span>
                    </p>
                  </div>

                  {matchedPlaybookExists && (
                    <button
                      type="button"
                      onClick={() => onLaunchDrillForPlaybook(report.grounding.matchedPlaybookId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      Practice 60s Counter-Drill
                    </button>
                  )}
                </div>

                <div className="divide-y divide-rose-200/80 dark:divide-rose-900/60">
                  {report.prediction.predictedMoves.map((move, idx) => (
                    <div key={`${move.moveTitle}-${idx}`} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
                          <ArrowRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                          {move.moveTitle}
                        </span>
                        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                          <span className="font-semibold text-rose-700 dark:text-rose-400">
                            {move.probability}% likely
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {move.timeframe}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {move.whyNow}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Watch for:{' '}
                        </span>
                        {move.whatToWatchFor}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Safe Response Scripts (3 Copyable Replies) */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Safe Counter-Scripts (One-Click Copy)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Neutralizing replies engineered to break urgency, authority, and isolation traps without revealing personal data.
                  </p>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {report.counter.scripts.map((script, idx) => {
                    const isCopied = copiedIndex === idx;
                    return (
                      <div key={`${script.category}-${idx}`} className="py-4 first:pt-1 last:pb-0 space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                              {script.category}
                            </span>
                            <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {script.whenToUse}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyScript(script.scriptText, idx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Reply
                              </>
                            )}
                          </button>
                        </div>

                        <p className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                          “{script.scriptText}”
                        </p>

                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            Why it works:{' '}
                          </span>
                          {script.tacticalExplanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

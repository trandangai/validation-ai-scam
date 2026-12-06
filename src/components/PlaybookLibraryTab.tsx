import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  RefreshCw,
  Swords,
  X,
  AlertTriangle,
  ChevronRight,
  Shield,
  Loader2,
} from 'lucide-react';
import {
  NewPlaybookInput,
  PlaybookCategory,
  ScamPlaybook,
  SeverityLevel,
} from '../types/scam';

interface PlaybookLibraryTabProps {
  playbooks: ScamPlaybook[];
  isSeeding: boolean;
  onSeedFirestore: () => void;
  onAddCustomPlaybook: (input: NewPlaybookInput) => Promise<void>;
  onLaunchDrillForPlaybook: (playbookId: string) => void;
}

const CATEGORIES: Array<'All' | PlaybookCategory> = [
  'All',
  'Government Impersonation',
  'Financial & Banking',
  'Task & Employment',
  'Crypto & Romance',
  'Enterprise BEC',
  'Deepfake & Family',
  'Utility & Billing',
  'Malicious App & APK',
];

const SEVERITIES: Array<'ALL' | SeverityLevel> = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'];

export const PlaybookLibraryTab: React.FC<PlaybookLibraryTabProps> = ({
  playbooks,
  isSeeding,
  onSeedFirestore,
  onAddCustomPlaybook,
  onLaunchDrillForPlaybook,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | PlaybookCategory>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<'ALL' | SeverityLevel>('ALL');
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string | null>(
    playbooks[0]?.id || null,
  );

  // Add Custom Playbook Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PlaybookCategory>('Enterprise BEC');
  const [region, setRegion] = useState('Vietnam / APAC');
  const [severity, setSeverity] = useState<SeverityLevel>('HIGH');
  const [summary, setSummary] = useState('');
  const [triggersText, setTriggersText] = useState('False Authority, Manufactured Urgency');
  const [stage1Tactic, setStage1Tactic] = useState('');
  const [stage2Tactic, setStage2Tactic] = useState('');
  const [stage3Tactic, setStage3Tactic] = useState('');
  const [stage4Tactic, setStage4Tactic] = useState('');
  const [redFlagsText, setRedFlagsText] = useState('');
  const [nextMovesText, setNextMovesText] = useState('');
  const [scriptsText, setScriptsText] = useState('');

  const filteredPlaybooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return playbooks.filter((pb) => {
      if (selectedCategory !== 'All' && pb.category !== selectedCategory) return false;
      if (selectedSeverity !== 'ALL' && pb.severity !== selectedSeverity) return false;
      if (!q) return true;
      return (
        pb.title.toLowerCase().includes(q) ||
        pb.summary.toLowerCase().includes(q) ||
        pb.category.toLowerCase().includes(q) ||
        pb.region.toLowerCase().includes(q) ||
        pb.psychologicalTriggers.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [playbooks, searchQuery, selectedCategory, selectedSeverity]);

  const activePlaybook =
    filteredPlaybooks.find((p) => p.id === selectedPlaybookId) ||
    filteredPlaybooks[0] ||
    null;

  const resetForm = () => {
    setTitle('');
    setCategory('Enterprise BEC');
    setRegion('Vietnam / APAC');
    setSeverity('HIGH');
    setSummary('');
    setTriggersText('False Authority, Manufactured Urgency');
    setStage1Tactic('');
    setStage2Tactic('');
    setStage3Tactic('');
    setStage4Tactic('');
    setRedFlagsText('');
    setNextMovesText('');
    setScriptsText('');
    setFormError(null);
  };

  const handleSubmitPlaybook = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('Playbook title must be at least 3 characters.');
      return;
    }
    if (summary.trim().length < 10) {
      setFormError('Summary must be at least 10 characters.');
      return;
    }

    const splitLines = (raw: string, fallback: string[]) => {
      const items = raw
        .split(/\n|;/)
        .map((s) => s.trim())
        .filter(Boolean);
      return items.length > 0 ? items : fallback;
    };

    const triggers = triggersText
      .split(/,|\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);

    const payload: NewPlaybookInput = {
      title: title.trim().slice(0, 140),
      category,
      region: region.trim().slice(0, 64) || 'APAC / SME',
      severity,
      summary: summary.trim().slice(0, 600),
      psychologicalTriggers: triggers.length > 0 ? triggers : ['False Authority'],
      stages: [
        {
          stageNumber: 1,
          name: 'Hook / Rapport',
          tactic: stage1Tactic.trim() || 'Establishes initial contact using plausible organizational context.',
          examplePhrase: 'Opening message designed to establish legitimacy without links.',
        },
        {
          stageNumber: 2,
          name: 'Trust / Authority',
          tactic: stage2Tactic.trim() || 'Leverages spoofed credentials, institutional title, or insider knowledge.',
          examplePhrase: 'Claims senior role or official agency badge to deter questioning.',
        },
        {
          stageNumber: 3,
          name: 'Fear / Greed Escalation',
          tactic: stage3Tactic.trim() || 'Applies strict deadline, secrecy demand, or fear of account/legal penalty.',
          examplePhrase: 'Pressures immediate compliance before a strict cutoff.',
        },
        {
          stageNumber: 4,
          name: 'Extraction',
          tactic: stage4Tactic.trim() || 'Requests OTP, APK installation, credentials, or wire transfer.',
          examplePhrase: 'Directs transfer or credential submission to attacker-controlled endpoint.',
        },
      ],
      redFlags: splitLines(redFlagsText, ['Urgency combined with bypassing standard verification']),
      predictedNextMoves: splitLines(nextMovesText, ['Escalates to out-of-policy transfer or credential capture']),
      safeCounterScripts: splitLines(scriptsText, [
        'I will verify this request directly using our official published directory before taking action.',
      ]),
      visibility: 'public',
    };

    setIsSubmitting(true);
    try {
      await onAddCustomPlaybook(payload);
      resetForm();
      setShowAddModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save custom playbook.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const severityColor = (sev: SeverityLevel) => {
    if (sev === 'CRITICAL') return 'text-rose-600 dark:text-rose-400';
    if (sev === 'HIGH') return 'text-amber-600 dark:text-amber-400';
    return 'text-sky-600 dark:text-sky-400';
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Firestore Playbook Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Live threat intelligence archetypes stored in Cloud Firestore <span className="font-mono text-xs">scam_playbooks</span>. Agent 2 grounds every forensic scan directly against this catalog.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSeedFirestore}
            disabled={isSeeding}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
            Sync / Seed Firestore
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Custom Playbook
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search playbooks by title, trigger, region, or tactic..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0">
            {SEVERITIES.map((sev) => {
              const active = selectedSeverity === sev;
              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSelectedSeverity(sev)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {sev === 'ALL' ? 'All Severities' : sev}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Master-Detail Playbook Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List (5 cols) */}
        <div className="lg:col-span-5 space-y-2.5">
          {filteredPlaybooks.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
              <Shield className="w-7 h-7 mx-auto text-slate-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No matching playbooks
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try clearing filters or add a custom SME threat pattern.
              </p>
            </div>
          ) : (
            filteredPlaybooks.map((pb) => {
              const selected = activePlaybook?.id === pb.id;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => setSelectedPlaybookId(pb.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors space-y-2 ${
                    selected
                      ? 'border-sky-600 dark:border-sky-500 bg-white dark:bg-slate-900 ring-1 ring-sky-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-950 dark:text-white leading-snug">
                      {pb.title}
                    </h2>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 mt-0.5 transition-colors ${
                        selected ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-semibold ${severityColor(pb.severity)}`}>
                      {pb.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{pb.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pb.region}</span>
                    {!pb.isSeed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-700 dark:text-sky-400 font-medium">Custom</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {pb.summary}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Inspector (7 cols) */}
        <div className="lg:col-span-7">
          {activePlaybook ? (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-semibold ${severityColor(activePlaybook.severity)}`}>
                      {activePlaybook.severity} Severity
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activePlaybook.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePlaybook.region}</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                    {activePlaybook.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => onLaunchDrillForPlaybook(activePlaybook.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <Swords className="w-3.5 h-3.5" />
                  Launch 60s Drill
                </button>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activePlaybook.summary}
              </p>

              {/* Triggers Inline Metadata */}
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Psychological Triggers Exploited
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {activePlaybook.psychologicalTriggers.join(' · ')}
                </p>
              </div>

              {/* 4-Stage Anatomy */}
              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  4-Stage Manipulation Lifecycle
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activePlaybook.stages.map((st) => (
                    <div
                      key={st.stageNumber}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                        <span className="font-mono text-sky-600 dark:text-sky-400 tabular-nums">
                          0{st.stageNumber}.
                        </span>
                        <span>{st.name}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {st.tactic}
                      </p>
                      <p className="text-[11px] italic text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                        “{st.examplePhrase}”
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Red Flags & Next Moves */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Early Red Flags
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {activePlaybook.redFlags.map((rf, i) => (
                      <li key={i} className="leading-relaxed">
                        {rf}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                    Predicted Next Moves
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {activePlaybook.predictedNextMoves.map((mv, i) => (
                      <li key={i} className="leading-relaxed">
                        {mv}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Baseline Counter-Scripts */}
              <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Recommended Counter-Scripts
                </h3>
                <div className="space-y-2">
                  {activePlaybook.safeCounterScripts.map((cs, i) => (
                    <p
                      key={i}
                      className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed"
                    >
                      “{cs}”
                    </p>
                  ))}
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </div>

      {/* Add Custom Playbook Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-playbook-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <h2
                  id="add-playbook-title"
                  className="text-lg font-bold text-slate-950 dark:text-white"
                >
                  Add Custom Scam Playbook
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Publish an emerging SME or regional social engineering pattern directly to Firestore <span className="font-mono">scam_playbooks</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitPlaybook} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    Playbook Title *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Fake Customs Duty Invoice Phishing"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PlaybookCategory)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                      Severity
                    </label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                      Region
                    </label>
                    <input
                      type="text"
                      maxLength={64}
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Executive Summary *
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={600}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Briefly describe how the attacker initiates contact, builds trust, and attempts extraction..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                  Psychological Triggers (comma-separated)
                </label>
                <input
                  type="text"
                  value={triggersText}
                  onChange={(e) => setTriggersText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Stage 1: Hook / Rapport
                  </label>
                  <input
                    type="text"
                    maxLength={280}
                    value={stage1Tactic}
                    onChange={(e) => setStage1Tactic(e.target.value)}
                    placeholder="Initial contact tactic..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Stage 2: Trust / Authority
                  </label>
                  <input
                    type="text"
                    maxLength={280}
                    value={stage2Tactic}
                    onChange={(e) => setStage2Tactic(e.target.value)}
                    placeholder="Credibility or impersonation step..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Stage 3: Fear / Greed Escalation
                  </label>
                  <input
                    type="text"
                    maxLength={280}
                    value={stage3Tactic}
                    onChange={(e) => setStage3Tactic(e.target.value)}
                    placeholder="Urgency or secrecy pressure..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Stage 4: Extraction
                  </label>
                  <input
                    type="text"
                    maxLength={280}
                    value={stage4Tactic}
                    onChange={(e) => setStage4Tactic(e.target.value)}
                    placeholder="OTP, APK, or wire transfer demand..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Red Flags (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={redFlagsText}
                    onChange={(e) => setRedFlagsText(e.target.value)}
                    placeholder="Lookalike domain&#10;Secrecy demand"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Predicted Next Moves (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={nextMovesText}
                    onChange={(e) => setNextMovesText(e.target.value)}
                    placeholder="Sends altered PDF invoice&#10;Pushes urgent wire"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                    Safe Counter-Scripts (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={scriptsText}
                    onChange={(e) => setScriptsText(e.target.value)}
                    placeholder="I will call our verified directory number directly."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    'Publish Playbook'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

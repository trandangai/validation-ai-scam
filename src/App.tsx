import { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ActiveTab, HeaderBar } from './components/HeaderBar';
import { AnalyzerTab } from './components/AnalyzerTab';
import { ShieldCoachTab } from './components/ShieldCoachTab';
import { PlaybookLibraryTab } from './components/PlaybookLibraryTab';
import {
  addCustomPlaybook,
  getConnectionMode,
  getDefaultImmunityProfile,
  getOrCreateImmunityProfile,
  getPlaybooks,
  getScanHistory,
  saveScanHistory,
  seedPlaybooksIfEmpty,
  signInWithGoogle,
  signOutUser,
  subscribeToAuth,
  updateImmunityAfterDrill,
  updateImmunityAfterScan,
} from './services/firebaseService';
import {
  DrillDebrief,
  FullAnalysisReport,
  ImmunityProfile,
  NewPlaybookInput,
  ScamPlaybook,
  ScanHistoryRecord,
} from './types/scam';

function AppShell() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzer');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('scamanatomy_theme');
      if (saved) return saved === 'dark';
    } catch {
      // default dark
    }
    return true;
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const [playbooks, setPlaybooks] = useState<ScamPlaybook[]>([]);
  const [scanHistory, setScanHistory] = useState<ScanHistoryRecord[]>([]);
  const [immunityProfile, setImmunityProfile] = useState<ImmunityProfile>(
    getDefaultImmunityProfile(),
  );

  const [isSeeding, setIsSeeding] = useState<boolean>(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);
  const [preselectedDrillPlaybookId, setPreselectedDrillPlaybookId] = useState<string | null>(null);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('scamanatomy_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshAllData = useCallback(async () => {
    try {
      const [{ playbooks: fetchedPlaybooks }, scans, profile] = await Promise.all([
        getPlaybooks(),
        getScanHistory(),
        getOrCreateImmunityProfile(),
      ]);
      setPlaybooks(fetchedPlaybooks);
      setScanHistory(scans);
      setImmunityProfile(profile);
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    }
  }, []);

  // Load playbooks, scan history, and immunity profile whenever auth state settles
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const hydrate = async () => {
      try {
        if (user && user.emailVerified) {
          // Guarded once-only auto-seed if Firestore scam_playbooks is completely empty
          const seeded = await seedPlaybooksIfEmpty(false);
          if (!cancelled && seeded.seededCount > 0) {
            setSeedNotice(`Seeded ${seeded.seededCount} APAC playbooks to Firestore`);
            setTimeout(() => setSeedNotice(null), 5000);
          }
        }
        if (!cancelled) {
          await refreshAllData();
        }
      } catch (err) {
        console.error('Hydration error:', err);
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, refreshAllData]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign out failed:', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleManualSeedFirestore = async () => {
    setIsSeeding(true);
    setSeedNotice(null);
    try {
      const result = await seedPlaybooksIfEmpty(true);
      await refreshAllData();
      if (result.source === 'local') {
        setSeedNotice('Sign in with Google to sync playbooks to Cloud Firestore');
      } else if (result.seededCount > 0) {
        setSeedNotice(`Synced ${result.seededCount} missing playbooks to Firestore`);
      } else {
        setSeedNotice(`All ${result.totalCount} playbooks synced in Firestore`);
      }
      setTimeout(() => setSeedNotice(null), 5000);
    } catch (err) {
      console.error('Sync/Seed failed:', err);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleAnalysisComplete = async (report: FullAnalysisReport) => {
    const saved = await saveScanHistory({
      inputPreview: report.inputPreview,
      inputType: report.inputType,
      riskScore: report.grounding.riskScore,
      riskLevel: report.grounding.riskLevel,
      matchedPlaybookId: report.grounding.matchedPlaybookId,
      matchedPlaybookTitle: report.grounding.matchedPlaybookTitle,
      activeStage: report.grounding.activeStage,
      psychologicalTriggers: report.grounding.psychologicalTriggers.map((t) => t.name),
      summary: report.intake.extractedSummary,
    });
    setScanHistory((prev) => [saved, ...prev].slice(0, 15));

    const updatedProfile = await updateImmunityAfterScan(immunityProfile);
    setImmunityProfile(updatedProfile);
  };

  const handleSaveDrillDebrief = async (debrief: DrillDebrief) => {
    const updatedProfile = await updateImmunityAfterDrill(immunityProfile, {
      playbookId: debrief.playbookId,
      pointsEarned: debrief.immunityPointsEarned,
      avoidedCount: debrief.trapsAvoided.length,
      triggeredCount: debrief.trapsTriggered.length,
      metricAdjustments: debrief.metricAdjustments,
    });
    setImmunityProfile(updatedProfile);
  };

  const handleAddCustomPlaybook = async (input: NewPlaybookInput) => {
    const created = await addCustomPlaybook(input);
    setPlaybooks((prev) => [created, ...prev]);
  };

  const handleLaunchDrillForPlaybook = (playbookId: string) => {
    setPreselectedDrillPlaybookId(playbookId);
    setActiveTab('coach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const connectionMode = getConnectionMode(user);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        user={user}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        connectionMode={connectionMode}
        playbookCount={playbooks.length}
        immunityProfile={immunityProfile}
        isSeeding={isSeeding}
        seedNotice={seedNotice}
        onSeedFirestore={handleManualSeedFirestore}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'analyzer' && (
          <AnalyzerTab
            playbooks={playbooks}
            scanHistory={scanHistory}
            onAnalysisComplete={handleAnalysisComplete}
            onLaunchDrillForPlaybook={handleLaunchDrillForPlaybook}
          />
        )}

        {activeTab === 'coach' && (
          <ShieldCoachTab
            playbooks={playbooks}
            preselectedPlaybookId={preselectedDrillPlaybookId}
            immunityProfile={immunityProfile}
            onSaveDrillDebrief={handleSaveDrillDebrief}
          />
        )}

        {activeTab === 'library' && (
          <PlaybookLibraryTab
            playbooks={playbooks}
            isSeeding={isSeeding}
            onSeedFirestore={handleManualSeedFirestore}
            onAddCustomPlaybook={handleAddCustomPlaybook}
            onLaunchDrillForPlaybook={handleLaunchDrillForPlaybook}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>ScamAnatomy &amp; ShieldCoach — Social Engineering Decoder &amp; Digital Immunity Trainer</span>
          <span>Always verify urgent financial or legal requests directly through official published channels.</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}

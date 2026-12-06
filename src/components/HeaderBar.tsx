import React from 'react';
import {
  Shield,
  Sun,
  Moon,
  Database,
  RefreshCw,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FirebaseConnectionMode } from '../services/firebaseService';
import { ImmunityProfile } from '../types/scam';

export type ActiveTab = 'analyzer' | 'coach' | 'library';

interface HeaderBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  connectionMode: FirebaseConnectionMode;
  playbookCount: number;
  immunityProfile: ImmunityProfile;
  isSeeding: boolean;
  seedNotice: string | null;
  onSeedFirestore: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'analyzer', label: 'ScamAnatomy Analyzer' },
  { id: 'coach', label: 'ShieldCoach 60s Arena' },
  { id: 'library', label: 'Playbook Library' },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeTab,
  onTabChange,
  isDark,
  onToggleTheme,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  connectionMode,
  playbookCount,
  immunityProfile,
  isSeeding,
  seedNotice,
  onSeedFirestore,
}) => {
  const immunityTier =
    immunityProfile.immunityScore >= 800
      ? 'Resilient'
      : immunityProfile.immunityScore >= 600
        ? 'Alert'
        : 'Training';

  return (
    <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      {/* Top Bar: Clean 3-Zone Contract */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('analyzer')}
          className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
        >
          <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            ScamAnatomy &amp; ShieldCoach
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 h-full">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:text-sky-600 ${
                  isActive
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-600 dark:bg-sky-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Primary Account Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="max-w-[120px] truncate">{user.displayName || user.email}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              {authLoading ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </header>

      {/* Mobile Navigation Row */}
      <nav
        aria-label="Mobile Primary"
        className="md:hidden border-t border-slate-200 dark:border-slate-800 px-4 flex items-center gap-4 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`py-3 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-sky-600 dark:border-sky-400 text-slate-950 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Workspace Telemetry & Sync Bar */}
      <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          {/* Left: Live Firestore Connection Status + Sync Trigger */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
              {connectionMode === 'firestore_connected' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                  <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Firestore Connected</span>
                </>
              ) : connectionMode === 'auth_required' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                  <Database className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Local Preview · Sign in to Sync Firestore</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Local Fallback Mode — Configure Firebase Env</span>
                </>
              )}
            </div>

            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
              ·
            </span>

            <span className="text-slate-600 dark:text-slate-400 tabular-nums">
              {playbookCount} active playbooks
            </span>

            {connectionMode === 'firestore_connected' && (
              <button
                type="button"
                onClick={onSeedFirestore}
                disabled={isSeeding}
                className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 font-medium transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
                {isSeeding ? 'Syncing Firestore...' : 'Sync / Seed Firestore'}
              </button>
            )}

            {seedNotice && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {seedNotice}
              </span>
            )}
          </div>

          {/* Right: Digital Immunity Score Summary */}
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <div className="inline-flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400">Digital Immunity</span>
              <span className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                {immunityProfile.immunityScore}/1000
              </span>
              <span
                className={`font-medium ${
                  immunityProfile.immunityScore >= 800
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : immunityProfile.immunityScore >= 600
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                ({immunityTier})
              </span>
            </div>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="tabular-nums">
              {immunityProfile.drillsCompleted} drills
            </span>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="tabular-nums hidden sm:inline">
              {immunityProfile.scansCompleted} scans
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

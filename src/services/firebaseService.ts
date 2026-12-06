import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Firestore,
  Timestamp,
} from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';
import { SEED_PLAYBOOKS } from '../data/seedPlaybooks';
import {
  ImmunityProfile,
  NewPlaybookInput,
  PlaybookStage,
  ScamPlaybook,
  ScanHistoryRecord,
  VulnerabilityMetrics,
} from '../types/scam';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type FirebaseConnectionMode = 'firestore_connected' | 'auth_required' | 'local_fallback';

const LOCAL_PLAYBOOKS_KEY = 'scamanatomy_local_playbooks_v1';
const LOCAL_SCANS_KEY = 'scamanatomy_local_scans_v1';
const LOCAL_IMMUNITY_KEY = 'scamanatomy_local_immunity_v1';

// Resolve config from VITE_FIREBASE_* env overrides or provisioned firebase-applet-config.json
const resolvedConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseAppletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseAppletConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseAppletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseAppletConfig.appId,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID || firebaseAppletConfig.firestoreDatabaseId,
};

const isConfigValid = Boolean(
  resolvedConfig.apiKey &&
    resolvedConfig.projectId &&
    resolvedConfig.projectId !== 'remixed-project-id' &&
    resolvedConfig.appId,
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let serverReachable = false;

if (isConfigValid) {
  try {
    app = getApps().length ? getApps()[0] : initializeApp(resolvedConfig);
    db = resolvedConfig.firestoreDatabaseId
      ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
      : getFirestore(app);
    auth = getAuth(app);
  } catch (err) {
    console.error('Firebase initialization failed, falling back to local mode:', err);
  }
}

export { app, db, auth };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connectivity check
export async function testConnection(): Promise<boolean> {
  if (!db) {
    serverReachable = false;
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    serverReachable = true;
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
      serverReachable = false;
      return false;
    }
    // Permission denied on /test/connection confirms Firestore endpoint is reachable
    serverReachable = true;
    return true;
  }
}

// Run startup testConnection immediately on module load
void testConnection();

export function isFirebaseConfigured(): boolean {
  return isConfigValid && db !== null && auth !== null;
}

export function getConnectionMode(user: User | null): FirebaseConnectionMode {
  if (!isFirebaseConfigured()) return 'local_fallback';
  if (user && user.emailVerified) return 'firestore_connected';
  return 'auth_required';
}

export function getFirebaseProjectInfo(): { projectId: string; databaseId: string; reachable: boolean } {
  return {
    projectId: resolvedConfig.projectId || 'unconfigured',
    databaseId: resolvedConfig.firestoreDatabaseId || '(default)',
    reachable: serverReachable,
  };
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User | null> {
  if (!auth) {
    throw new Error('Firebase Auth is not configured in this environment.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await firebaseSignOut(auth);
}

// --- Sanitization helpers aligned verbatim with firebase-blueprint.json & firestore.rules ---

function sanitizeId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
}

function clampString(val: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = (val || '').trim();
  if (trimmed.length < minLen) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function clampStringArray(arr: string[], minLen: number, maxLen: number, fallbackItem: string): string[] {
  const cleaned = (Array.isArray(arr) ? arr : [])
    .map((s) => String(s || '').trim().slice(0, 300))
    .filter((s) => s.length > 0)
    .slice(0, maxLen);
  if (cleaned.length < minLen) {
    return [fallbackItem.slice(0, 300)];
  }
  return cleaned;
}

function sanitizeStages(stages: PlaybookStage[]): PlaybookStage[] {
  const defaults: PlaybookStage[] = [
    { stageNumber: 1, name: 'Hook / Rapport', tactic: 'Establishes initial contact and credibility.', examplePhrase: 'Hello, contacting you regarding an urgent account update.' },
    { stageNumber: 2, name: 'Trust / Authority', tactic: 'Cites institutional authority or insider status.', examplePhrase: 'I am calling from the verification compliance department.' },
    { stageNumber: 3, name: 'Fear / Greed Escalation', tactic: 'Introduces artificial deadline or threat.', examplePhrase: 'You must complete verification within 15 minutes.' },
    { stageNumber: 4, name: 'Extraction', tactic: 'Requests OTP, APK installation, or fund transfer.', examplePhrase: 'Please send the verification code or transfer immediately.' },
  ];
  return ([1, 2, 3, 4] as const).map((num, idx) => {
    const src = stages[idx] || defaults[idx];
    return {
      stageNumber: num,
      name: clampString(src.name, 2, 80, defaults[idx].name),
      tactic: clampString(src.tactic, 5, 300, defaults[idx].tactic),
      examplePhrase: clampString(src.examplePhrase, 5, 300, defaults[idx].examplePhrase),
    };
  });
}

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

// --- LocalStorage Fallback Helpers ---

function loadLocalPlaybooks(): ScamPlaybook[] {
  try {
    const raw = localStorage.getItem(LOCAL_PLAYBOOKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ScamPlaybook[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const now = new Date().toISOString();
  const seeded: ScamPlaybook[] = SEED_PLAYBOOKS.map((p) => ({
    ...p,
    ownerId: 'local_seed',
    createdAt: now,
    updatedAt: now,
  }));
  saveLocalPlaybooks(seeded);
  return seeded;
}

function saveLocalPlaybooks(playbooks: ScamPlaybook[]): void {
  try {
    localStorage.setItem(LOCAL_PLAYBOOKS_KEY, JSON.stringify(playbooks));
  } catch {
    // ignore storage errors
  }
}

function loadLocalScans(): ScanHistoryRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SCANS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ScanHistoryRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalScans(scans: ScanHistoryRecord[]): void {
  try {
    localStorage.setItem(LOCAL_SCANS_KEY, JSON.stringify(scans.slice(0, 30)));
  } catch {
    // ignore
  }
}

export function getDefaultImmunityProfile(ownerId = 'local_guest', displayName = 'Analyst'): ImmunityProfile {
  return {
    ownerId,
    displayName,
    immunityScore: 520,
    drillsCompleted: 0,
    scansCompleted: 0,
    trapsAvoided: 0,
    trapsTriggered: 0,
    vulnerabilityMetrics: {
      authorityResistance: 60,
      urgencyResistance: 55,
      reciprocityResistance: 65,
      isolationResistance: 58,
    },
    recentDrillIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function loadLocalImmunity(): ImmunityProfile {
  try {
    const raw = localStorage.getItem(LOCAL_IMMUNITY_KEY);
    if (raw) {
      return JSON.parse(raw) as ImmunityProfile;
    }
  } catch {
    // ignore
  }
  const initial = getDefaultImmunityProfile();
  saveLocalImmunity(initial);
  return initial;
}

function saveLocalImmunity(profile: ImmunityProfile): void {
  try {
    localStorage.setItem(LOCAL_IMMUNITY_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

// --- Core Collection APIs ---

export async function getPlaybooks(): Promise<{ playbooks: ScamPlaybook[]; source: 'firestore' | 'local' }> {
  const user = auth?.currentUser ?? null;
  if (!db || !user) {
    return { playbooks: loadLocalPlaybooks(), source: 'local' };
  }

  const path = 'scam_playbooks';
  try {
    const publicQuery = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(50),
    );
    const snap = await getDocs(publicQuery);
    const remotePlaybooks: ScamPlaybook[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId || ''),
        title: String(d.title || ''),
        category: d.category,
        region: String(d.region || 'APAC'),
        severity: d.severity,
        summary: String(d.summary || ''),
        psychologicalTriggers: Array.isArray(d.psychologicalTriggers) ? d.psychologicalTriggers : [],
        stages: Array.isArray(d.stages) ? d.stages : [],
        redFlags: Array.isArray(d.redFlags) ? d.redFlags : [],
        predictedNextMoves: Array.isArray(d.predictedNextMoves) ? d.predictedNextMoves : [],
        safeCounterScripts: Array.isArray(d.safeCounterScripts) ? d.safeCounterScripts : [],
        visibility: d.visibility === 'private' ? 'private' : 'public',
        isSeed: Boolean(d.isSeed),
        createdAt: formatTimestamp(d.createdAt),
        updatedAt: formatTimestamp(d.updatedAt),
      };
    });

    if (remotePlaybooks.length === 0) {
      // Return local curated baseline in UI until user seeds Firestore (or auto-seed call completes)
      return { playbooks: loadLocalPlaybooks(), source: 'firestore' };
    }

    // Sort: CRITICAL first, then title
    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
    remotePlaybooks.sort((a, b) => {
      const diff = (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3);
      return diff !== 0 ? diff : a.title.localeCompare(b.title);
    });

    return { playbooks: remotePlaybooks, source: 'firestore' };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function seedPlaybooksIfEmpty(
  forceSyncMissing = false,
): Promise<{ seededCount: number; totalCount: number; source: 'firestore' | 'local' }> {
  const user = auth?.currentUser ?? null;
  if (!db || !user || !user.emailVerified) {
    const local = loadLocalPlaybooks();
    return { seededCount: 0, totalCount: local.length, source: 'local' };
  }

  const path = 'scam_playbooks';
  try {
    const existingQuery = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(50),
    );
    const snap = await getDocs(existingQuery);
    const existingIds = new Set(snap.docs.map((d) => d.id));

    if (!forceSyncMissing && existingIds.size >= SEED_PLAYBOOKS.length) {
      return { seededCount: 0, totalCount: existingIds.size, source: 'firestore' };
    }

    let seededCount = 0;
    for (const seed of SEED_PLAYBOOKS) {
      if (existingIds.has(seed.id)) continue;
      const docId = sanitizeId(seed.id, 'pb');
      await setDoc(doc(db, path, docId), {
        ownerId: user.uid,
        title: clampString(seed.title, 3, 140, 'Scam Playbook'),
        category: seed.category,
        region: clampString(seed.region, 2, 64, 'Vietnam / APAC'),
        severity: seed.severity,
        summary: clampString(seed.summary, 10, 600, 'Social engineering playbook pattern.'),
        psychologicalTriggers: clampStringArray(seed.psychologicalTriggers, 1, 6, 'False Authority'),
        stages: sanitizeStages(seed.stages),
        redFlags: clampStringArray(seed.redFlags, 1, 8, 'Urgency pressure'),
        predictedNextMoves: clampStringArray(seed.predictedNextMoves, 1, 5, 'Request verification transfer'),
        safeCounterScripts: clampStringArray(seed.safeCounterScripts, 1, 4, 'Verify through official channel.'),
        visibility: 'public',
        isSeed: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      seededCount += 1;
    }

    return {
      seededCount,
      totalCount: existingIds.size + seededCount,
      source: 'firestore',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCustomPlaybook(input: NewPlaybookInput): Promise<ScamPlaybook> {
  const user = auth?.currentUser ?? null;
  const docId = sanitizeId(
    `pb_custom_${input.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 32)}_${Date.now().toString(36)}`,
    'pb_custom',
  );

  const sanitizedStages = sanitizeStages(input.stages);
  const payload = {
    ownerId: user?.uid || 'local_guest',
    title: clampString(input.title, 3, 140, 'Custom Threat Playbook'),
    category: input.category,
    region: clampString(input.region, 2, 64, 'APAC / SME'),
    severity: input.severity,
    summary: clampString(input.summary, 10, 600, 'Custom social engineering threat pattern.'),
    psychologicalTriggers: clampStringArray(input.psychologicalTriggers, 1, 6, 'False Authority'),
    stages: sanitizedStages,
    redFlags: clampStringArray(input.redFlags, 1, 8, 'Unusual request outside normal channel'),
    predictedNextMoves: clampStringArray(input.predictedNextMoves, 1, 5, 'Escalation to credential or wire request'),
    safeCounterScripts: clampStringArray(
      input.safeCounterScripts,
      1,
      4,
      'I will verify this request independently through our official directory.',
    ),
    visibility: input.visibility ?? 'public',
    isSeed: false,
  };

  if (!db || !user || !user.emailVerified) {
    const now = new Date().toISOString();
    const created: ScamPlaybook = {
      id: docId,
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    const existing = loadLocalPlaybooks();
    saveLocalPlaybooks([created, ...existing]);
    return created;
  }

  const path = `scam_playbooks/${docId}`;
  try {
    await setDoc(doc(db, 'scam_playbooks', docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return {
      id: docId,
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveScanHistory(
  record: Omit<ScanHistoryRecord, 'id' | 'ownerId' | 'createdAt'>,
): Promise<ScanHistoryRecord> {
  const user = auth?.currentUser ?? null;
  const scanId = sanitizeId(`scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, 'scan');

  const safeRecord = {
    ownerId: user?.uid || 'local_guest',
    inputPreview: clampString(record.inputPreview, 1, 500, 'Submitted conversation transcript'),
    inputType: record.inputType,
    riskScore: Math.max(0, Math.min(100, Math.round(Number(record.riskScore) || 0))),
    riskLevel: record.riskLevel,
    matchedPlaybookId: sanitizeId(record.matchedPlaybookId || 'unknown_pattern', 'unknown'),
    matchedPlaybookTitle: clampString(record.matchedPlaybookTitle, 2, 160, 'Unclassified Social Engineering'),
    activeStage: (Math.max(1, Math.min(4, Math.round(Number(record.activeStage) || 1))) as 1 | 2 | 3 | 4),
    psychologicalTriggers: (record.psychologicalTriggers || [])
      .map((t) => String(t).trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 8),
    summary: clampString(record.summary, 5, 1000, 'Social engineering analysis completed.'),
  };

  if (!db || !user || !user.emailVerified) {
    const saved: ScanHistoryRecord = {
      id: scanId,
      ...safeRecord,
      createdAt: new Date().toISOString(),
    };
    const prev = loadLocalScans();
    saveLocalScans([saved, ...prev]);
    return saved;
  }

  const path = `scan_history/${scanId}`;
  try {
    await setDoc(doc(db, 'scan_history', scanId), {
      ...safeRecord,
      createdAt: serverTimestamp(),
    });
    return {
      id: scanId,
      ...safeRecord,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getScanHistory(): Promise<ScanHistoryRecord[]> {
  const user = auth?.currentUser ?? null;
  if (!db || !user) {
    return loadLocalScans();
  }

  const path = 'scan_history';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(15),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        inputPreview: String(data.inputPreview || ''),
        inputType: data.inputType === 'screenshot' ? 'screenshot' : 'text',
        riskScore: Number(data.riskScore || 0),
        riskLevel: data.riskLevel || 'LOW',
        matchedPlaybookId: String(data.matchedPlaybookId || 'unknown_pattern'),
        matchedPlaybookTitle: String(data.matchedPlaybookTitle || 'Unknown'),
        activeStage: (Number(data.activeStage || 1) as 1 | 2 | 3 | 4),
        psychologicalTriggers: Array.isArray(data.psychologicalTriggers) ? data.psychologicalTriggers : [],
        summary: String(data.summary || ''),
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    // If composite index is still building on Enterprise/Standard Firestore, fallback to unordered scoped query
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where('ownerId', '==', user.uid),
          limit(15),
        );
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d): ScanHistoryRecord => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || ''),
              inputPreview: String(data.inputPreview || ''),
              inputType: data.inputType === 'screenshot' ? 'screenshot' : 'text',
              riskScore: Number(data.riskScore || 0),
              riskLevel: data.riskLevel || 'LOW',
              matchedPlaybookId: String(data.matchedPlaybookId || 'unknown_pattern'),
              matchedPlaybookTitle: String(data.matchedPlaybookTitle || 'Unknown'),
              activeStage: (Number(data.activeStage || 1) as 1 | 2 | 3 | 4),
              psychologicalTriggers: Array.isArray(data.psychologicalTriggers) ? data.psychologicalTriggers : [],
              summary: String(data.summary || ''),
              createdAt: formatTimestamp(data.createdAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getOrCreateImmunityProfile(): Promise<ImmunityProfile> {
  const user = auth?.currentUser ?? null;
  if (!db || !user || !user.emailVerified) {
    return loadLocalImmunity();
  }

  const path = `immunity_profiles/${user.uid}`;
  try {
    const docRef = doc(db, 'immunity_profiles', user.uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const d = snap.data();
      return {
        ownerId: String(d.ownerId || user.uid),
        displayName: String(d.displayName || user.displayName || 'Analyst'),
        immunityScore: Number(d.immunityScore ?? 520),
        drillsCompleted: Number(d.drillsCompleted ?? 0),
        scansCompleted: Number(d.scansCompleted ?? 0),
        trapsAvoided: Number(d.trapsAvoided ?? 0),
        trapsTriggered: Number(d.trapsTriggered ?? 0),
        vulnerabilityMetrics: {
          authorityResistance: Number(d.vulnerabilityMetrics?.authorityResistance ?? 60),
          urgencyResistance: Number(d.vulnerabilityMetrics?.urgencyResistance ?? 55),
          reciprocityResistance: Number(d.vulnerabilityMetrics?.reciprocityResistance ?? 65),
          isolationResistance: Number(d.vulnerabilityMetrics?.isolationResistance ?? 58),
        },
        recentDrillIds: Array.isArray(d.recentDrillIds) ? d.recentDrillIds : [],
        createdAt: formatTimestamp(d.createdAt),
        updatedAt: formatTimestamp(d.updatedAt),
      };
    }

    const base = getDefaultImmunityProfile(
      user.uid,
      clampString(user.displayName || 'Security Analyst', 1, 80, 'Security Analyst'),
    );
    await setDoc(docRef, {
      ownerId: user.uid,
      displayName: base.displayName,
      immunityScore: Math.round(base.immunityScore),
      drillsCompleted: 0,
      scansCompleted: 0,
      trapsAvoided: 0,
      trapsTriggered: 0,
      vulnerabilityMetrics: base.vulnerabilityMetrics,
      recentDrillIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return base;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateImmunityAfterScan(current: ImmunityProfile): Promise<ImmunityProfile> {
  const updated: ImmunityProfile = {
    ...current,
    immunityScore: Math.min(1000, Math.round(current.immunityScore + 8)),
    scansCompleted: Math.round(current.scansCompleted + 1),
    updatedAt: new Date().toISOString(),
  };

  const user = auth?.currentUser ?? null;
  if (!db || !user || !user.emailVerified) {
    saveLocalImmunity(updated);
    return updated;
  }

  const path = `immunity_profiles/${user.uid}`;
  try {
    await updateDoc(doc(db, 'immunity_profiles', user.uid), {
      displayName: clampString(updated.displayName, 1, 80, 'Security Analyst'),
      immunityScore: updated.immunityScore,
      drillsCompleted: Math.round(updated.drillsCompleted),
      scansCompleted: updated.scansCompleted,
      trapsAvoided: Math.round(updated.trapsAvoided),
      trapsTriggered: Math.round(updated.trapsTriggered),
      vulnerabilityMetrics: updated.vulnerabilityMetrics,
      recentDrillIds: updated.recentDrillIds.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateImmunityAfterDrill(
  current: ImmunityProfile,
  params: {
    playbookId: string;
    pointsEarned: number;
    avoidedCount: number;
    triggeredCount: number;
    metricAdjustments: Partial<VulnerabilityMetrics>;
  },
): Promise<ImmunityProfile> {
  const clampMetric = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const vm = current.vulnerabilityMetrics;

  const nextMetrics: VulnerabilityMetrics = {
    authorityResistance: clampMetric(vm.authorityResistance + (params.metricAdjustments.authorityResistance || 0)),
    urgencyResistance: clampMetric(vm.urgencyResistance + (params.metricAdjustments.urgencyResistance || 0)),
    reciprocityResistance: clampMetric(vm.reciprocityResistance + (params.metricAdjustments.reciprocityResistance || 0)),
    isolationResistance: clampMetric(vm.isolationResistance + (params.metricAdjustments.isolationResistance || 0)),
  };

  const nextRecent = [
    sanitizeId(params.playbookId, 'pb'),
    ...current.recentDrillIds.filter((id) => id !== params.playbookId),
  ].slice(0, 10);

  const updated: ImmunityProfile = {
    ...current,
    immunityScore: Math.max(0, Math.min(1000, Math.round(current.immunityScore + params.pointsEarned))),
    drillsCompleted: Math.round(current.drillsCompleted + 1),
    trapsAvoided: Math.round(current.trapsAvoided + params.avoidedCount),
    trapsTriggered: Math.round(current.trapsTriggered + params.triggeredCount),
    vulnerabilityMetrics: nextMetrics,
    recentDrillIds: nextRecent,
    updatedAt: new Date().toISOString(),
  };

  const user = auth?.currentUser ?? null;
  if (!db || !user || !user.emailVerified) {
    saveLocalImmunity(updated);
    return updated;
  }

  const path = `immunity_profiles/${user.uid}`;
  try {
    await updateDoc(doc(db, 'immunity_profiles', user.uid), {
      displayName: clampString(updated.displayName, 1, 80, 'Security Analyst'),
      immunityScore: updated.immunityScore,
      drillsCompleted: updated.drillsCompleted,
      scansCompleted: Math.round(updated.scansCompleted),
      trapsAvoided: updated.trapsAvoided,
      trapsTriggered: updated.trapsTriggered,
      vulnerabilityMetrics: updated.vulnerabilityMetrics,
      recentDrillIds: updated.recentDrillIds,
      updatedAt: serverTimestamp(),
    });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

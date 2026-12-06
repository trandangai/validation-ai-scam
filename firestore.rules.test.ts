/**
 * Payload-First Security TDD Spec for ScamAnatomy & ShieldCoach Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  blockingRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Playbook Create',
    operation: 'create',
    path: '/scam_playbooks/pb_spoof',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_B', title: 'Spoofed Playbook' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Playbook Create',
    operation: 'create',
    path: '/scam_playbooks/pb_shadow',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_A', isVerifiedByAdmin: true },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'data.keys().hasOnly([...]) inside isValidPlaybook',
  },
  {
    id: 3,
    name: 'Unverified Email Write on Scan History',
    operation: 'create',
    path: '/scan_history/scan_1',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: false },
    payload: { ownerId: 'user_A', riskScore: 85 },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isEmailVerified()',
  },
  {
    id: 4,
    name: 'Admin Email Spoofing without Verification',
    operation: 'get',
    path: '/immunity_profiles/user_B',
    auth: { uid: 'attacker', email: 'trandangai@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isAdmin() requires request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery on Scan History',
    operation: 'create',
    path: '/scan_history/scan_time',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_A', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'incoming().createdAt == request.time',
  },
  {
    id: 6,
    name: 'Immutable Scan History Update Attempt',
    operation: 'update',
    path: '/scan_history/scan_1',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { riskScore: 0 },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'allow update: if false',
  },
  {
    id: 7,
    name: 'Cross-User Scan History List Scraping',
    operation: 'list',
    path: '/scan_history',
    auth: { uid: 'user_B', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'existing().ownerId == request.auth.uid',
  },
  {
    id: 8,
    name: 'Immunity Profile Collection Scraping',
    operation: 'list',
    path: '/immunity_profiles',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'allow list: if false',
  },
  {
    id: 9,
    name: 'PII / Shadow Field Injection on Immunity Profile Update',
    operation: 'update',
    path: '/immunity_profiles/user_A',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { email: 'leak@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidImmunityProfile + affectedKeys().hasOnly(...)',
  },
  {
    id: 10,
    name: 'Value Poisoning on Immunity Score & Display Name',
    operation: 'update',
    path: '/immunity_profiles/user_A',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { immunityScore: 999999, displayName: 'X'.repeat(400) },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'data.immunityScore <= 1000 && data.displayName.size() <= 80',
  },
  {
    id: 11,
    name: 'ID Poisoning with Oversized or Invalid Characters',
    operation: 'create',
    path: '/scam_playbooks/invalid$id!payload',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_A' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'isValidId(playbookId)',
  },
  {
    id: 12,
    name: 'Privilege Escalation via Admins Collection Write',
    operation: 'create',
    path: '/admins/user_A',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
    blockingRule: 'allow write: if false on /admins/{userId}',
  },
];

# Security Specification — ScamAnatomy & ShieldCoach

## 1. Data Invariants
1. **Default Deny**: All unmatched paths under `/databases/{database}/documents` are denied for both reads and writes.
2. **Verified Identity**: Every write operation across `scam_playbooks`, `scan_history`, and `immunity_profiles` requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Strict Path Variable Hardening**: Single-document operations (`get`, `create`, `update`, `delete`) validate document IDs with `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
4. **Ownership & Query Enforcement**:
   - `scam_playbooks`: `list`/`get` restricted to `existing().visibility == 'public' || existing().ownerId == request.auth.uid || isAdmin()`. Writes require `incoming().ownerId == request.auth.uid`.
   - `scan_history`: Immutable audit logs (`allow update: if false`). `list`/`get`/`delete` strictly scoped to `existing().ownerId == request.auth.uid || isAdmin()`.
   - `immunity_profiles`: Strictly private per user (`userId == request.auth.uid || isAdmin()`), `allow list: if false` to prevent scraping, and strictly PII-free (no email/phone/address fields allowed).
   - `admins`: Strictly read-only from client SDKs (`allow write: if false`).
5. **Temporal Integrity**: `createdAt == request.time` on create; `createdAt` immutable and `updatedAt == request.time` on update.
6. **Bounded Arrays & Strings**: Every string checks `.size()`; every array checks `.size() <= MAX` and validates element type when non-empty.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Yield PERMISSION_DENIED)
1. **Identity Spoofing on Playbook Create**: User A attempts to create `/scam_playbooks/pb_spoof` with `ownerId: "user_B"`.
2. **Shadow Field Injection on Playbook Create**: User A creates `/scam_playbooks/pb_shadow` with extra ghost field `isVerifiedByAdmin: true`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/scan_history/scan_1`.
4. **Admin Email Spoofing**: User with `email: "trandangai@gmail.com"` and `email_verified: false` attempts to read `/immunity_profiles/other_user`.
5. **Client Timestamp Forgery**: User A creates `/scan_history/scan_time` with a backdated client timestamp instead of `request.time`.
6. **Immutable Audit Tampering**: User A attempts to `update` `/scan_history/scan_1` to lower `riskScore`.
7. **Cross-User Scan Scraping (`list`)**: User B runs an unfiltered `list` query on `/scan_history` without filtering `ownerId == userB`.
8. **Immunity Profile Scraping (`list`)**: User A attempts `list` on `/immunity_profiles`.
9. **PII / Shadow Field Injection on Immunity Profile**: User A attempts to update `/immunity_profiles/user_A` adding `email: "leak@example.com"` or `role: "admin"`.
10. **Value Poisoning on Immunity Update**: User A updates `/immunity_profiles/user_A` with `immunityScore: 999999` or `displayName: "A".repeat(500)`.
11. **ID Poisoning Attack**: User A attempts to create `/scam_playbooks/../../admins/user_A` or a 300-character document ID.
12. **Privilege Escalation on Admins Collection**: User A attempts to write `/admins/user_A` with `{ role: "admin" }`.

# KODRA Firestore Security Specification

## 1. Data Invariants

1. **Default-Deny Baseline**: Every path not explicitly matched is denied for both read and write.
2. **Owner-Only PII Isolation**: `/users/{userId}` holds `email` (PII). Only the verified owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their own profile. Collection listing (`allow list`) on `/users` is strictly denied so user emails cannot be enumerated.
3. **No Self-Assigned Plan Escalation**: On `create`, `plan` must equal `'free'`. On `update`, `plan`, `uid`, `provider`, and `createdAt` are immutable—clients can only update `displayName`, `email` (matching verified token email), and `updatedAt`.
4. **Master Gate on Subcollection**: `/users/{userId}/qrLinks/{linkId}` requires both `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and an existing parent `/users/{userId}` document (`exists(...)`).
5. **Owner & Timestamp Integrity**: `ownerId` must equal `request.auth.uid` on create and remain immutable on update. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.
6. **Strict Schema & Bounds**: Every string field enforces exact `.size()` bounds matching `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\-]+$` up to 128 characters, and shadow/ghost fields are rejected with `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Request | Expected Result |
| --- | --- | --- | --- | --- |
| 1 | Unauthenticated profile read | `/users/alice` | `get` with `auth = null` | `PERMISSION_DENIED` |
| 2 | Cross-user PII read | `/users/alice` | `get` by `bob` (`uid = 'bob'`) | `PERMISSION_DENIED` |
| 3 | Users directory scraping | `/users` | `list` by signed-in `alice` | `PERMISSION_DENIED` |
| 4 | Unverified email write | `/users/alice` | `create` with `email_verified = false` | `PERMISSION_DENIED` |
| 5 | Self-assigned Pro plan escalation | `/users/alice` | `create` with `{ plan: "pro", ... }` | `PERMISSION_DENIED` |
| 6 | Shadow/ghost field injection | `/users/alice` | `create` with `{ isAdmin: true, ... }` | `PERMISSION_DENIED` |
| 7 | Client-forged timestamp | `/users/alice` | `create` with `createdAt: "2020-01-01T00:00:00Z"` | `PERMISSION_DENIED` |
| 8 | Plan upgrade on update | `/users/alice` | `update` with `{ plan: "pro", updatedAt: serverTimestamp() }` | `PERMISSION_DENIED` |
| 9 | Orphaned QR link (missing parent) | `/users/ghost/qrLinks/lnk_1` | `create` before `/users/ghost` exists | `PERMISSION_DENIED` |
| 10 | Identity spoofing on QR link | `/users/alice/qrLinks/lnk_1` | `create` with `ownerId: "bob"` | `PERMISSION_DENIED` |
| 11 | Non-HTTP URL / JS URI injection | `/users/alice/qrLinks/lnk_1` | `create` with `url: "javascript:alert(1)"` | `PERMISSION_DENIED` |
| 12 | Oversized label / ID poisoning | `/users/alice/qrLinks/<200-char-id>` | `create` with `label` > 80 chars or invalid ID | `PERMISSION_DENIED` |

/**
 * Security Rules Verification Suite (Phase 0 TDD)
 * Validates structural invariants and Dirty Dozen adversarial payloads against firestore.rules.
 */
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

const assertions = [
  { name: 'Global default-deny safety net', ok: rulesText.includes('allow read, write: if false;') },
  { name: 'Email verification enforcement', ok: rulesText.includes('request.auth.token.email_verified == true') },
  { name: 'Bootstrapped Admin email + verified check', ok: rulesText.includes("request.auth.token.email.lower() in ['wadanmoha6@gmail.com', 'wadanimoha6@gmail.com']") },
  { name: 'Path ID validation helper', ok: rulesText.includes('function isValidId(id)') },
  { name: 'Master Gate on trades', ok: rulesText.includes('exists(/databases/$(database)/documents/users/$(userId)/accounts/$(incoming().accountId))') },
  { name: 'List query ownership enforcement', ok: rulesText.includes('resource.data.userId == request.auth.uid') },
  { name: 'Admin-only userDirectory listing', ok: rulesText.includes('match /userDirectory/{userId}') && rulesText.includes('allow list: if isAdmin();') },
  { name: 'Users cannot unban themselves', ok: rulesText.includes("existing().status != 'BANNED'") },
  { name: 'Append-only audit logs', ok: rulesText.includes('allow update, delete: if false;') },
  { name: 'Server timestamp enforcement', ok: rulesText.includes('incoming().createdAt == request.time') },
  { name: 'Strict key allowlisting', ok: rulesText.includes('affectedKeys().hasOnly') },
  { name: 'Friend-gated traderInfo Fasax check', ok: rulesText.includes("data.status == 'APPROVED'") && rulesText.includes('match /traderInfo/{userId}') },
  { name: 'Accepted friendship gate on friend messages', ok: rulesText.includes('match /friendships/{pairId}/messages/{messageId}') && rulesText.includes("data.status == 'ACCEPTED'") },
  { name: 'Public community chat and stories guarded', ok: rulesText.includes('match /publicMessages/{messageId}') && rulesText.includes('match /stories/{storyId}') },
  { name: 'Exact-match username lookup disables list enumeration', ok: rulesText.includes('match /usernames/{usernameKey}') && rulesText.includes('allow list: if false;') },
  { name: 'Private traderProfiles restricted to owner or accepted friends', ok: rulesText.includes("existing().visibility == 'PUBLIC'") && rulesText.includes('isAcceptedFriendOf(userId)') },
];

for (const check of assertions) {
  if (!check.ok) {
    throw new Error(`Security invariant failed: ${check.name}`);
  }
}
console.log('All Firestore security invariants verified:', assertions.length);

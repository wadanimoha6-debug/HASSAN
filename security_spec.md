# RISK RAZOR Security Specification

## 1. Data Invariants
1. Every document lives strictly inside `/users/{userId}/...` where `userId == request.auth.uid` and `request.auth.token.email_verified == true`.
2. Users cannot read, list, create, update, or delete any document belonging to another `userId`.
3. A `Trade` or `AccountTransaction` cannot be created unless its referenced `accountId` exists in `/users/{userId}/accounts/{accountId}`.
4. `userId` and `createdAt` are immutable once written; `createdAt` and `updatedAt` must equal `request.time`.
5. `AuditLog` entries are append-only (`create` allowed for owner; `update` and `delete` strictly denied).
6. All string fields, list fields, and image payloads have strict upper size bounds to prevent storage exhaustion.
7. Every write operation validates exact allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update) to block shadow fields.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-Tenant Profile Read**: User B attempts `get(/users/userA/private/profile)` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts to create a `TradingAccount` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Trade Create**: User A writes to `/users/userA/trades/t1` with `userId: "userB"` -> `PERMISSION_DENIED`.
4. **Orphaned Trade Account**: User A creates a trade referencing `accountId: "non_existent_acc"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Profile**: User A creates profile with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Shadow Update on Account**: User A updates account with `affectedKeys` containing `userId` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A creates a trade with `createdAt: Timestamp(2020-01-01)` != `request.time` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: User A writes to `/users/userA/trades/$$invalid!!id` or >128 chars -> `PERMISSION_DENIED`.
9. **Oversized Screenshot / String Exhaustion**: User A creates a trade with `notes` of 10,000 chars or `screenshotBefore` > 120KB -> `PERMISSION_DENIED`.
10. **Array Flood**: User A submits `ictTags` with 50 items (> 20 limit) or non-string element at index 0 -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: User A attempts `update` or `delete` on `/users/userA/auditLogs/log1` -> `PERMISSION_DENIED`.
12. **Blanket Collection List**: User B attempts `list` on `/users/userA/trades` -> `PERMISSION_DENIED`.

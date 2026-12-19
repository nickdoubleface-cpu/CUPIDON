# CUPIDON Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`rooms`, `messages`, `reports`, `transactions`) belongs strictly to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate**: No room, message, report, or transaction can be created unless the parent `/users/{userId}` document exists. No message can be created unless the parent `/users/{userId}/rooms/{roomId}` document exists.
3. **Immutable Identity & Timestamps**: `uid`, `ownerId`, `roomId`, and `createdAt` can never be mutated after creation. All `createdAt` and `updatedAt` timestamps must match `request.time`.
4. **No Shadow Fields**: Every `create` uses `keys().hasAll(...) && keys().hasOnly(...)` and every `update` uses named action branches with `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
5. **Bounded Credits & Ranges**: `credits >= 0 && credits <= 500000`, personality sliders `0 <= val <= 100`, `jealousyLevel` `0 <= val <= 100`, `avatarId` matches `^CUP-(0[0-9]{2}|100)$`.
6. **Immutable Ledger & Messages**: Messages and CreditTransactions are append-only (no `update` or `delete`).
7. **Zero Blanket Reads**: No `allow read: if isSignedIn()`. Every `list` checks `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read**: User B attempts `get(/users/userA)` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: User with `email_verified: false` attempts `create(/users/userA)` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: User A attempts `create(/users/userA)` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: User A attempts `create(/users/userA/rooms/..invalid$id!)` -> `PERMISSION_DENIED`.
5. **Owner Spoofing**: User A attempts `create(/users/userA/rooms/room1)` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
6. **Negative Credit Tampering**: User A attempts `update(/users/userA)` with `credits: -50` -> `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: User A attempts `create(/users/userA)` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: User A attempts `update(/users/userA)` changing `createdAt` or `uid` -> `PERMISSION_DENIED`.
9. **Orphan Message Write**: User A attempts `create(/users/userA/rooms/nonexistent/messages/m1)` -> `PERMISSION_DENIED`.
10. **Ledger Tampering**: User A attempts `update(/users/userA/transactions/tx1)` -> `PERMISSION_DENIED`.
11. **Oversized String DoW**: User A attempts `create` message with 5000-char `text` (>2000) -> `PERMISSION_DENIED`.
12. **Invalid Avatar Catalog ID**: User A attempts `update(/users/userA)` with `avatarId: "CUP-999"` -> `PERMISSION_DENIED`.

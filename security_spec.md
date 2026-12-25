# Kestrel Browser — Firestore Security Specification

## 1. Data Invariants
- All user data lives strictly inside `/users/{userId}/...` subcollections.
- Only the authenticated owner (`request.auth.uid == userId`) with a verified email (`request.auth.token.email_verified == true`) can write to their own subcollections; reads (`get`, `list`) require `request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid` on `list`.
- Every document enforces strict `hasAll` + `hasOnly` key allowlists on `create` and `affectedKeys().hasOnly(...)` on `update` to block shadow fields.
- Password vault documents (`vault`) only accept client-side encrypted ciphertext (`encryptedPassword` + `iv`), never plaintext password fields.
- `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` (or `visitedAt`) must equal `request.time`.
- All path IDs pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
- Default-deny catch-all closes every unmapped path, including `/test/connection`.

## 2. Adversarial Scenarios Verified by Rules
1. Unauthenticated read/write to `/users/{uid}/bookmarks/{id}` -> DENIED.
2. Cross-user read/list/write to another user's `/users/{otherUid}/vault/{id}` -> DENIED.
3. Unverified email account attempting write -> DENIED.
4. Shadow field injection (e.g. `isAdmin: true`) on bookmark/vault create -> DENIED.
5. Plaintext `password` field injected into `vault` document -> DENIED.
6. Spoofed `ownerId` mismatching `request.auth.uid` -> DENIED.
7. Mutating immutable `ownerId` or `createdAt` on update -> DENIED.
8. Client-spoofed timestamp (`createdAt != request.time`) -> DENIED.
9. Oversized string payload (> maxLength) into `content`, `url`, or `encryptedPassword` -> DENIED.
10. Invalid document ID containing special characters or > 128 chars -> DENIED.
11. Invalid enum value for `theme`, `searchEngine`, `category`, or `status` -> DENIED.
12. Unscoped read to unmapped collection `/admin/config` -> DENIED.

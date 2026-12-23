# Luna Lab Music — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`private`, `settings`, `history`, `pinned`) belongs solely to the verified Firebase user whose `uid` matches `userId` and `ownerId`.
2. **No Plaintext Navidrome Passwords**: `/users/{userId}/private/navidrome` stores only the Subsonic salted authentication token (`subsonicToken` hex MD5 digest) and `subsonicSalt`, never a raw password.
3. **Verified Identity**: All reads and writes to private user data require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt`, `updatedAt`, and `playedAt` must equal `request.time` on write.
5. **Bounded Sizes & Strict Keys**: Every string, number, enum, and path ID is constrained with exact bounds matching `firebase-blueprint.json`. Unknown/shadow fields are rejected on both `create` and `update`.
6. **Parent Gate**: Subcollection single-document writes require the parent `/users/{userId}` profile document to exist.
7. **Allowed Document IDs**: Configuration documents are pinned to expected IDs (`private/navidrome`, `settings/player`).

## 2. Dirty Dozen Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Cross-User Profile Read**: User B attempts `get /users/userA`.
2. **Identity Spoofing on Profile Create**: User A attempts `create /users/userA` with `uid: "userB"`.
3. **Unverified Email Spoof**: User with `email_verified: false` attempts `write /users/userA/private/navidrome`.
4. **Shadow Field Injection (Ghost Field)**: User A creates `/users/userA` with extra field `isAdmin: true`.
5. **Value Poisoning on Volume**: User A updates `/users/userA/settings/player` with `volume: 999` or `volume: "loud"`.
6. **ID Poisoning**: User A attempts `create /users/userA/history/<1500-char-invalid-id>`.
7. **Plaintext Password Smuggling**: User A writes `password: "secret123"` into `/users/userA/private/navidrome`.
8. **Backdated Timestamp Spoofing**: User A creates history entry with client-forged `playedAt` from 1999.
9. **Owner Reassignment Update**: User A updates `/users/userA/pinned/item1` changing `ownerId` to `"userB"`.
10. **Invalid Scheme Injection**: User A writes `serverUrl: "javascript:alert(1)"` into `/users/userA/private/navidrome`.
11. **Blanket Collection Listing**: User A attempts `list /users` or `list /users/userB/history`.
12. **Arbitrary Private Doc Creation**: User A creates `/users/userA/private/arbitraryDoc` instead of `navidrome`.

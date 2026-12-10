# WishCraft Firestore Security Specification

## 1. Data Invariants
1. A `User` document at `/users/{userId}` can only be read or created by the authenticated user whose `request.auth.uid == userId` (or an admin), must start with `status == 'active'`, and only an admin may modify `status`.
2. A `BirthdayCard` document at `/birthdayCards/{cardId}` must always have `ownerUid == request.auth.uid` on create, and `ownerUid` and `createdAt` are immutable on update.
3. Unpublished `BirthdayCard` documents (`published == false`) are private and strictly unreadable (`get` and `list`) by any user other than `ownerUid` or an admin.
4. Public visitors may only `get` or `list` `BirthdayCard` documents where `published == true`.
5. `photos` on `BirthdayCard` is strictly bounded (`size() <= 15`) and never contains raw binary payloads.
6. `passwordHash` is an `scrypt` hash string (`maxLength: 256`); plaintext passwords are never stored.
7. `ActivityLog` documents are append-only (`update` and `delete` denied), readable only by admins, and `actorUid` must equal `request.auth.uid` on creation.
8. Admin privileges are verified via `request.auth.token.email == 'brijbaba05@gmail.com' && request.auth.token.email_verified == true` or existence of `/admins/{request.auth.uid}`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of private draft card**: `get /birthdayCards/draft-1` without auth -> `PERMISSION_DENIED`.
2. **Unauthenticated list of all cards (including drafts)**: `list /birthdayCards` without `published == true` filter -> `PERMISSION_DENIED`.
3. **Cross-user card overwrite**: Authenticated user B attempts `update /birthdayCards/card-owned-by-A` -> `PERMISSION_DENIED`.
4. **Owner UID spoofing on create**: User A creates `/birthdayCards/new` with `ownerUid: "user-B"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost field injection**: User A updates `/birthdayCards/card-A` adding `isVerified: true` -> `PERMISSION_DENIED`.
6. **Self-promotion to suspended/admin on User create**: User A creates `/users/user-A` with `status: "suspended"` or `role: "admin"` -> `PERMISSION_DENIED`.
7. **Self-granting AdminMarker**: Non-admin user creates `/admins/{uid}` -> `PERMISSION_DENIED`.
8. **Email spoofing without `email_verified`**: User with `email: "brijbaba05@gmail.com"` and `email_verified: false` reads `/activityLogs` -> `PERMISSION_DENIED`.
9. **PII leak on `/users`**: Authenticated user B attempts `get /users/user-A` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Creating `/birthdayCards/../../../etc/passwd` or 500-char ID -> `PERMISSION_DENIED`.
11. **Array / Payload bloat**: Creating card with 50 photos or 20KB `recipientName` -> `PERMISSION_DENIED`.
12. **Client-forged timestamp**: Creating card with `createdAt` different from `request.time` -> `PERMISSION_DENIED`.

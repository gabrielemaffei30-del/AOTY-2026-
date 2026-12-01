# Security Specification & Payload TDD — Albo 2026

## 1. Data Invariants
1. **Admin-Only Publishing & Deletion**: Only a verified administrator (`gabrielemaffei30@gmail.com` or an entry in `/admins/{uid}`) can create or delete `/albums/{albumId}` documents.
2. **Atomic Vote Integrity & 3-Vote Cap**: A verified user can cast at most 1 vote per album (`/albums/{albumId}/votes/{uid}`) and at most 3 active votes total (`/userVotes/{uid}.votedAlbumIds.size() <= 3`), synchronized atomically with `albums/{albumId}.votesCount` via `existsAfter` / `getAfter`.
3. **Referential Comment Integrity**: Every comment in `/comments/{commentId}` must reference an existing album (`exists(/albums/$(albumId))`), bind `authorUid == request.auth.uid`, enforce length bounds (`author`: 2..40, `text`: 3..400, `rating`: null or int 1..5), and initialize `likesCount == 0`.
4. **Atomic Comment Likes**: Every like in `/comments/{commentId}/likes/{uid}` requires an existing parent comment and atomically updates `likesCount` via `getAfter` / `existsAfter`.
5. **PII & Role Isolation**: `/admins/{uid}` and `/userVotes/{uid}` are strictly restricted to the owning UID (and admins for `/admins`); no user email or private data is stored on public `/albums` or `/comments`.
6. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `createdAt`/`updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Non-admin album publish**: Regular verified user attempts `create` on `/albums/alb-1` -> `PERMISSION_DENIED`.
2. **Unverified email write**: User with `email_verified: false` (even matching admin email) attempts `create` on `/albums/alb-1` or `/comments/cmt-1` -> `PERMISSION_DENIED`.
3. **Ghost field injection (Shadow Update)**: Admin or user adds extra `isFeatured: true` key to `/albums/alb-1` or `/comments/cmt-1` -> `PERMISSION_DENIED` (`hasOnly` check).
4. **Identity spoofing on comment**: User A sets `authorUid: "user-B"` on `/comments/cmt-1` -> `PERMISSION_DENIED`.
5. **Orphan comment**: User posts comment with non-existent `albumId: "missing-album"` -> `PERMISSION_DENIED` (`exists()` check).
6. **Inflated vote counter without vote doc**: User updates `/albums/alb-1` `votesCount` directly without creating `/albums/alb-1/votes/{uid}` -> `PERMISSION_DENIED` (`existsAfter` check).
7. **Exceeding 3-vote cap**: User attempts to vote on a 4th album with `votedAlbumIds.size() == 4` in `/userVotes/{uid}` -> `PERMISSION_DENIED`.
8. **Mutating immutable fields on album update**: User attempts to change `title` or `createdByUid` during vote update -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['votesCount', 'updatedAt'])`).
9. **Client timestamp forgery**: User passes `createdAt` in the past instead of `request.time` -> `PERMISSION_DENIED`.
10. **Oversized ID poisoning**: Client tries creating `/comments/<200-char-id>` -> `PERMISSION_DENIED` (`isValidId` check).
11. **PII / Quota snooping**: User A tries reading `/userVotes/user-B` or `/admins/user-B` -> `PERMISSION_DENIED`.
12. **Blanket list query scraping**: Client queries `collection(db, 'userVotes')` without filtering by own `uid` -> `PERMISSION_DENIED`.

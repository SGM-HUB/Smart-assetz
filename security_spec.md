# SMART ASSETZ — Firestore Security Specification (Live Production v2)

## 1. Data Invariants
1. **Immutable User Identity & Anti-Escalation (`/users/{uid}`)**: Users may read and update only their own `users/{uid}` document. Non-admin users can NEVER modify `email`, `fullName`, `role`, `verificationStatus`, `emailOtpVerified`, or `status` after account creation, and can never create an account with `role == 'ADMIN'`.
2. **Server-Only OTP Challenges (`/email_otps/{uid}`)**: All client reads and writes to `email_otps` are denied (`allow read, write: if false`). Only the server Admin SDK hashes and verifies 6-digit OTP codes.
3. **Verification Gate Before Creation & Booking**: Only email-verified / OTP-verified accounts (`isAccountVerified`) may create listings, upload dossiers, or execute bookings.
4. **Shortlets-First Live Launch & 5-Image Floor**: Shortlet listings (`sector == 'shortlets'` / `category == 'SHORTLET'`) created or edited by hosts must supply at least 5 image URLs (`images.size() >= 5`) and enter with `status == 'PENDING_REVIEW'` and `verificationStatus == 'pending'`.
5. **Public Marketplace Boundary**: Unauthenticated or non-owner queries against `/listings/{listingId}` may only read `APPROVED` / `'verified'` listings. Pending or rejected listings are visible strictly to their `ownerId` or `isAdmin()`.
6. **Transactional Date Locking & Booking Visibility**: Verified guests may append to `bookedDateRanges` on an `APPROVED` listing during a transactional booking without altering any other listing fields. Bookings are readable by the guest (`ownerId`), the listing host (`hostId`), or `isAdmin()`.

## 2. Adversarial Payloads Rejected (PERMISSION_DENIED)
1. Editing `email` or `fullName` on `/users/{uid}` after signup.
2. Self-promoting `/users/{uid}.role` to `'ADMIN'` or `verificationStatus` to `'VERIFIED'`.
3. Reading or forging `/email_otps/{uid}` from the client SDK.
4. Submitting a Shortlet listing with fewer than 5 images.
5. Self-approving a listing (`status: 'APPROVED'` or `verificationStatus: 'verified'`) by a non-admin partner.
6. Reading pending/rejected listings owned by another partner.
7. Cross-user PII `list` on `/users`, `/partners`, or `/bookings`.
8. Altering `totalAmount` or `ownerId` on an existing booking.
9. Timestamp spoofing (`updatedAt != request.time`).

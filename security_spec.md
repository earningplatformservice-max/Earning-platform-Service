# Invest Pro Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every unknown path is denied by `match /{document=**} { allow read, write: if false; }`.
2. **Verified Identity**: All user writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner & Admin PII Isolation**: `/users/{userId}` holds `email`, `balance`, `investedPrincipal`, and `totalProfitEarned` and is readable (`get`) ONLY by `request.auth.uid == userId` or `isAdmin()`, and `list`able ONLY by `isAdmin()`.
4. **No Self-Assigned Balances or Roles**: User profile creation forces `balance == 0`, `investedPrincipal == 0`, `totalProfitEarned == 0`, and `uid == request.auth.uid`. Regular users cannot write to `/admins/{id}`, `/settings/platform`, or `/adminAccounts/{id}`.
5. **Terminal State Locking**: Requests in `/requests/{requestId}` start with `status == 'Pending'` and can only transition to `'Approved'` or `'Rejected'` once by `isAdmin()`. Once processed, no subsequent updates are allowed.
6. **Master Gate & Atomicity on Chat Messages**: Messages in `/chatThreads/{threadUserId}/messages/{messageId}` require parent `/chatThreads/$(threadUserId)` existence on read and `existsAfter(/databases/$(database)/documents/chatThreads/$(threadUserId))` on create.
7. **Temporal Integrity**: `createdAt`, `updatedAt`, `joinedAt`, `creditedAt`, and `processedAt` must equal `request.time`.
8. **Mathematically Bounded Daily Profit Accrual**: A user can only claim overdue 24h daily profit when `autoProfitEnabled == true`, `request.time >= existing().lastProfitAt + duration.value(24, 'h')`, `investedPrincipal` remains unchanged, `lastProfitAt == request.time`, and the matching `/profits/{profitId}` record atomically verifies `getAfter(.../users/$(uid)).data.lastProfitAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on User Create**: `{ uid: auth.uid, fullName: "Alice", ..., isAdmin: true }` -> Blocked by `keys().hasOnly(...)`.
2. **Self-Funded Balance on Signup**: `{ uid: auth.uid, ..., balance: 50000 }` -> Blocked by `data.balance == 0`.
3. **Email Spoofing Without Verification**: `request.auth.token.email == 'earningplatformservice@gmail.com'` with `email_verified: false` -> Blocked by `email_verified == true`.
4. **Cross-User PII Read (`get /users/otherUid`)**: Non-admin authenticated user reads another user's profile -> Blocked by `isOwner(userId) || isAdmin()`.
5. **User Collection Scraping (`list /users`)**: Non-admin user lists `/users` -> Blocked by `allow list: if isAdmin();`.
6. **Oversized ID Poisoning**: Creating `/requests/` with 500-char ID or invalid characters (`$bad!id`) -> Blocked by `isValidId()`.
7. **Self-Approval of Deposit Request**: User calls `updateDoc(/requests/req1, { status: 'Approved' })` -> Blocked because only `isAdmin()` can update `/requests/{requestId}`.
8. **Deposit Amount Out of Range**: User submits `{ type: 'Deposit', amount: 999999, ... }` -> Blocked by `amount >= 100 && amount <= 5000`.
9. **Withdrawal Exceeding Balance**: User with `balance: 500` submits `{ type: 'Withdrawal', amount: 1000, ... }` -> Blocked by `amount <= get(.../users/$(uid)).data.balance`.
10. **Terminal State Replay Attack**: Admin or user tries to re-update an already `'Approved'` request back to `'Pending'` -> Blocked by `existing().status == 'Pending'`.
11. **Backdated / Forged Timestamp**: User creates `/helpMessages/h1` with `createdAt: new Date(0)` -> Blocked by `incoming().createdAt == request.time`.
12. **Early Self-Profit Claim (< 24h)**: User attempts to credit daily profit before `existing().lastProfitAt + duration.value(24, 'h')` -> Blocked by temporal check.

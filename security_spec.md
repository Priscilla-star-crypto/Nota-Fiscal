# Security Specification & Red-Team Payloads — Emitente MEI Moderno

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection)**: Every document (`profile/mei`, `clients/{clientId}`, `catalog/{itemId}`, `invoices/{invoiceId}`, `das/{dasId}`, `auditLogs/{logId}`) lives under `/users/{userId}/...` and carries `ownerId == userId == request.auth.uid`. Verified email (`email_verified == true`) is mandatory for all reads and writes.
2. **No Shadow Fields**: Every collection uses `keys().hasAll(...) && keys().hasOnly(...)` on creation and `affectedKeys().hasOnly(...)` on update.
3. **Immutable Ownership, Creation Timestamps & Audit Logs**: `ownerId` and `createdAt` can never be changed after creation. All `createdAt`/`updatedAt` timestamps must match `request.time`. `auditLogs` forbid all updates (`allow update: if false`).
4. **Invoice State Machine & Terminal Locking**:
   - Allowed transitions: `draft` | `error` -> `draft` | `processing` | `authorized` | `error`; `processing` -> `authorized` | `error`; `authorized` -> `cancelled` (with mandatory `cancelamentoMotivo.size() >= 5`).
   - Terminal lock: Once `status == 'cancelled'`, NO further updates are allowed; `authorized` and `cancelled` invoices cannot be deleted (`allow delete` restricted to `draft` and `error`) to preserve 5-year legal XML retention.
   - Numeric integrity: `valorServicos > 0`, `valorLiquido >= 0`, `aliquotaIss >= 0 && aliquotaIss <= 5`.
5. **Path Variable Hardening**: All document IDs (`userId`, `clientId`, `itemId`, `invoiceId`, `dasId`, `logId`) are validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars) on `get`, `create`, `update`, `delete`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get` on `/users/userA/invoices/inv1`.
2. **Cross-Tenant Create Spoof**: User B creates `/users/userA/clients/c1` with `ownerId: "userB"`.
3. **OwnerId Hijack**: User A creates `/users/userA/invoices/inv1` with `ownerId: "userB"`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` creates a client.
5. **Shadow Field Injection**: User A creates a client with extra field `isAdmin: true`.
6. **Cancelled Invoice Resurrection**: User A attempts to update an invoice where `existing.status == 'cancelled'` back to `'authorized'`.
7. **Cancellation Without Reason**: User A updates an `'authorized'` invoice to `'cancelled'` with `cancelamentoMotivo: ""`.
8. **Negative Monetary Value**: User A creates an invoice with `valorServicos: -500`.
9. **Client-Forged Timestamp**: User A creates an invoice with `createdAt` set to a past client date instead of `request.time`.
10. **Immutable CreatedAt Tampering**: User A updates a client and alters `createdAt`.
11. **Oversized String DoS**: User A creates an invoice with `discriminacao` exceeding 2000 characters.
12. **Malicious Path ID Poisoning**: User A attempts to create `/users/userA/clients/bad$id..with..chars`.

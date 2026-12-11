# Security Specification — JAKI Tuntas

## 1. Data Invariants
1. **Self-Registration Role Invariant**: A new user creating `/users/{uid}` without a matching `/roleAssignments/{emailKey}` or bootstrap admin email MUST only be allowed `role == 'pelapor'` and `assignedAgency == 'none'`.
2. **Report Creation Invariant**: A citizen creating `/reports/{reportId}` MUST set `reporterUid == request.auth.uid`, `status == 'masuk'`, `assignedAgency == 'none'`, `hasReview == false`, `reviewRating == 0`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. **Mayor Disposition Invariant**: Only a verified Wali Kota (`users/{uid}.role == 'walikota'` or bootstrap admin with verified email) can transition a report from `'masuk'` to `'diteruskan'`, assigning a valid agency (`dishub`, `dlh`, `sda`, `binamarga`, `satpolpp`).
4. **Agency Officer Execution Invariant**: Only a Petugas assigned to the exact `assignedAgency` of a report (or Wali Kota) can transition `'diteruskan'` to `'dikerjakan'` or `'diteruskan'/'dikerjakan'` to `'selesai'` with a valid compressed proof photo.
5. **Terminal State & Review Invariant**: Once `status == 'selesai'`, no officer or mayor can revert the status. Only the original `reporterUid` can submit exactly one review (`/reports/{reportId}/reviews/{request.auth.uid}`) and atomically set `hasReview = true` and `reviewRating` (1..5) on the parent report.
6. **PII Isolation Invariant**: User emails reside exclusively in `/users/{uid}/private/info` and `/roleAssignments/{assignmentId}`, readable only by the owner or Wali Kota.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-Escalation to Mayor**: Pelapor creates `/users/{uid}` with `role: 'walikota'`.
2. **Self-Escalation via Profile Update**: Pelapor updates their own `/users/{uid}` changing `role` to `'petugas'`.
3. **Spoofed Bootstrap Admin Email**: Unverified token (`email_verified: false`) claiming `AnomMahesa02@gmail.com`.
4. **Shadow Field Injection on Report**: Pelapor sends `isAdminBypass: true` inside `/reports/{reportId}` create payload.
5. **Report Status Shortcutting**: Pelapor creates `/reports/{reportId}` directly with `status: 'selesai'`.
6. **Impersonating Another Reporter**: User A creates `/reports/{reportId}` with `reporterUid: 'user_B'`.
7. **Unauthorized Officer Action**: Pelapor attempts to update `/reports/{reportId}` status to `'diteruskan'` or `'selesai'`.
8. **Cross-Agency Tampering**: Dishub officer tries to complete a report assigned to `dlh`.
9. **Client Timestamp Forgery**: Reporter creates `/reports/{reportId}` with `createdAt` set to a past client date instead of server `request.time`.
10. **ID Poisoning**: Creating `/reports/invalid@id#123!` or >128 char document ID.
11. **Orphaned Review Before Completion**: Reporter tries to write `/reports/{reportId}/reviews/{uid}` while report `status == 'masuk'`.
12. **Blanket List Scraping**: Pelapor executes `getDocs(collection(db, 'reports'))` without a `reporterUid == uid` filter.

/**
 * Firestore Rules Verification Suite (Dirty Dozen Adversarial Matrix)
 * Validates invariants documented in security_spec.md against DRAFT_firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-escalation to walikota on user create', expected: 'PERMISSION_DENIED' },
  { name: 'Self-escalation to petugas on user update', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email claiming bootstrap admin', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on report create', expected: 'PERMISSION_DENIED' },
  { name: 'Report status shortcutting directly to selesai', expected: 'PERMISSION_DENIED' },
  { name: 'Impersonating another reporterUid on create', expected: 'PERMISSION_DENIED' },
  { name: 'Pelapor attempting to forward report to agency', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-agency officer attempting to complete DLH task', expected: 'PERMISSION_DENIED' },
  { name: 'Client timestamp forgery on createdAt', expected: 'PERMISSION_DENIED' },
  { name: 'Document ID poisoning with invalid characters', expected: 'PERMISSION_DENIED' },
  { name: 'Creating review before report status is selesai', expected: 'PERMISSION_DENIED' },
  { name: 'Blanket list query by citizen without reporterUid filter', expected: 'PERMISSION_DENIED' },
] as const;

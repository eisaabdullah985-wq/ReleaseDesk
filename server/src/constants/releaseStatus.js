export const RELEASE_STATUS = Object.freeze({
  PENDING: 'pending',
  IN_STAGING: 'in_staging',
  STAGING_PASSED: 'staging_passed',
  FAILED: 'failed',
  IN_PRODUCTION: 'in_production',
  SUPERSEDED: 'superseded',
  ROLLED_BACK: 'rolled_back',
});

export const ALL_RELEASE_STATUSES = Object.freeze(Object.values(RELEASE_STATUS));

// Transitions allowed through PATCH /api/releases/:id/status
// `superseded` and `rolled_back` are intentionally excluded here:
// they are only created internally during production promotion or rollback.
export const ALLOWED_MANUAL_TRANSITIONS = Object.freeze({
  [RELEASE_STATUS.PENDING]: Object.freeze([RELEASE_STATUS.IN_STAGING]),
  [RELEASE_STATUS.IN_STAGING]: Object.freeze([
    RELEASE_STATUS.STAGING_PASSED,
    RELEASE_STATUS.FAILED,
  ]),
  [RELEASE_STATUS.STAGING_PASSED]: Object.freeze([RELEASE_STATUS.IN_PRODUCTION]),
  [RELEASE_STATUS.FAILED]: Object.freeze([]),
  [RELEASE_STATUS.IN_PRODUCTION]: Object.freeze([]),
  [RELEASE_STATUS.SUPERSEDED]: Object.freeze([]),
  [RELEASE_STATUS.ROLLED_BACK]: Object.freeze([]),
});

export const MANUAL_TARGET_STATUSES = Object.freeze([
  RELEASE_STATUS.IN_STAGING,
  RELEASE_STATUS.STAGING_PASSED,
  RELEASE_STATUS.FAILED,
  RELEASE_STATUS.IN_PRODUCTION,
]);

export function canManuallyTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_MANUAL_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export function getAllowedActions(status) {
  return {
    transitions: ALLOWED_MANUAL_TRANSITIONS[status] || [],
    canRollback: status === RELEASE_STATUS.IN_PRODUCTION,
  };
}

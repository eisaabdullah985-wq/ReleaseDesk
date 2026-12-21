export const STATUS_META = {
  pending: {
    label: 'Pending',
    className: 'badge badge-pending',
    actionLabel: null,
  },
  in_staging: {
    label: 'In Staging',
    className: 'badge badge-staging',
    actionLabel: 'Move to Staging',
  },
  staging_passed: {
    label: 'Staging Passed',
    className: 'badge badge-passed',
    actionLabel: 'Mark Staging Passed',
  },
  failed: {
    label: 'Failed',
    className: 'badge badge-failed',
    actionLabel: 'Mark Failed',
    buttonVariant: 'btn-danger-outline',
  },
  in_production: {
    label: 'In Production',
    className: 'badge badge-production',
    actionLabel: 'Promote to Production',
    buttonVariant: 'btn-success',
  },
  superseded: {
    label: 'Superseded',
    className: 'badge badge-superseded',
    actionLabel: null,
  },
  rolled_back: {
    label: 'Rolled Back',
    className: 'badge badge-rolled-back',
    actionLabel: null,
  },
};

export function getStatusLabel(status) {
  return STATUS_META[status]?.label || status;
}

export function getStatusClass(status) {
  return STATUS_META[status]?.className || 'badge';
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

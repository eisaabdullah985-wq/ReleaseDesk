const BTN_BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

export const BUTTON_VARIANTS = {
  primary: `${BTN_BASE} border-transparent bg-indigo-600 text-white hover:bg-indigo-700`,
  success: `${BTN_BASE} border-transparent bg-emerald-600 text-white hover:bg-emerald-700`,
  secondary: `${BTN_BASE} border-slate-200 bg-white text-slate-900 hover:bg-slate-100`,
  danger: `${BTN_BASE} border-transparent bg-red-600 text-white hover:bg-red-700`,
  dangerOutline: `${BTN_BASE} border-red-200 bg-white text-red-600 hover:bg-red-50`,
};

export const STATUS_META = {
  pending: {
    label: 'Pending',
    className:
      'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-slate-600 ring-1 ring-inset ring-slate-200',
    actionLabel: null,
    buttonVariant: 'secondary',
  },
  in_staging: {
    label: 'In Staging',
    className:
      'inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-amber-800 ring-1 ring-inset ring-amber-200',
    actionLabel: 'Move to Staging',
    buttonVariant: 'secondary',
  },
  staging_passed: {
    label: 'Staging Passed',
    className:
      'inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-blue-800 ring-1 ring-inset ring-blue-200',
    actionLabel: 'Mark Staging Passed',
    buttonVariant: 'primary',
  },
  failed: {
    label: 'Failed',
    className:
      'inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-red-800 ring-1 ring-inset ring-red-200',
    actionLabel: 'Mark Failed',
    buttonVariant: 'dangerOutline',
  },
  in_production: {
    label: 'In Production',
    className:
      'inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-emerald-800 ring-1 ring-inset ring-emerald-200',
    actionLabel: 'Promote to Production',
    buttonVariant: 'success',
  },
  superseded: {
    label: 'Superseded',
    className:
      'inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-slate-700',
    actionLabel: null,
    buttonVariant: 'secondary',
  },
  rolled_back: {
    label: 'Rolled Back',
    className:
      'inline-flex items-center rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-orange-800 ring-1 ring-inset ring-orange-200',
    actionLabel: null,
    buttonVariant: 'secondary',
  },
};

export function getStatusLabel(status) {
  return STATUS_META[status]?.label || status;
}

export function getStatusClass(status) {
  return (
    STATUS_META[status]?.className ||
    'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700'
  );
}

export function getButtonClass(variant = 'secondary', size = 'md') {
  const base = BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.secondary;
  const padding = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  return `${base} ${padding}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

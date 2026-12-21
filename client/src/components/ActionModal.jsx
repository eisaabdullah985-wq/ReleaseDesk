import { useEffect, useState } from 'react';
import { getButtonClass } from '../constants/releaseStatus.js';

export function ActionModal({ action, onClose, onConfirm, submitting }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (action) {
      setNote('');
      setError('');
    }
  }, [action]);

  if (!action) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await onConfirm(note.trim());
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/45 p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-modal-title"
    >
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="action-modal-title" className="text-lg font-semibold text-slate-900">
            {action.title}
          </h2>
          <button
            type="button"
            className="rounded-md px-1.5 text-2xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <p className="text-sm text-slate-600">{action.description}</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            <span>Note (optional)</span>
            <textarea
              rows={3}
              maxLength={500}
              placeholder={action.placeholder || 'Add context for the audit timeline...'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
            />
          </label>

          <div className="mt-1 flex justify-end gap-2.5">
            <button
              type="button"
              className={getButtonClass('secondary')}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={getButtonClass(action.confirmVariant || 'primary')}
              disabled={submitting}
            >
              {submitting ? 'Updating...' : action.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

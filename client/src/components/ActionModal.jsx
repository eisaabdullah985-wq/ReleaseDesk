import { useEffect, useState } from 'react';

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
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="action-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="action-modal-title">{action.title}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <p className="muted">{action.description}</p>

        <form onSubmit={handleSubmit} className="stack-md">
          {error && <div className="alert alert-error">{error}</div>}

          <label className="field">
            <span>Note (optional)</span>
            <textarea
              rows={3}
              maxLength={500}
              placeholder={action.placeholder || 'Add context for the audit timeline...'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className={`btn ${action.confirmClass || 'btn-primary'}`}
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

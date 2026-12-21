import { useEffect, useState } from 'react';

export function ReleaseModal({ isOpen, serviceName, onClose, onSubmit, submitting }) {
  const [version, setVersion] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setVersion('');
      setNotes('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await onSubmit({ version: version.trim(), notes: notes.trim() });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="release-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="release-modal-title">New release for {serviceName}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <p className="muted small">
          New releases always start in <strong>Pending</strong> and must pass staging before production.
        </p>

        <form onSubmit={handleSubmit} className="stack-md">
          {error && <div className="alert alert-error">{error}</div>}

          <label className="field">
            <span>Version *</span>
            <input
              type="text"
              required
              placeholder="e.g. v1.2.0"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Release notes</span>
            <textarea
              rows={4}
              maxLength={2000}
              placeholder="Summary of changes, risks, or migration steps..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create release'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

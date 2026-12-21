import { useEffect, useState } from 'react';

export function ServiceModal({ isOpen, initialService, onClose, onSubmit, submitting }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialService?.name || '');
      setDescription(initialService?.description || '');
      setRepoUrl(initialService?.repoUrl || '');
      setError('');
    }
  }, [isOpen, initialService]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await onSubmit({ name: name.trim(), description: description.trim(), repoUrl: repoUrl.trim() });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="service-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="service-modal-title">{initialService ? 'Edit service' : 'Add service'}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-md">
          {error && <div className="alert alert-error">{error}</div>}

          <label className="field">
            <span>Service name *</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder="e.g. payments-api"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Description</span>
            <textarea
              rows={3}
              maxLength={500}
              placeholder="What does this service do?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Repository URL</span>
            <input
              type="url"
              placeholder="https://github.com/org/payments-api"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : initialService ? 'Save changes' : 'Create service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

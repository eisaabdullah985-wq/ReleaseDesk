import { useEffect, useState } from 'react';
import { getButtonClass } from '../constants/releaseStatus.js';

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
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/45 p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-modal-title"
    >
      <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="service-modal-title" className="text-lg font-semibold text-slate-900">
            {initialService ? 'Edit service' : 'Add service'}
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            <span>Service name *</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder="e.g. payments-api"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            <span>Description</span>
            <textarea
              rows={3}
              maxLength={500}
              placeholder="What does this service do?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            <span>Repository URL</span>
            <input
              type="url"
              placeholder="https://github.com/org/payments-api"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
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
            <button type="submit" className={getButtonClass('primary')} disabled={submitting}>
              {submitting ? 'Saving...' : initialService ? 'Save changes' : 'Create service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { getButtonClass } from '../constants/releaseStatus.js';

export function ReleaseModal({ isOpen, serviceName, onClose, onSubmit, submitting }) {
  const [version, setVersion] = useState('');
  const [notes, setNotes] = useState('');
  const [gitBranch, setGitBranch] = useState('');
  const [commitHash, setCommitHash] = useState('');
  const [pushedToGit, setPushedToGit] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setVersion('');
      setNotes('');
      setGitBranch('');
      setCommitHash('');
      setPushedToGit(false);
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await onSubmit({
        version: version.trim(),
        notes: notes.trim(),
        gitBranch: gitBranch.trim(),
        commitHash: commitHash.trim(),
        pushedToGit,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/45 p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="release-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="release-modal-title" className="text-lg font-semibold text-slate-900">
            New release for {serviceName}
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

        <p className="text-sm text-slate-500">
          New releases start in <strong className="text-slate-700">Pending</strong>. A release
          cannot be promoted to production until its Git branch is recorded and marked pushed.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            <span>Version *</span>
            <input
              type="text"
              required
              placeholder="e.g. v1.2.0"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              <span>Git branch</span>
              <input
                type="text"
                maxLength={120}
                placeholder="e.g. release/v1.2.0"
                value={gitBranch}
                onChange={(e) => setGitBranch(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              <span>Commit SHA (optional)</span>
              <input
                type="text"
                maxLength={40}
                placeholder="e.g. a1b2c3d"
                value={commitHash}
                onChange={(e) => setCommitHash(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={pushedToGit}
              onChange={(e) => setPushedToGit(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            />
            <span>
              <strong className="font-medium text-slate-900">Code is pushed to Git</strong>
              <span className="block text-xs text-slate-500">
                Required before promoting to production so no unpushed builds reach the server.
              </span>
            </span>
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            <span>Release notes</span>
            <textarea
              rows={3}
              maxLength={2000}
              placeholder="Summary of changes, risks, or migration steps..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
              {submitting ? 'Creating...' : 'Create release'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

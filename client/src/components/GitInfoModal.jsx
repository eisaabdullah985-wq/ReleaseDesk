import { useEffect, useState } from 'react';
import { getButtonClass } from '../constants/releaseStatus.js';

export function GitInfoModal({ release, onClose, onSubmit, submitting }) {
  const [gitBranch, setGitBranch] = useState('');
  const [commitHash, setCommitHash] = useState('');
  const [pushedToGit, setPushedToGit] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (release) {
      setGitBranch(release.gitBranch || `release/${release.version}`);
      setCommitHash(release.commitHash || '');
      setPushedToGit(Boolean(release.pushedToGit));
      setError('');
    }
  }, [release]);

  if (!release) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await onSubmit({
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
      aria-labelledby="git-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="flex w-full max-w-lg flex-col gap-4 rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="git-modal-title" className="text-lg font-semibold text-slate-900">
            Update Git info — <span className="font-mono">{release.version}</span>
          </h2>
          <button
            type="button"
            className="rounded-md px-1.5 text-2xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <p className="text-sm text-slate-500">
          Record the branch and commit pushed to Git. Changes are logged in the release timeline.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              <span>Git branch *</span>
              <input
                type="text"
                required
                maxLength={120}
                placeholder={`e.g. release/${release.version}`}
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
                placeholder="e.g. 4a91f2c"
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
              <strong className="font-medium text-slate-900">
                Confirm this exact source code is pushed to Git
              </strong>
              <span className="block text-xs text-slate-500">
                Required before promoting this release to production.
              </span>
            </span>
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
              {submitting ? 'Saving...' : 'Save Git info'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

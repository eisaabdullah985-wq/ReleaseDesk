import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { releasesApi } from '../api/client.js';
import { ActionModal } from '../components/ActionModal.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { GitStatusBadge } from '../components/GitStatusBadge.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import {
  STATUS_META,
  formatDateTime,
  getButtonClass,
  getStatusLabel,
} from '../constants/releaseStatus.js';

export function ReleaseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [release, setRelease] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [updating, setUpdating] = useState(false);

  // Git traceability editor state
  const [editingGit, setEditingGit] = useState(false);
  const [gitBranch, setGitBranch] = useState('');
  const [commitHash, setCommitHash] = useState('');
  const [pushedToGit, setPushedToGit] = useState(false);
  const [savingGit, setSavingGit] = useState(false);
  const [gitError, setGitError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadRelease = useCallback(async () => {
    setError('');
    try {
      const data = await releasesApi.get(id);
      setRelease(data.release);
      setGitBranch(data.release.gitBranch || `release/${data.release.version}`);
      setCommitHash(data.release.commitHash || '');
      setPushedToGit(Boolean(data.release.pushedToGit));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRelease();
  }, [loadRelease]);

  function openTransitionAction(nextStatus) {
    const meta = STATUS_META[nextStatus];
    setPendingAction({
      type: 'transition',
      nextStatus,
      title: `${meta.actionLabel} — ${release.version}`,
      description:
        nextStatus === 'in_production'
          ? !release.gitBranch || !release.pushedToGit
            ? `Heads up: ${release.version} is missing a Git branch or pushed-to-Git confirmation. Update Git Traceability below before promoting.`
            : 'Promoting to production will automatically mark any current production release as Superseded.'
          : `Move ${release.version} to "${meta.label}".`,
      confirmLabel: meta.actionLabel,
      confirmVariant: meta.buttonVariant || 'primary',
    });
  }

  function openRollbackAction() {
    setPendingAction({
      type: 'rollback',
      title: `Roll back ${release.version}`,
      description: release.replacesRelease
        ? `This marks ${release.version} as Rolled Back and restores ${release.replacesRelease.version} to Production.`
        : 'This marks the release as Rolled Back. No previous production release is linked to restore.',
      confirmLabel: 'Confirm rollback',
      confirmVariant: 'danger',
      placeholder: 'Why is this release being rolled back?',
    });
  }

  async function handleConfirmAction(note) {
    if (!pendingAction) return;
    setUpdating(true);
    setFeedback('');
    try {
      if (pendingAction.type === 'rollback') {
        const res = await releasesApi.rollback(release.id, { note });
        setFeedback(
          res.restoredRelease
            ? `Rolled back ${release.version}. ${res.restoredRelease.version} is live again.`
            : `Rolled back ${release.version}. Production is now empty.`
        );
      } else {
        await releasesApi.updateStatus(release.id, {
          status: pendingAction.nextStatus,
          note,
        });
        setFeedback(`Updated status to ${getStatusLabel(pendingAction.nextStatus)}.`);
      }
      setPendingAction(null);
      await loadRelease();
    } finally {
      setUpdating(false);
    }
  }

  async function handleSaveGitInfo(e) {
    e.preventDefault();
    setGitError('');
    setFeedback('');
    setSavingGit(true);
    try {
      await releasesApi.updateGitInfo(release.id, {
        gitBranch: gitBranch.trim(),
        commitHash: commitHash.trim(),
        pushedToGit,
      });
      setEditingGit(false);
      setFeedback('Git traceability details updated and logged to the timeline.');
      await loadRelease();
    } catch (err) {
      setGitError(err.message);
    } finally {
      setSavingGit(false);
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await releasesApi.remove(release.id);
      navigate(`/services/${release.serviceId}`, { replace: true });
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <div
          className="h-7 w-7 animate-spin rounded-full border-[3px] border-slate-200 border-t-indigo-600"
          aria-label="Loading release details"
        />
        <p className="text-sm text-slate-500">Loading release...</p>
      </div>
    );
  }

  if (!release) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
        <h2 className="text-lg font-semibold text-slate-900">Release not found</h2>
        <p className="text-sm text-slate-500">
          {error || 'This release may have been deleted or belongs to another account.'}
        </p>
        <Link to="/" className={getButtonClass('secondary')}>
          Back to dashboard
        </Link>
      </div>
    );
  }

  const transitions = release.allowedActions?.transitions || [];
  const canRollback = Boolean(release.allowedActions?.canRollback);
  const canEditGit =
    release.status !== 'failed' &&
    release.status !== 'rolled_back' &&
    release.status !== 'superseded';
  const canDelete = release.status === 'pending';
  const missingGitForProd =
    release.status === 'staging_passed' && (!release.gitBranch || !release.pushedToGit);
  const history = [...(release.history || [])].reverse();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Link
            to={`/services/${release.serviceId}`}
            className="text-sm text-slate-500 hover:text-indigo-600 hover:underline"
          >
            ← Back to {release.service?.name || 'service'}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold text-slate-900">{release.version}</h1>
            <StatusBadge status={release.status} />
          </div>
          <p className="text-xs text-slate-500">
            Created {formatDateTime(release.createdAt)} · Last updated{' '}
            {formatDateTime(release.updatedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {transitions.map((nextStatus) => (
            <button
              key={nextStatus}
              type="button"
              className={getButtonClass(STATUS_META[nextStatus]?.buttonVariant || 'primary')}
              onClick={() => openTransitionAction(nextStatus)}
            >
              {STATUS_META[nextStatus]?.actionLabel || nextStatus}
            </button>
          ))}
          {canRollback && (
            <button
              type="button"
              className={getButtonClass('dangerOutline')}
              onClick={openRollbackAction}
            >
              Roll back
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className={getButtonClass('dangerOutline')}
              onClick={() => {
                setDeleteError('');
                setDeleteOpen(true);
              }}
            >
              Delete release
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {missingGitForProd && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Action required before production:</strong> record the Git branch and confirm
          this code is pushed to Git below. ReleaseDesk blocks promoting unpushed builds to prevent
          live/source drift.
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold text-slate-900">Git traceability</h2>
            <GitStatusBadge
              gitBranch={release.gitBranch}
              commitHash={release.commitHash}
              pushedToGit={release.pushedToGit}
            />
          </div>
          {canEditGit && !editingGit && (
            <button
              type="button"
              className={getButtonClass('secondary', 'sm')}
              onClick={() => {
                setGitError('');
                setEditingGit(true);
              }}
            >
              Edit Git info
            </button>
          )}
        </div>

        {editingGit ? (
          <form onSubmit={handleSaveGitInfo} className="flex flex-col gap-3 pt-1">
            {gitError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-800">
                {gitError}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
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

              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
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

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={pushedToGit}
                onChange={(e) => setPushedToGit(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              />
              <span>Confirm this exact source code is pushed to Git</span>
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={getButtonClass('secondary', 'sm')}
                onClick={() => {
                  setEditingGit(false);
                  setGitBranch(release.gitBranch || `release/${release.version}`);
                  setCommitHash(release.commitHash || '');
                  setPushedToGit(Boolean(release.pushedToGit));
                }}
                disabled={savingGit}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={getButtonClass('primary', 'sm')}
                disabled={savingGit}
              >
                {savingGit ? 'Saving...' : 'Save Git info'}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Branch
              </span>
              <span className="font-mono text-sm font-medium text-slate-900">
                {release.gitBranch || 'Not recorded'}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Commit SHA
              </span>
              <span className="font-mono text-sm font-medium text-slate-900">
                {release.commitHash || 'Not recorded'}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Pushed to Git
              </span>
              <span
                className={`text-sm font-semibold ${release.pushedToGit ? 'text-emerald-700' : 'text-amber-700'}`}
              >
                {release.pushedToGit ? 'Yes — source verified' : 'No — not confirmed'}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Release notes</h2>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm whitespace-pre-wrap text-slate-800">
          {release.notes ? (
            release.notes
          ) : (
            <span className="text-slate-400">No release notes provided.</span>
          )}
        </div>
        {release.replacesRelease && (
          <p className="text-sm text-slate-500">
            Supersedes{' '}
            <Link
              to={`/releases/${release.replacesRelease.id}`}
              className="font-mono font-semibold text-indigo-600 hover:underline"
            >
              {release.replacesRelease.version}
            </Link>{' '}
            ({getStatusLabel(release.replacesRelease.status)}).
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Status timeline</h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No history entries recorded.</p>
        ) : (
          <ol className="relative flex flex-col gap-4">
            {history.map((entry, idx) => (
              <li
                key={`${entry.changedAt}-${idx}`}
                className="relative grid grid-cols-[18px_1fr] items-start gap-3"
              >
                {idx !== history.length - 1 && (
                  <span
                    className="absolute top-5 left-[5px] h-[calc(100%+4px)] w-0.5 bg-slate-200"
                    aria-hidden="true"
                  />
                )}
                <span
                  className="relative z-10 mt-2 h-3 w-3 rounded-full bg-indigo-600 ring-4 ring-indigo-600/15"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.fromStatus ? (
                        <>
                          <StatusBadge status={entry.fromStatus} />
                          <span className="text-xs text-slate-400">→</span>
                        </>
                      ) : null}
                      <StatusBadge status={entry.toStatus} />
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatDateTime(entry.changedAt)}
                    </span>
                  </div>
                  {entry.note && <p className="text-sm text-slate-700">{entry.note}</p>}
                  <p className="text-xs text-slate-500">
                    By{' '}
                    {entry.changedBy && typeof entry.changedBy === 'object'
                      ? `${entry.changedBy.name} (${entry.changedBy.email})`
                      : 'Account user'}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <ActionModal
        action={pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
        submitting={updating}
      />

      <ConfirmModal
        isOpen={deleteOpen}
        title={`Delete pending release ${release.version}?`}
        description="Only pending releases can be deleted. This removes the draft release record permanently."
        confirmLabel="Delete release"
        confirmVariant="danger"
        submitting={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) {
            setDeleteOpen(false);
            setDeleteError('');
          }
        }}
      />
    </div>
  );
}

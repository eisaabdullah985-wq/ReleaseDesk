import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { releasesApi } from '../api/client.js';
import { ActionModal } from '../components/ActionModal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import {
  STATUS_META,
  formatDateTime,
  getButtonClass,
  getStatusLabel,
} from '../constants/releaseStatus.js';

export function ReleaseDetailPage() {
  const { id } = useParams();
  const [release, setRelease] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [updating, setUpdating] = useState(false);

  const loadRelease = useCallback(async () => {
    setError('');
    try {
      const data = await releasesApi.get(id);
      setRelease(data.release);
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
          ? 'Promoting to production will automatically mark any current production release as Superseded.'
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
    </div>
  );
}

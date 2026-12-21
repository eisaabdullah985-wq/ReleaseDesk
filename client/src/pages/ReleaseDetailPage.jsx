import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { releasesApi } from '../api/client.js';
import { ActionModal } from '../components/ActionModal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { STATUS_META, formatDateTime, getStatusLabel } from '../constants/releaseStatus.js';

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
      confirmClass: meta.buttonVariant || 'btn-primary',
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
      confirmClass: 'btn-danger',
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
      <div className="page-center">
        <div className="spinner" aria-label="Loading release details" />
        <p className="muted">Loading release...</p>
      </div>
    );
  }

  if (!release) {
    return (
      <div className="card empty-state">
        <h2>Release not found</h2>
        <p className="muted">{error || 'This release may have been deleted or belongs to another account.'}</p>
        <Link to="/" className="btn btn-secondary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const transitions = release.allowedActions?.transitions || [];
  const canRollback = Boolean(release.allowedActions?.canRollback);
  const history = [...(release.history || [])].reverse();

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <Link to={`/services/${release.serviceId}`} className="breadcrumb">
            ← Back to {release.service?.name || 'service'}
          </Link>
          <div className="row-actions">
            <h1 className="mono">{release.version}</h1>
            <StatusBadge status={release.status} />
          </div>
          <p className="muted small">
            Created {formatDateTime(release.createdAt)} · Last updated {formatDateTime(release.updatedAt)}
          </p>
        </div>

        <div className="row-actions">
          {transitions.map((nextStatus) => (
            <button
              key={nextStatus}
              type="button"
              className={`btn ${STATUS_META[nextStatus]?.buttonVariant || 'btn-primary'}`}
              onClick={() => openTransitionAction(nextStatus)}
            >
              {STATUS_META[nextStatus]?.actionLabel || nextStatus}
            </button>
          ))}
          {canRollback && (
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={openRollbackAction}
            >
              Roll back
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="card stack-sm">
        <h2>Release notes</h2>
        <div className="notes-box">
          {release.notes ? release.notes : <span className="muted">No release notes provided.</span>}
        </div>
        {release.replacesRelease && (
          <p className="muted small">
            Supersedes{' '}
            <Link to={`/releases/${release.replacesRelease.id}`} className="mono">
              {release.replacesRelease.version}
            </Link>{' '}
            ({getStatusLabel(release.replacesRelease.status)}).
          </p>
        )}
      </div>

      <div className="card stack-md">
        <h2>Status timeline</h2>
        {history.length === 0 ? (
          <p className="muted">No history entries recorded.</p>
        ) : (
          <ol className="timeline">
            {history.map((entry, idx) => (
              <li key={`${entry.changedAt}-${idx}`} className="timeline-item">
                <span className="timeline-dot" aria-hidden="true" />
                <div className="timeline-content">
                  <div className="timeline-head">
                    <div className="row-actions">
                      {entry.fromStatus ? (
                        <>
                          <StatusBadge status={entry.fromStatus} />
                          <span className="muted small">→</span>
                        </>
                      ) : null}
                      <StatusBadge status={entry.toStatus} />
                    </div>
                    <span className="muted small">{formatDateTime(entry.changedAt)}</span>
                  </div>
                  {entry.note && <p className="small">{entry.note}</p>}
                  <p className="muted small">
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

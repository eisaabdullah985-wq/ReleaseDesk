import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { releasesApi } from '../api/client.js';
import { ActionModal } from '../components/ActionModal.jsx';
import { ReleaseModal } from '../components/ReleaseModal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { STATUS_META, formatDateTime } from '../constants/releaseStatus.js';

export function ServicePage() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [releaseModalOpen, setReleaseModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [updating, setUpdating] = useState(false);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const data = await releasesApi.listForService(id);
      setService(data.service);
      setReleases(data.releases || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateRelease(payload) {
    setCreating(true);
    setFeedback('');
    try {
      await releasesApi.create(id, payload);
      setReleaseModalOpen(false);
      setFeedback(`Created release ${payload.version} as Pending.`);
      await loadData();
    } finally {
      setCreating(false);
    }
  }

  function openTransitionAction(release, nextStatus) {
    const meta = STATUS_META[nextStatus];
    setPendingAction({
      type: 'transition',
      release,
      nextStatus,
      title: `${meta.actionLabel} — ${release.version}`,
      description:
        nextStatus === 'in_production'
          ? 'Promoting to production will automatically mark any current production release as Superseded.'
          : `Move ${release.version} to "${meta.label}".`,
      confirmLabel: meta.actionLabel,
      confirmClass: meta.buttonVariant || 'btn-primary',
      placeholder: 'Optional note about verification or deployment...',
    });
  }

  function openRollbackAction(release) {
    setPendingAction({
      type: 'rollback',
      release,
      title: `Roll back ${release.version}`,
      description:
        'This marks the current production release as Rolled Back and restores the previous superseded release (if one exists).',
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
        const res = await releasesApi.rollback(pendingAction.release.id, { note });
        setFeedback(
          res.restoredRelease
            ? `Rolled back ${pendingAction.release.version}. ${res.restoredRelease.version} is live in production again.`
            : `Rolled back ${pendingAction.release.version}. Production is now empty.`
        );
      } else {
        const res = await releasesApi.updateStatus(pendingAction.release.id, {
          status: pendingAction.nextStatus,
          note,
        });
        setFeedback(
          res.supersededRelease
            ? `${pendingAction.release.version} is now in production. ${res.supersededRelease.version} was superseded.`
            : `Updated ${pendingAction.release.version} to ${STATUS_META[pendingAction.nextStatus].label}.`
        );
      }
      setPendingAction(null);
      await loadData();
    } finally {
      setUpdating(false);
    }
  }

  if (loading) {
    return (
      <div className="page-center">
        <div className="spinner" aria-label="Loading releases" />
        <p className="muted">Loading release history...</p>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="card empty-state">
        <h2>Service not found</h2>
        <p className="muted">{error || 'This service may have been deleted or belongs to another account.'}</p>
        <Link to="/" className="btn btn-secondary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const activeStaging = releases.find((r) => r.status === 'in_staging');
  const activeProduction = releases.find((r) => r.status === 'in_production');

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <Link to="/" className="breadcrumb">
            ← Back to services
          </Link>
          <h1>{service.name}</h1>
          {service.description && <p className="muted">{service.description}</p>}
          {service.repoUrl && (
            <a href={service.repoUrl} target="_blank" rel="noreferrer" className="small">
              {service.repoUrl}
            </a>
          )}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setReleaseModalOpen(true)}
        >
          + New release
        </button>
      </div>

      <div className="env-grid">
        <div className="card env-box">
          <span className="env-label">Current Staging</span>
          <span className="env-version">
            {activeStaging ? activeStaging.version : 'None'}
          </span>
        </div>
        <div className="card env-box">
          <span className="env-label">Current Production</span>
          <span className="env-version">
            {activeProduction ? activeProduction.version : 'None'}
          </span>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {releases.length === 0 ? (
          <div className="empty-state">
            <h3>No releases yet</h3>
            <p className="muted">Create your first release (e.g. v1.0.0) to track its progress.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setReleaseModalOpen(true)}
            >
              + Create release
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="release-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th>Allowed Actions</th>
                </tr>
              </thead>
              <tbody>
                {releases.map((release) => {
                  const transitions = release.allowedActions?.transitions || [];
                  const canRollback = Boolean(release.allowedActions?.canRollback);

                  return (
                    <tr key={release.id}>
                      <td>
                        <Link to={`/releases/${release.id}`} className="mono" style={{ fontWeight: 600 }}>
                          {release.version}
                        </Link>
                        {release.notes && (
                          <div className="muted small" style={{ maxWidth: 320 }}>
                            {release.notes.length > 75
                              ? `${release.notes.slice(0, 75)}...`
                              : release.notes}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={release.status} />
                      </td>
                      <td className="muted small">{formatDateTime(release.updatedAt)}</td>
                      <td>
                        <div className="row-actions">
                          {transitions.map((nextStatus) => (
                            <button
                              key={nextStatus}
                              type="button"
                              className={`btn btn-sm ${STATUS_META[nextStatus]?.buttonVariant || 'btn-secondary'}`}
                              onClick={() => openTransitionAction(release, nextStatus)}
                            >
                              {STATUS_META[nextStatus]?.actionLabel || nextStatus}
                            </button>
                          ))}
                          {canRollback && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => openRollbackAction(release)}
                            >
                              Roll back
                            </button>
                          )}
                          {transitions.length === 0 && !canRollback && (
                            <span className="muted small">No actions available</span>
                          )}
                          <Link to={`/releases/${release.id}`} className="btn btn-secondary btn-sm">
                            Details
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReleaseModal
        isOpen={releaseModalOpen}
        serviceName={service.name}
        onClose={() => setReleaseModalOpen(false)}
        onSubmit={handleCreateRelease}
        submitting={creating}
      />

      <ActionModal
        action={pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
        submitting={updating}
      />
    </div>
  );
}

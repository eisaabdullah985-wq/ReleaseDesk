import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { releasesApi } from '../api/client.js';
import { ActionModal } from '../components/ActionModal.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { GitInfoModal } from '../components/GitInfoModal.jsx';
import { GitStatusBadge } from '../components/GitStatusBadge.jsx';
import { EyeIcon, PencilIcon, TrashIcon } from '../components/Icons.jsx';
import { ReleaseModal } from '../components/ReleaseModal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import {
  STATUS_META,
  formatDateTime,
  getButtonClass,
} from '../constants/releaseStatus.js';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'not_pushed', label: 'Not Pushed' },
  { key: 'in_production', label: 'In Production' },
  { key: 'in_staging', label: 'In Staging' },
  { key: 'staging_passed', label: 'Staging Passed' },
  { key: 'pending', label: 'Pending' },
  { key: 'failed', label: 'Failed' },
  { key: 'superseded', label: 'Superseded' },
  { key: 'rolled_back', label: 'Rolled Back' },
];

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
  const [gitRelease, setGitRelease] = useState(null);
  const [savingGit, setSavingGit] = useState(false);
  const [releaseToDelete, setReleaseToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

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
          ? !release.gitBranch || !release.pushedToGit
            ? `Heads up: ${release.version} does not have a Git branch marked as pushed yet. Update Git info on the Details page first — the server blocks unpushed production promotions.`
            : 'Promoting to production will automatically mark any current production release as Superseded.'
          : `Move ${release.version} to "${meta.label}".`,
      confirmLabel: meta.actionLabel,
      confirmVariant: meta.buttonVariant || 'primary',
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

  async function handleSaveGitInfo(payload) {
    if (!gitRelease) return;
    setSavingGit(true);
    setFeedback('');
    try {
      await releasesApi.updateGitInfo(gitRelease.id, payload);
      setFeedback(`Updated Git info for ${gitRelease.version}.`);
      setGitRelease(null);
      await loadData();
    } finally {
      setSavingGit(false);
    }
  }

  async function handleConfirmDeleteRelease() {
    if (!releaseToDelete) return;
    setDeleting(true);
    setDeleteError('');
    setFeedback('');
    try {
      await releasesApi.remove(releaseToDelete.id);
      setFeedback(`Deleted pending release ${releaseToDelete.version}.`);
      setReleaseToDelete(null);
      await loadData();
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
          aria-label="Loading releases"
        />
        <p className="text-sm text-slate-500">Loading release history...</p>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
        <h2 className="text-lg font-semibold text-slate-900">Service not found</h2>
        <p className="text-sm text-slate-500">
          {error || 'This service may have been deleted or belongs to another account.'}
        </p>
        <Link to="/" className={getButtonClass('secondary')}>
          Back to dashboard
        </Link>
      </div>
    );
  }

  // Summary cards are based on all releases (unaffected by filters)
  const activeStaging = releases.find((r) => r.status === 'in_staging');
  const activeProduction = releases.find((r) => r.status === 'in_production');

  // Filter the releases list by status / not_pushed and search (version, branch, notes)
  const filteredReleases = releases.filter((release) => {
    if (statusFilter === 'not_pushed') {
      // Match GitStatusBadge and production promotion guardrail semantics
      if (release.pushedToGit && release.gitBranch) return false;
    } else if (statusFilter !== 'all') {
      if (release.status !== statusFilter) return false;
    }

    const q = search.trim().toLowerCase();
    if (q) {
      const versionMatch = release.version?.toLowerCase().includes(q);
      const branchMatch = release.gitBranch?.toLowerCase().includes(q);
      const notesMatch = release.notes?.toLowerCase().includes(q);
      if (!versionMatch && !branchMatch && !notesMatch) return false;
    }

    return true;
  });

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all';
  const showEmptyFilterState = releases.length > 0 && filteredReleases.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Link to="/" className="text-sm text-slate-500 hover:text-indigo-600 hover:underline">
            ← Back to services
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{service.name}</h1>
          {service.description && <p className="text-sm text-slate-500">{service.description}</p>}
          {service.repoUrl && (
            <a
              href={service.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-indigo-600 hover:underline"
            >
              {service.repoUrl}
            </a>
          )}
        </div>

        <button
          type="button"
          className={getButtonClass('primary')}
          onClick={() => setReleaseModalOpen(true)}
        >
          + New release
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Current Staging
          </span>
          <span className={`font-mono text-base font-semibold ${activeStaging ? 'text-amber-700' : 'text-slate-400'}`}>
            {activeStaging ? activeStaging.version : 'None'}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Current Production
          </span>
          <span className={`font-mono text-base font-semibold ${activeProduction ? 'text-emerald-700' : 'text-slate-400'}`}>
            {activeProduction ? activeProduction.version : 'None'}
          </span>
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

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-700">Filter:</span>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(active ? 'all' : f.key)}
                aria-pressed={active}
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by version, branch, or notes..."
            aria-label="Search releases"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:max-w-sm"
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
              className={getButtonClass('secondary', 'sm')}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {releases.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <h3 className="text-base font-semibold text-slate-900">No releases yet</h3>
            <p className="text-sm text-slate-500">
              Create your first release (e.g. v1.0.0) to track its progress.
            </p>
            <button
              type="button"
              className={getButtonClass('primary')}
              onClick={() => setReleaseModalOpen(true)}
            >
              + Create release
            </button>
          </div>
        ) : showEmptyFilterState ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <h3 className="text-base font-semibold text-slate-900">No releases match the filters</h3>
            <p className="text-sm text-slate-500">Try a different search term or filter chip.</p>
            <button
              type="button"
              className={getButtonClass('secondary')}
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Git Source</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">Allowed Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredReleases.map((release) => {
                  const transitions = release.allowedActions?.transitions || [];
                  const canRollback = Boolean(release.allowedActions?.canRollback);
                  const canEditGit =
                    release.status !== 'failed' &&
                    release.status !== 'rolled_back' &&
                    release.status !== 'superseded';
                  const canDelete = release.status === 'pending';

                  return (
                    <tr key={release.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-middle">
                        <Link
                          to={`/releases/${release.id}`}
                          className="font-mono font-semibold text-indigo-600 hover:underline"
                        >
                          {release.version}
                        </Link>
                        {release.notes && (
                          <div className="mt-0.5 max-w-xs text-xs text-slate-500">
                            {release.notes.length > 75
                              ? `${release.notes.slice(0, 75)}...`
                              : release.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <StatusBadge status={release.status} />
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <GitStatusBadge
                          gitBranch={release.gitBranch}
                          commitHash={release.commitHash}
                          pushedToGit={release.pushedToGit}
                        />
                      </td>
                      <td className="px-4 py-3.5 align-middle text-xs whitespace-nowrap text-slate-500">
                        {formatDateTime(release.updatedAt)}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex flex-wrap items-center gap-2">
                          {transitions.map((nextStatus) => (
                            <button
                              key={nextStatus}
                              type="button"
                              className={getButtonClass(
                                STATUS_META[nextStatus]?.buttonVariant || 'secondary',
                                'sm'
                              )}
                              onClick={() => openTransitionAction(release, nextStatus)}
                            >
                              {STATUS_META[nextStatus]?.actionLabel || nextStatus}
                            </button>
                          ))}
                          {canRollback && (
                            <button
                              type="button"
                              className={getButtonClass('dangerOutline', 'sm')}
                              onClick={() => openRollbackAction(release)}
                            >
                              Roll back
                            </button>
                          )}
                          <Link
                            to={`/releases/${release.id}`}
                            aria-label={`View details for ${release.version}`}
                            title="View details"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            <EyeIcon className="h-4 w-4" />
                          </Link>
                          {canEditGit && (
                            <button
                              type="button"
                              onClick={() => setGitRelease(release)}
                              aria-label={`Edit Git info for ${release.version}`}
                              title="Edit Git info"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600 transition-colors hover:bg-indigo-50"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError('');
                                setReleaseToDelete(release);
                              }}
                              aria-label={`Delete pending release ${release.version}`}
                              title="Delete pending release"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 transition-colors hover:bg-red-50"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          )}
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

      <GitInfoModal
        release={gitRelease}
        onClose={() => {
          if (!savingGit) setGitRelease(null);
        }}
        onSubmit={handleSaveGitInfo}
        submitting={savingGit}
      />

      <ConfirmModal
        isOpen={Boolean(releaseToDelete)}
        title={
          releaseToDelete
            ? `Delete pending release ${releaseToDelete.version}?`
            : 'Delete release?'
        }
        description="Only pending releases can be deleted. This removes the draft release record permanently."
        confirmLabel="Delete release"
        confirmVariant="danger"
        submitting={deleting}
        error={deleteError}
        onConfirm={handleConfirmDeleteRelease}
        onClose={() => {
          if (!deleting) {
            setReleaseToDelete(null);
            setDeleteError('');
          }
        }}
      />
    </div>
  );
}
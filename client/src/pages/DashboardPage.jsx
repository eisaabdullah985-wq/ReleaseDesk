import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { servicesApi } from '../api/client.js';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { GitStatusBadge } from '../components/GitStatusBadge.jsx';
import { ServiceModal } from '../components/ServiceModal.jsx';
import { getButtonClass } from '../constants/releaseStatus.js';

export function DashboardPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [saving, setSaving] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadServices() {
    setError('');
    try {
      const data = await servicesApi.list();
      setServices(data.services || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadServices();
  }, []);

  function openCreate() {
    setEditingService(null);
    setModalOpen(true);
  }

  function openEdit(service) {
    setEditingService(service);
    setModalOpen(true);
  }

  async function handleSaveService(payload) {
    setSaving(true);
    try {
      if (editingService) {
        await servicesApi.update(editingService.id, payload);
      } else {
        await servicesApi.create(payload);
      }
      setModalOpen(false);
      await loadServices();
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteService(service) {
    setDeleteError('');
    setServiceToDelete(service);
  }

  async function handleConfirmDeleteService() {
    if (!serviceToDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await servicesApi.remove(serviceToDelete.id);
      setServices((prev) => prev.filter((item) => item.id !== serviceToDelete.id));
      setServiceToDelete(null);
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
          aria-label="Loading services"
        />
        <p className="text-sm text-slate-500">Loading your services...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-bold text-slate-900">Services</h1>
          <p className="text-sm text-slate-500">
            Current staging and production versions across your registered services.
          </p>
        </div>
        <button type="button" className={getButtonClass('primary')} onClick={openCreate}>
          + Add service
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {services.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
          <h2 className="text-lg font-semibold text-slate-900">No services yet</h2>
          <p className="max-w-md text-sm text-slate-500">
            Add your first service (for example, <strong className="text-slate-700">payments-api</strong>)
            to start tracking releases.
          </p>
          <button type="button" className={getButtonClass('primary')} onClick={openCreate}>
            + Add your first service
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <article
              key={service.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/services/${service.id}`}
                    className="text-lg font-semibold text-slate-900 hover:text-indigo-600 hover:underline"
                  >
                    {service.name}
                  </Link>
                  <span className="shrink-0 text-xs font-medium text-slate-500">
                    {service.releaseCount} releases
                  </span>
                </div>

                <p className="text-sm text-slate-500">
                  {service.description || 'No description added.'}
                </p>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Staging
                    </span>
                    {service.stagingRelease ? (
                      <>
                        <Link
                          to={`/releases/${service.stagingRelease.id}`}
                          className="font-mono text-sm font-semibold text-indigo-600 hover:underline"
                        >
                          {service.stagingRelease.version}
                        </Link>
                        <GitStatusBadge
                          gitBranch={service.stagingRelease.gitBranch}
                          commitHash={service.stagingRelease.commitHash}
                          pushedToGit={service.stagingRelease.pushedToGit}
                          compact
                        />
                      </>
                    ) : (
                      <span className="font-mono text-sm font-semibold text-slate-400">None</span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Production
                    </span>
                    {service.productionRelease ? (
                      <>
                        <Link
                          to={`/releases/${service.productionRelease.id}`}
                          className="font-mono text-sm font-semibold text-emerald-700 hover:underline"
                        >
                          {service.productionRelease.version}
                        </Link>
                        <GitStatusBadge
                          gitBranch={service.productionRelease.gitBranch}
                          commitHash={service.productionRelease.commitHash}
                          pushedToGit={service.productionRelease.pushedToGit}
                          compact
                        />
                      </>
                    ) : (
                      <span className="font-mono text-sm font-semibold text-slate-400">None</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <Link
                  to={`/services/${service.id}`}
                  className={getButtonClass('secondary', 'sm')}
                >
                  View releases
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={getButtonClass('secondary', 'sm')}
                    onClick={() => openEdit(service)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={getButtonClass('dangerOutline', 'sm')}
                    onClick={() => handleDeleteService(service)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ServiceModal
        isOpen={modalOpen}
        initialService={editingService}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveService}
        submitting={saving}
      />

      <ConfirmModal
        isOpen={Boolean(serviceToDelete)}
        title={serviceToDelete ? `Delete "${serviceToDelete.name}"?` : 'Delete service?'}
        description={
          serviceToDelete
            ? `This will permanently delete "${serviceToDelete.name}" and all ${serviceToDelete.releaseCount} release record(s). This cannot be undone.`
            : ''
        }
        confirmLabel="Delete service"
        confirmVariant="danger"
        submitting={deleting}
        error={deleteError}
        onConfirm={handleConfirmDeleteService}
        onClose={() => {
          if (!deleting) {
            setServiceToDelete(null);
            setDeleteError('');
          }
        }}
      />
    </div>
  );
}

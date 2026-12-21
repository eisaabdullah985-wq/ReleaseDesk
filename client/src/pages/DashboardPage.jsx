import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { servicesApi } from '../api/client.js';
import { ServiceModal } from '../components/ServiceModal.jsx';

export function DashboardPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [saving, setSaving] = useState(false);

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

  async function handleDeleteService(service) {
    const confirmed = window.confirm(
      `Delete "${service.name}" and all ${service.releaseCount} release record(s)? This cannot be undone.`
    );
    if (!confirmed) return;

    setError('');
    try {
      await servicesApi.remove(service.id);
      setServices((prev) => prev.filter((item) => item.id !== service.id));
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="page-center">
        <div className="spinner" aria-label="Loading services" />
        <p className="muted">Loading your services...</p>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Services</h1>
          <p className="muted">
            Current staging and production versions across your registered services.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          + Add service
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {services.length === 0 ? (
        <div className="card empty-state">
          <h2>No services yet</h2>
          <p className="muted">
            Add your first service (for example, <strong>payments-api</strong>) to start tracking releases.
          </p>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Add your first service
          </button>
        </div>
      ) : (
        <div className="service-grid">
          {services.map((service) => (
            <article key={service.id} className="card service-card">
              <div className="stack-sm">
                <div className="service-card-top">
                  <Link to={`/services/${service.id}`} className="service-name">
                    {service.name}
                  </Link>
                  <span className="muted small">{service.releaseCount} releases</span>
                </div>

                {service.description ? (
                  <p className="muted small">{service.description}</p>
                ) : (
                  <p className="muted small">No description added.</p>
                )}

                <div className="env-grid">
                  <div className="env-box">
                    <span className="env-label">Staging</span>
                    {service.stagingRelease ? (
                      <Link
                        to={`/releases/${service.stagingRelease.id}`}
                        className="env-version"
                      >
                        {service.stagingRelease.version}
                      </Link>
                    ) : (
                      <span className="env-version muted">None</span>
                    )}
                  </div>

                  <div className="env-box">
                    <span className="env-label">Production</span>
                    {service.productionRelease ? (
                      <Link
                        to={`/releases/${service.productionRelease.id}`}
                        className="env-version"
                      >
                        {service.productionRelease.version}
                      </Link>
                    ) : (
                      <span className="env-version muted">None</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="card-footer">
                <Link to={`/services/${service.id}`} className="btn btn-secondary btn-sm">
                  View releases
                </Link>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEdit(service)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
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
    </div>
  );
}

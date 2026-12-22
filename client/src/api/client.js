const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'releasedesk_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data?.error?.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = data?.error?.details;
    throw error;
  }

  return data;
}

export const authApi = {
  register: (payload) =>
    apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => apiRequest('/api/auth/me'),
};

export const servicesApi = {
  list: () => apiRequest('/api/services'),
  get: (id) => apiRequest(`/api/services/${id}`),
  create: (payload) =>
    apiRequest('/api/services', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    apiRequest(`/api/services/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => apiRequest(`/api/services/${id}`, { method: 'DELETE' }),
};

export const releasesApi = {
  listForService: (serviceId) => apiRequest(`/api/services/${serviceId}/releases`),
  create: (serviceId, payload) =>
    apiRequest(`/api/services/${serviceId}/releases`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  get: (id) => apiRequest(`/api/releases/${id}`),
  updateStatus: (id, payload) =>
    apiRequest(`/api/releases/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateGitInfo: (id, payload) =>
    apiRequest(`/api/releases/${id}/git`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  rollback: (id, payload) =>
    apiRequest(`/api/releases/${id}/rollback`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/api/releases/${id}`, {
      method: 'DELETE',
    }),
};

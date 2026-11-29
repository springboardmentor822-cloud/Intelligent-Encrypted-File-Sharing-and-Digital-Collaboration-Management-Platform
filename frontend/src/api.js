const viteEnv = import.meta.env ?? {};
const configuredBase = viteEnv.VITE_API_BASE_URL?.trim();
const defaultBase = configuredBase || (viteEnv.DEV ? 'http://127.0.0.1:8000' : '');
const readAdminToken = () => {
  try {
    return globalThis.sessionStorage?.getItem('trustshareAdminToken') || '';
  } catch {
    return '';
  }
};

const withQuery = (path, values = {}) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `${path}?${query}` : path;
};

export function createApiClient(baseUrl = defaultBase, fetchImpl = globalThis.fetch, getAdminToken = readAdminToken) {
  const base = baseUrl.replace(/\/$/, '');

  async function request(path, { body, adminRequired = false, ...options } = {}) {
    const adminToken = adminRequired ? getAdminToken() : '';
    const response = await fetchImpl(`${base}${path}`, {
      ...options,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(adminToken ? { 'X-Admin-Token': adminToken } : {}),
        ...options.headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) {
      let message = `${response.status} ${response.statusText}`;
      try {
        const payload = await response.json();
        if (payload.detail) message = `${response.status} ${response.statusText}: ${typeof payload.detail === 'string' ? payload.detail : JSON.stringify(payload.detail)}`;
      } catch {
        // Keep the HTTP status text when the response body is not JSON.
      }
      throw new Error(message);
    }

    return response.status === 204 ? null : response.json();
  }

  return {
    health: () => request('/health'),
    activities: (filters = {}) => request(withQuery('/activities', { limit: 500, ...filters }), { adminRequired: true }),
    recordActivity: payload => request('/activities', { method: 'POST', body: payload }),
    auditLogs: (filters = {}) => request(withQuery('/audit-logs', { limit: 500, ...filters }), { adminRequired: true }),
    auditByUser: userId => request(`/audit-logs/user/${encodeURIComponent(userId)}`, { adminRequired: true }),
    auditByFile: fileId => request(`/audit-logs/file/${encodeURIComponent(fileId)}`, { adminRequired: true }),
    notifications: (userId = 'u-olivia', unreadOnly = false) => request(withQuery('/notifications', { user_id: userId, unread_only: unreadOnly })),
    markNotificationRead: (id, userId = 'u-olivia') => request(withQuery(`/notifications/${encodeURIComponent(id)}/read`, { user_id: userId }), { method: 'PATCH' }),
    securityEvents: (filters = {}) => request(withQuery('/security/events', filters), { adminRequired: true }),
    resolveSecurityEvent: id => request(`/security/events/${encodeURIComponent(id)}/resolve`, { method: 'PATCH', adminRequired: true }),
    activityReport: (filters = {}) => request(withQuery('/reports/activity', filters), { adminRequired: true }),
    securityReport: (filters = {}) => request(withQuery('/reports/security', filters), { adminRequired: true }),
    storage: () => request('/analytics/storage', { adminRequired: true }),
    userStorage: () => request('/analytics/users/storage', { adminRequired: true }),
    files: () => request('/analytics/files', { adminRequired: true }),
    downloads: () => request('/analytics/downloads', { adminRequired: true }),
    sharing: () => request('/analytics/sharing', { adminRequired: true }),
  };
}

export const api = createApiClient();

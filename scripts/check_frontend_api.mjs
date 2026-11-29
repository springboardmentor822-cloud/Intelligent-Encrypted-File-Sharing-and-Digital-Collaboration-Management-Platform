import assert from 'node:assert/strict';
import { createApiClient } from '../frontend/src/api.js';

const apiOrigin = process.env.TRUSTSHARE_TEST_API || 'http://127.0.0.1:8001';
const frontendOrigin = process.env.TRUSTSHARE_TEST_ORIGIN || 'http://localhost:5173';

async function frontendFetch(input, options = {}) {
  const url = new URL(input);
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  const headerNames = [...headers.keys()];
  const hasNonSimpleHeader = headerNames.some(name => !['accept', 'accept-language', 'content-language', 'content-type'].includes(name.toLowerCase()));
  const isSimpleContentType = !headers.has('content-type') || ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'].includes(headers.get('content-type').split(';')[0]);
  const needsPreflight = !['GET', 'HEAD', 'POST'].includes(method) || hasNonSimpleHeader || (method === 'POST' && !isSimpleContentType);

  if (needsPreflight) {
    const preflight = await fetch(url, {
      method: 'OPTIONS',
      headers: {
        Origin: frontendOrigin,
        'Access-Control-Request-Method': method,
        ...(headerNames.length ? { 'Access-Control-Request-Headers': headerNames.join(',') } : {}),
      },
    });
    assert.equal(preflight.status, 200, `CORS preflight for ${method} ${url.pathname}`);
    assert.equal(preflight.headers.get('access-control-allow-origin'), frontendOrigin, `CORS origin for ${method} ${url.pathname}`);
    assert(preflight.headers.get('access-control-allow-methods')?.includes(method), `CORS allows ${method} ${url.pathname}`);
    if (headerNames.length) assert(headerNames.every(name => preflight.headers.get('access-control-allow-headers')?.toLowerCase().includes(name.toLowerCase())), `CORS allows request headers for ${method} ${url.pathname}`);
  }

  const response = await fetch(url, { ...options, headers: { ...Object.fromEntries(headers), Origin: frontendOrigin } });
  assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin, `CORS response for ${method} ${url.pathname}`);
  return response;
}

const api = createApiClient(apiOrigin, frontendFetch, () => process.env.TRUSTSHARE_TEST_ADMIN_TOKEN || '');
const check = (name, condition) => {
  assert(condition, name);
  process.stdout.write(`PASS ${name}\n`);
};

const health = await api.health();
check('GET /health', health.status === 'ok' && health.database === 'sqlite');
if (process.env.TRUSTSHARE_TEST_ADMIN_TOKEN) {
  const unauthorizedApi = createApiClient(apiOrigin, frontendFetch, () => 'incorrect-test-token');
  await assert.rejects(unauthorizedApi.activities({ limit: 1 }), /403/);
  check('Administrator token is sent through a CORS-approved header', true);
}

const marker = `frontend-api-check-${Date.now()}`;
const userId = `u-${marker}`;
const ipAddress = `198.51.100.${(Date.now() % 200) + 1}`;
const activities = await api.activities({ user_id: 'u-olivia', activity_type: 'upload', status: 'success', limit: 5 });
check('GET /activities query filters', Array.isArray(activities) && activities.every(item => item.user_id === 'u-olivia' && item.activity_type === 'upload'));

const createdShare = await api.recordActivity({
  user_id: userId,
  username: 'Frontend API Check',
  activity_type: 'share',
  file_id: 'f-001',
  file_name: 'Q4-financial-report.pdf',
  recipient_user_id: 'u-olivia',
  description: marker,
  status: 'success',
  ip_address: ipAddress,
});
check('POST /activities', Boolean(createdShare.activity_id && createdShare.timestamp));

const byUser = await api.activities({ user_id: userId, limit: 10 });
check('GET /activities returns created event', byUser.some(item => item.id === createdShare.activity_id));
const auditFiltered = await api.auditLogs({ user_id: userId, file_id: 'f-001', activity_type: 'share', limit: 10 });
check('GET /audit-logs filters', auditFiltered.some(item => item.id === createdShare.activity_id));
check('GET /audit-logs/user/{user_id}', (await api.auditByUser(userId)).some(item => item.id === createdShare.activity_id));
check('GET /audit-logs/file/{file_id}', (await api.auditByFile('f-001')).some(item => item.id === createdShare.activity_id));

const notifications = await api.notifications('u-olivia');
const unread = await api.notifications('u-olivia', true);
const shareNotification = notifications.find(item => item.type === 'sharing' && item.message.includes('Frontend API Check'));
check('GET /notifications including unread filter', Array.isArray(notifications) && unread.every(item => !item.is_read) && Boolean(shareNotification));
check('PATCH /notifications/{id}/read', (await api.markNotificationRead(shareNotification.id, 'u-olivia')).is_read === true);

let triggered = [];
for (let index = 0; index < 5; index += 1) {
  triggered = await api.recordActivity({
    user_id: userId,
    username: 'Frontend API Check',
    activity_type: 'login_failed',
    description: `${marker} failed login ${index + 1}`,
    status: 'failed',
    ip_address: ipAddress,
  });
}
check('POST /activities invokes threat detection', triggered.alerts.some(alert => alert.rule === 'failed_logins'));

const events = await api.securityEvents({ user_id: userId, event_type: 'login_failed', status: 'open', severity: 'high' });
const createdAlert = events.find(item => item.description.includes('failed_logins'));
check('GET /security/events filters', Boolean(createdAlert));
check('PATCH /security/events/{id}/resolve', (await api.resolveSecurityEvent(createdAlert.id)).status === 'resolved');
check('GET /security/events reflects resolved state', (await api.securityEvents({ user_id: userId, status: 'resolved' })).some(item => item.id === createdAlert.id));

const activityReport = await api.activityReport({ user_id: userId });
check('GET /reports/activity', activityReport.total_events >= 6 && activityReport.events.some(item => item.id === createdShare.activity_id));
const securityReport = await api.securityReport();
check('GET /reports/security', securityReport.total_events >= 1 && Number.isInteger(securityReport.by_severity.high));

const storage = await api.storage();
check('GET /analytics/storage', storage.total_files >= 1 && storage.total_bytes > 0 && Math.abs(storage.used_percent - (storage.total_gb / storage.capacity_gb * 100)) < 0.1);
check('GET /analytics/users/storage', Array.isArray(await api.userStorage()));
const files = await api.files();
check('GET /analytics/files', Number.isInteger(files.total_files) && Array.isArray(files.popular_files) && Array.isArray(files.uploads_by_date));
check('GET /analytics/downloads', Number.isInteger((await api.downloads()).total_downloads));
check('GET /analytics/sharing', Number.isInteger((await api.sharing()).active_links));
await assert.rejects(api.recordActivity({ activity_type: 'x', description: 'y' }), /422/);
check('POST /activities validates malformed payloads', true);
await assert.rejects(api.markNotificationRead('missing-notification'), /404/);
check('PATCH /notifications/{id}/read rejects unknown IDs', true);

process.stdout.write('All frontend API integration checks passed.\n');

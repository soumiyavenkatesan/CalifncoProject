import test from 'node:test';
import assert from 'node:assert/strict';

import {
  notifyBackendStatusChange,
  resolveAdminBackendBaseUrl,
} from '../src/services/notificationTrigger.js';

test('resolveAdminBackendBaseUrl uses explicit VITE_API_BASE_URL or falls back to Render production URL', () => {
  assert.equal(
    resolveAdminBackendBaseUrl({
      VITE_API_BASE_URL: 'https://califncoproject.onrender.com/',
    }),
    'https://califncoproject.onrender.com'
  );

  assert.equal(
    resolveAdminBackendBaseUrl({}),
    'https://califncoproject.onrender.com'
  );

  assert.equal(
    resolveAdminBackendBaseUrl({ VITE_API_BASE_URL: 'REPLACE_WITH_URL' }),
    'https://califncoproject.onrender.com'
  );
});

test('notifyBackendStatusChange sends Admin Bearer token + ID payload to Render backend and never throws on network error', async () => {
  const calls = [];
  const resOk = await notifyBackendStatusChange({
    endpoint: '/api/notifications/order-status',
    payload: { orderId: 'CAL-ORDER-1' },
    currentUser: { async getIdToken() { return 'mock-firebase-id-token'; } },
    baseUrl: 'https://califncoproject.onrender.com',
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return {
        ok: true,
        async json() {
          return { sent: true, deliveredCount: 1 };
        },
      };
    },
  });

  assert.equal(resOk.sent, true);
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    'https://califncoproject.onrender.com/api/notifications/order-status'
  );
  assert.equal(calls[0].init.headers.Authorization, 'Bearer mock-firebase-id-token');
  assert.deepEqual(JSON.parse(calls[0].init.body), { orderId: 'CAL-ORDER-1' });

  // Skips cleanly when baseUrl or user is missing
  const resSkipped = await notifyBackendStatusChange({
    endpoint: '/api/notifications/service-status',
    payload: { bookingId: 'SRV-1' },
    currentUser: null,
    baseUrl: 'https://califncoproject.onrender.com',
    fetchImpl: async () => {
      throw new Error('fetch should not be called');
    },
  });
  assert.deepEqual(resSkipped, { sent: false, skipped: true });

  // Network/HTTP errors are caught silently so Firestore updates are never interrupted
  const resOffline = await notifyBackendStatusChange({
    endpoint: '/api/notifications/dealer-status',
    payload: { dealerUid: 'dealer_1' },
    currentUser: { async getIdToken() { return 'mock-firebase-id-token'; } },
    baseUrl: 'https://califncoproject.onrender.com',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  assert.deepEqual(resOffline, { sent: false });
});

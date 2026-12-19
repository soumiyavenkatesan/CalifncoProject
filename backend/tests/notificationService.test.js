const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../src/app');
const { getTrustedAdminUids } = require('../src/config/env');
const requireAdmin = require('../src/middleware/requireAdmin');
const {
  EXPO_PUSH_ENDPOINT,
  NotificationHttpError,
  notifyOrderStatusChange,
  notifyServiceStatusChange,
  notifyDealerStatusChange,
} = require('../src/services/notificationService');

function createMultiCollectionMockDb(collectionsSeed = {}) {
  const collections = new Map();
  for (const [colName, docs] of Object.entries(collectionsSeed)) {
    collections.set(
      colName,
      new Map(Object.entries(docs).map(([id, data]) => [id, { ...data }]))
    );
  }

  function getColMap(name) {
    if (!collections.has(name)) {
      collections.set(name, new Map());
    }
    return collections.get(name);
  }

  function makeDocRef(colName, id) {
    return {
      _colName: colName,
      _id: id,
      async get() {
        const col = getColMap(colName);
        if (!col.has(id)) {
          return { exists: false, data: () => undefined };
        }
        const val = col.get(id);
        return {
          exists: true,
          data: () => JSON.parse(JSON.stringify(val)),
        };
      },
      async update(patch) {
        const col = getColMap(colName);
        const current = col.get(id) || {};
        col.set(id, { ...current, ...patch });
      },
    };
  }

  return {
    collection(name) {
      return {
        doc(id) {
          return makeDocRef(name, id);
        },
      };
    },
    async runTransaction(fn) {
      const tx = {
        async get(ref) {
          return ref.get();
        },
        update(ref, patch) {
          const col = getColMap(ref._colName);
          const current = col.get(ref._id) || {};
          col.set(ref._id, { ...current, ...patch });
        },
      };
      return fn(tx);
    },
    _raw(colName, id) {
      return getColMap(colName).get(id);
    },
  };
}

function invokeMiddleware(middleware, req) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const res = {
      status(code) {
        statusCode = code;
        return res;
      },
      json(body) {
        resolve({ nextCalled: false, statusCode, body });
      },
    };
    middleware(req, res, () => {
      resolve({ nextCalled: true, statusCode: 200, body: null });
    });
  });
}

test('Notification HTTP routes reject unauthenticated requests with 401', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    for (const path of [
      '/api/notifications/order-status',
      '/api/notifications/service-status',
      '/api/notifications/dealer-status',
    ]) {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(response.status, 401);
      const data = await response.json();
      assert.match(data.error, /Authentication required/i);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('requireAdmin blocks non-admin UIDs (403) and allows server ADMIN_UIDS', async () => {
  const guard = requireAdmin(() =>
    getTrustedAdminUids({ ADMIN_UIDS: 'admin_uid_1,admin_uid_2' })
  );

  const nonAdminRes = await invokeMiddleware(guard, {
    user: { uid: 'customer_uid_99' },
  });
  assert.equal(nonAdminRes.nextCalled, false);
  assert.equal(nonAdminRes.statusCode, 403);

  const adminRes = await invokeMiddleware(guard, {
    user: { uid: 'admin_uid_2' },
  });
  assert.equal(adminRes.nextCalled, true);
});

test('notifyOrderStatusChange reads authoritative Firestore status and isolates recipient tokens', async () => {
  const tokenCust1 = 'ExponentPushToken[cust1_valid_token_abc123]';
  const tokenCust2 = 'ExponentPushToken[cust2_other_token_xyz999]';

  const db = createMultiCollectionMockDb({
    orders: {
      'ORD-101': {
        orderId: 'ORD-101',
        orderType: 'customer',
        userId: 'cust_1',
        customerUid: 'cust_1',
        orderStatus: 'Shipped',
      },
    },
    pushTokens: {
      cust_1: {
        uid: 'cust_1',
        role: 'customer',
        tokens: [tokenCust1],
      },
      cust_2: {
        uid: 'cust_2',
        role: 'customer',
        tokens: [tokenCust2],
      },
    },
  });

  const sentPayloads = [];
  const fetchImpl = async (url, init) => {
    assert.equal(url, EXPO_PUSH_ENDPOINT);
    const body = JSON.parse(init.body);
    sentPayloads.push(body);
    return {
      ok: true,
      async json() {
        return { data: [{ status: 'ok', id: 'ticket-1' }] };
      },
    };
  };

  // Even if someone tried passing an untrusted field, only orderId is accepted and Firestore is read.
  const result = await notifyOrderStatusChange(
    { orderId: 'ORD-101', orderStatus: 'Delivered' },
    { db, fetchImpl, serverTimestamp: () => 'SERVER_TS' }
  );

  assert.equal(result.sent, true);
  assert.equal(result.deliveredCount, 1);
  assert.equal(result.targetUid, 'cust_1');
  assert.equal(result.verifiedStatus, 'Shipped');

  // Verify only customer 1's token received the authoritative Firestore status ("Shipped").
  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0].length, 1);
  assert.equal(sentPayloads[0][0].to, tokenCust1);
  assert.match(sentPayloads[0][0].body, /Shipped/);
  assert.doesNotMatch(JSON.stringify(sentPayloads), /cust2_other_token/);

  // Privacy check: raw push tokens must never appear in the returned API response.
  assert.doesNotMatch(JSON.stringify(result), /ExponentPushToken/);
});

test('notifyServiceStatusChange targets only the booking owner customerId with authoritative status', async () => {
  const tokenCust = 'ExponentPushToken[service_owner_token_111]';
  const db = createMultiCollectionMockDb({
    serviceBookings: {
      'SRV-202': {
        bookingId: 'SRV-202',
        customerId: 'cust_srv_1',
        serviceType: 'Filter Replacement',
        status: 'In Progress',
      },
    },
    pushTokens: {
      cust_srv_1: {
        uid: 'cust_srv_1',
        role: 'customer',
        tokens: [tokenCust],
      },
    },
  });

  const sentPayloads = [];
  const fetchImpl = async (_url, init) => {
    sentPayloads.push(JSON.parse(init.body));
    return {
      ok: true,
      async json() {
        return { data: [{ status: 'ok', id: 'ticket-srv' }] };
      },
    };
  };

  const result = await notifyServiceStatusChange(
    { bookingId: 'SRV-202' },
    { db, fetchImpl, serverTimestamp: () => 'SERVER_TS' }
  );

  assert.equal(result.sent, true);
  assert.equal(result.verifiedStatus, 'In Progress');
  assert.equal(sentPayloads[0][0].to, tokenCust);
  assert.match(sentPayloads[0][0].body, /Filter Replacement/);
  assert.match(sentPayloads[0][0].body, /In Progress/);
});

test('notifyDealerStatusChange notifies on approved/rejected and skips pending', async () => {
  const tokenDealer = 'ExponentPushToken[dealer_valid_token_777]';
  const db = createMultiCollectionMockDb({
    users: {
      dealer_pending: { uid: 'dealer_pending', role: 'dealer', dealerStatus: 'pending' },
      dealer_approved: { uid: 'dealer_approved', role: 'dealer', dealerStatus: 'approved' },
      dealer_rejected: { uid: 'dealer_rejected', role: 'dealer', dealerStatus: 'rejected' },
    },
    pushTokens: {
      dealer_pending: { uid: 'dealer_pending', role: 'dealer', tokens: [tokenDealer] },
      dealer_approved: { uid: 'dealer_approved', role: 'dealer', tokens: [tokenDealer] },
      dealer_rejected: { uid: 'dealer_rejected', role: 'dealer', tokens: [tokenDealer] },
    },
  });

  const sentBodies = [];
  const fetchImpl = async (_url, init) => {
    const parsed = JSON.parse(init.body);
    sentBodies.push(parsed[0]);
    return {
      ok: true,
      async json() {
        return { data: [{ status: 'ok' }] };
      },
    };
  };
  const deps = { db, fetchImpl, serverTimestamp: () => 'SERVER_TS' };

  const pendingRes = await notifyDealerStatusChange({ dealerUid: 'dealer_pending' }, deps);
  assert.equal(pendingRes.sent, false);
  assert.equal(sentBodies.length, 0);

  const approvedRes = await notifyDealerStatusChange({ dealerUid: 'dealer_approved' }, deps);
  assert.equal(approvedRes.sent, true);
  assert.equal(approvedRes.verifiedStatus, 'approved');
  assert.match(sentBodies[0].title, /Approved/);

  const rejectedRes = await notifyDealerStatusChange({ dealerUid: 'dealer_rejected' }, deps);
  assert.equal(rejectedRes.sent, true);
  assert.equal(rejectedRes.verifiedStatus, 'rejected');
  assert.match(sentBodies[1].body, /Rejected/);
});

test('Dead DeviceNotRegistered tokens are pruned safely while active devices remain intact', async () => {
  const activeToken = 'ExponentPushToken[active_iphone_token_1234]';
  const deadToken = 'ExponentPushToken[uninstalled_device_5678]';

  const db = createMultiCollectionMockDb({
    orders: {
      'ORD-PRUNE': {
        orderId: 'ORD-PRUNE',
        orderType: 'customer',
        customerUid: 'cust_prune',
        orderStatus: 'Confirmed',
      },
    },
    pushTokens: {
      cust_prune: {
        uid: 'cust_prune',
        role: 'customer',
        tokens: [activeToken, deadToken],
      },
    },
  });

  const fetchImpl = async () => ({
    ok: true,
    async json() {
      return {
        data: [
          { status: 'ok', id: 'ticket-active' },
          { status: 'error', details: { error: 'DeviceNotRegistered' } },
        ],
      };
    },
  });

  const result = await notifyOrderStatusChange(
    { orderId: 'ORD-PRUNE' },
    { db, fetchImpl, serverTimestamp: () => 'SERVER_TS' }
  );

  assert.equal(result.sent, true);
  assert.equal(result.deliveredCount, 1);
  assert.equal(result.failedCount, 1);
  assert.equal(result.prunedCount, 1);

  const updatedDoc = db._raw('pushTokens', 'cust_prune');
  assert.deepEqual(updatedDoc.tokens, [activeToken]);
  assert.equal(updatedDoc.updatedAt, 'SERVER_TS');
  assert.doesNotMatch(JSON.stringify(result), /ExponentPushToken/);
});

test('Expo Push API non-200 failure raises NotificationHttpError without modifying tokens', async () => {
  const token = 'ExponentPushToken[valid_device_token_9999]';
  const db = createMultiCollectionMockDb({
    orders: {
      'ORD-ERR': {
        orderId: 'ORD-ERR',
        orderType: 'customer',
        userId: 'cust_err',
        orderStatus: 'Processing',
      },
    },
    pushTokens: {
      cust_err: { uid: 'cust_err', role: 'customer', tokens: [token] },
    },
  });

  const fetchImpl = async () => ({
    ok: false,
    status: 503,
    async json() {
      return {};
    },
  });

  await assert.rejects(
    () =>
      notifyOrderStatusChange(
        { orderId: 'ORD-ERR' },
        { db, fetchImpl, serverTimestamp: () => 'SERVER_TS' }
      ),
    (err) => err instanceof NotificationHttpError && err.statusCode === 502
  );

  assert.deepEqual(db._raw('pushTokens', 'cust_err').tokens, [token]);
});

test('notifyOrderStatusChange notifies dealerUid for approved dealer wholesale orders', async () => {
  const dealerToken = 'ExponentPushToken[dealer_order_token_5555]';
  const db = createMultiCollectionMockDb({
    orders: {
      'ORD-DEALER-1': {
        orderId: 'ORD-DEALER-1',
        orderType: 'dealer',
        userId: 'dealer_uid_1',
        dealerUid: 'dealer_uid_1',
        orderStatus: 'Confirmed',
      },
    },
    pushTokens: {
      dealer_uid_1: {
        uid: 'dealer_uid_1',
        role: 'dealer',
        tokens: [dealerToken],
      },
    },
  });

  const sent = [];
  const fetchImpl = async (_url, init) => {
    sent.push(JSON.parse(init.body)[0]);
    return {
      ok: true,
      async json() {
        return { data: [{ status: 'ok' }] };
      },
    };
  };

  const result = await notifyOrderStatusChange(
    { orderId: 'ORD-DEALER-1' },
    { db, fetchImpl, serverTimestamp: () => 'SERVER_TS' }
  );

  assert.equal(result.sent, true);
  assert.equal(result.targetUid, 'dealer_uid_1');
  assert.equal(sent[0].to, dealerToken);
  assert.match(sent[0].body, /Confirmed/);
});

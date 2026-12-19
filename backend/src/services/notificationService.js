const { admin, getAdminDb } = require('../config/firebaseAdmin');

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_TOKEN_REGEX = /^Expo(nent)?PushToken\[[A-Za-z0-9._~+/=-]{6,130}\]$/;

const VALID_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const VALID_SERVICE_STATUSES = [
  'Pending',
  'Confirmed',
  'Assigned',
  'In Progress',
  'Completed',
  'Cancelled',
];

class NotificationHttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getDefaultDeps() {
  return {
    db: getAdminDb(),
    fetchImpl: globalThis.fetch,
    serverTimestamp: () => admin.firestore.FieldValue.serverTimestamp(),
  };
}

function isValidExpoPushToken(token) {
  return (
    typeof token === 'string' &&
    token.length >= 20 &&
    token.length <= 160 &&
    EXPO_PUSH_TOKEN_REGEX.test(token)
  );
}

/**
 * Safely removes only the dead/unregistered tokens from pushTokens/{uid},
 * preserving any active tokens registered on the user's other devices.
 */
async function pruneInvalidTokens({ db, targetUid, deadTokens, serverTimestamp }) {
  if (!deadTokens || deadTokens.length === 0) {
    return 0;
  }

  const deadSet = new Set(deadTokens);
  const tokenRef = db.collection('pushTokens').doc(targetUid);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(tokenRef);
    if (!snap.exists) {
      return 0;
    }

    const data = snap.data() || {};
    const existingTokens = Array.isArray(data.tokens) ? data.tokens : [];
    const remainingTokens = existingTokens.filter((t) => !deadSet.has(t));
    const removedCount = existingTokens.length - remainingTokens.length;

    if (removedCount > 0) {
      tx.update(tokenRef, {
        tokens: remainingTokens,
        updatedAt: serverTimestamp(),
      });
    }

    return removedCount;
  });
}

/**
 * Sends push messages through Expo's free Push API and prunes any DeviceNotRegistered tokens.
 * Never logs or returns raw Expo push tokens.
 */
async function dispatchToUserDevices(
  { targetUid, title, body, data, channelId = 'califnco-updates' },
  deps
) {
  const { db, fetchImpl, serverTimestamp } = deps;

  if (typeof fetchImpl !== 'function') {
    throw new NotificationHttpError(500, 'HTTP fetch implementation is unavailable.');
  }

  const tokenSnap = await db.collection('pushTokens').doc(targetUid).get();
  if (!tokenSnap.exists) {
    return {
      sent: false,
      deliveredCount: 0,
      failedCount: 0,
      prunedCount: 0,
      reason: 'No registered push token document for target user.',
    };
  }

  const tokenData = tokenSnap.data() || {};
  if (tokenData.uid && tokenData.uid !== targetUid) {
    return {
      sent: false,
      deliveredCount: 0,
      failedCount: 0,
      prunedCount: 0,
      reason: 'Push token document UID mismatch.',
    };
  }

  const rawTokens = Array.isArray(tokenData.tokens) ? tokenData.tokens : [];
  const validTokens = [...new Set(rawTokens.filter(isValidExpoPushToken))];

  if (validTokens.length === 0) {
    return {
      sent: false,
      deliveredCount: 0,
      failedCount: 0,
      prunedCount: 0,
      reason: 'Target user has no active valid Expo push tokens.',
    };
  }

  const messages = validTokens.map((token) => ({
    to: token,
    sound: 'default',
    title,
    body,
    data,
    channelId,
    priority: 'high',
  }));

  let deliveredCount = 0;
  let failedCount = 0;
  const deadTokens = [];

  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const response = await fetchImpl(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });

    if (!response.ok) {
      throw new NotificationHttpError(
        502,
        `Expo Push API returned HTTP ${response.status}.`
      );
    }

    const parsed = await response.json().catch(() => ({}));
    const tickets = Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed)
      ? parsed
      : [];

    chunk.forEach((msg, idx) => {
      const ticket = tickets[idx];
      if (ticket?.status === 'ok') {
        deliveredCount += 1;
      } else {
        failedCount += 1;
        if (ticket?.details?.error === 'DeviceNotRegistered') {
          deadTokens.push(msg.to);
        }
      }
    });
  }

  const prunedCount = await pruneInvalidTokens({
    db,
    targetUid,
    deadTokens,
    serverTimestamp,
  });

  return {
    sent: deliveredCount > 0,
    deliveredCount,
    failedCount,
    prunedCount,
  };
}

/**
 * Notifies the authoritative buyer (customer or dealer) of an order's current Firestore orderStatus.
 */
async function notifyOrderStatusChange({ orderId }, deps = getDefaultDeps()) {
  const cleanOrderId = String(orderId || '').trim();
  if (!cleanOrderId) {
    throw new NotificationHttpError(400, 'orderId is required.');
  }

  const orderSnap = await deps.db.collection('orders').doc(cleanOrderId).get();
  if (!orderSnap.exists) {
    throw new NotificationHttpError(404, 'Order not found.');
  }

  const order = orderSnap.data() || {};
  const verifiedStatus = String(order.orderStatus || '').trim();
  if (!VALID_ORDER_STATUSES.includes(verifiedStatus)) {
    throw new NotificationHttpError(400, 'Order has an invalid or unsupported orderStatus.');
  }

  const targetUid =
    order.orderType === 'dealer'
      ? order.dealerUid || order.userId
      : order.customerUid || order.userId;

  if (!targetUid) {
    throw new NotificationHttpError(400, 'Order owner UID could not be resolved.');
  }

  const displayOrderId = order.orderId || cleanOrderId;
  const result = await dispatchToUserDevices(
    {
      targetUid,
      title: `Order ${displayOrderId} Update`,
      body: `Your Califnco order ${displayOrderId} is now ${verifiedStatus}.`,
      data: {
        type: 'order_status',
        orderId: displayOrderId,
        status: verifiedStatus,
        targetScreen: 'OrderDetails',
      },
    },
    deps
  );

  return {
    ...result,
    targetUid,
    orderId: displayOrderId,
    verifiedStatus,
  };
}

/**
 * Notifies the authoritative customer of a service booking's current Firestore status.
 */
async function notifyServiceStatusChange({ bookingId }, deps = getDefaultDeps()) {
  const cleanBookingId = String(bookingId || '').trim();
  if (!cleanBookingId) {
    throw new NotificationHttpError(400, 'bookingId is required.');
  }

  const bookingSnap = await deps.db
    .collection('serviceBookings')
    .doc(cleanBookingId)
    .get();
  if (!bookingSnap.exists) {
    throw new NotificationHttpError(404, 'Service booking not found.');
  }

  const booking = bookingSnap.data() || {};
  const verifiedStatus = String(booking.status || '').trim();
  if (!VALID_SERVICE_STATUSES.includes(verifiedStatus)) {
    throw new NotificationHttpError(400, 'Service booking has an unsupported status.');
  }

  const targetUid = booking.customerId;
  if (!targetUid) {
    throw new NotificationHttpError(400, 'Service booking customerId is missing.');
  }

  const displayBookingId = booking.bookingId || cleanBookingId;
  const serviceLabel = booking.serviceType || 'Water Purifier Service';

  const result = await dispatchToUserDevices(
    {
      targetUid,
      title: 'Service Request Update',
      body: `Your ${serviceLabel} (${displayBookingId}) is now ${verifiedStatus}.`,
      data: {
        type: 'service_status',
        bookingId: displayBookingId,
        status: verifiedStatus,
        targetScreen: 'ServiceDetails',
      },
    },
    deps
  );

  return {
    ...result,
    targetUid,
    bookingId: displayBookingId,
    verifiedStatus,
  };
}

/**
 * Notifies an existing Dealer when their authoritative Firestore dealerStatus becomes approved or rejected.
 */
async function notifyDealerStatusChange({ dealerUid }, deps = getDefaultDeps()) {
  const cleanDealerUid = String(dealerUid || '').trim();
  if (!cleanDealerUid) {
    throw new NotificationHttpError(400, 'dealerUid is required.');
  }

  const userSnap = await deps.db.collection('users').doc(cleanDealerUid).get();
  if (!userSnap.exists) {
    throw new NotificationHttpError(404, 'Dealer account not found.');
  }

  const user = userSnap.data() || {};
  if (user.role !== 'dealer') {
    throw new NotificationHttpError(400, 'Target user is not a dealer account.');
  }

  const verifiedStatus = String(user.dealerStatus || 'pending').trim();
  if (!['approved', 'rejected'].includes(verifiedStatus)) {
    return {
      sent: false,
      deliveredCount: 0,
      failedCount: 0,
      prunedCount: 0,
      targetUid: cleanDealerUid,
      verifiedStatus,
      reason: 'Notification is only sent when dealerStatus is approved or rejected.',
    };
  }

  const isApproved = verifiedStatus === 'approved';
  const title = isApproved
    ? 'Dealer Account Approved'
    : 'Dealer Application Update';
  const body = isApproved
    ? 'Your Califnco dealer account is approved! Wholesale pricing and bulk ordering are now unlocked.'
    : 'Your Califnco dealer application status was updated to Rejected. Contact Califnco support for assistance.';

  const result = await dispatchToUserDevices(
    {
      targetUid: cleanDealerUid,
      title,
      body,
      data: {
        type: 'dealer_status',
        dealerUid: cleanDealerUid,
        dealerStatus: verifiedStatus,
        targetScreen: 'DealerDashboard',
      },
    },
    deps
  );

  return {
    ...result,
    targetUid: cleanDealerUid,
    verifiedStatus,
  };
}

module.exports = {
  EXPO_PUSH_ENDPOINT,
  NotificationHttpError,
  isValidExpoPushToken,
  notifyOrderStatusChange,
  notifyServiceStatusChange,
  notifyDealerStatusChange,
};

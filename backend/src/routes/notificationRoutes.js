const express = require('express');
const verifyFirebaseToken = require('../middleware/verifyFirebaseToken');
const requireAdmin = require('../middleware/requireAdmin');
const {
  NotificationHttpError,
  notifyOrderStatusChange,
  notifyServiceStatusChange,
  notifyDealerStatusChange,
} = require('../services/notificationService');

const router = express.Router();
const adminOnly = [verifyFirebaseToken, requireAdmin()];

function handleNotificationError(res, error) {
  if (error instanceof NotificationHttpError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  console.error('[Notification Route Error]', error.message);
  return res.status(500).json({
    error: 'Push notification dispatch failed.',
  });
}

/**
 * POST /api/notifications/order-status
 * Admin-only: reads authoritative orderStatus & owner UID from Firestore and notifies buyer.
 */
router.post('/notifications/order-status', ...adminOnly, async (req, res) => {
  try {
    const result = await notifyOrderStatusChange({
      orderId: req.body?.orderId,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleNotificationError(res, error);
  }
});

/**
 * POST /api/notifications/service-status
 * Admin-only: reads authoritative serviceBooking status & customerId from Firestore and notifies customer.
 */
router.post('/notifications/service-status', ...adminOnly, async (req, res) => {
  try {
    const result = await notifyServiceStatusChange({
      bookingId: req.body?.bookingId,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleNotificationError(res, error);
  }
});

/**
 * POST /api/notifications/dealer-status
 * Admin-only: reads authoritative dealerStatus from Firestore and notifies dealer when approved/rejected.
 */
router.post('/notifications/dealer-status', ...adminOnly, async (req, res) => {
  try {
    const result = await notifyDealerStatusChange({
      dealerUid: req.body?.dealerUid,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleNotificationError(res, error);
  }
});

module.exports = router;

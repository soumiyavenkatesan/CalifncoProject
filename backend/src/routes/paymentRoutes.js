const express = require('express');
const verifyFirebaseToken = require('../middleware/verifyFirebaseToken');
const {
  PaymentHttpError,
  createRazorpayOrderForUser,
  verifyRazorpayPaymentForUser,
  recordPaymentAttemptOutcome,
} = require('../services/paymentService');

const router = express.Router();

function handleRouteError(res, error) {
  if (error instanceof PaymentHttpError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  console.error('[Payment Route Error]', error.message);
  return res.status(500).json({
    error: 'Payment service failed. Please check backend logs and try again.',
  });
}

/**
 * POST /api/payments/create-order
 * Creates a Razorpay Test Order using the verified Firestore order total.
 */
router.post('/payments/create-order', verifyFirebaseToken, async (req, res) => {
  try {
    const result = await createRazorpayOrderForUser({
      orderId: req.body?.orderId,
      userUid: req.user.uid,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleRouteError(res, error);
  }
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay HMAC-SHA256 signature and payment details before marking paid.
 */
router.post('/payments/verify', verifyFirebaseToken, async (req, res) => {
  try {
    const result = await verifyRazorpayPaymentForUser({
      orderId: req.body?.orderId,
      userUid: req.user.uid,
      razorpayOrderId: req.body?.razorpayOrderId,
      razorpayPaymentId: req.body?.razorpayPaymentId,
      razorpaySignature: req.body?.razorpaySignature,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleRouteError(res, error);
  }
});

/**
 * POST /api/payments/record-attempt
 * Records a failed or cancelled Razorpay payment attempt without marking it paid.
 */
router.post('/payments/record-attempt', verifyFirebaseToken, async (req, res) => {
  try {
    const result = await recordPaymentAttemptOutcome({
      orderId: req.body?.orderId,
      userUid: req.user.uid,
      razorpayOrderId: req.body?.razorpayOrderId,
      outcome: req.body?.outcome,
      reason: req.body?.reason,
      razorpayPaymentId: req.body?.razorpayPaymentId,
    });
    return res.status(200).json(result);
  } catch (error) {
    return handleRouteError(res, error);
  }
});

module.exports = router;

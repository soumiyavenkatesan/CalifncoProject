const express = require('express');
const verifyFirebaseToken = require('../middleware/verifyFirebaseToken');
const {
  PaymentHttpError,
  createRazorpayOrderForUser,
  verifyRazorpayPaymentForUser,
  recordPaymentAttemptOutcome,
} = require('../services/paymentService');

const router = express.Router();

function sanitizeLogText(value, maxLen = 200) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\bBearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\brzp_(?:test|live)_[A-Za-z0-9]+/g, 'rzp_[REDACTED]')
    .trim()
    .slice(0, maxLen);
}

function handleRouteError(res, error) {
  if (error instanceof PaymentHttpError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  // Razorpay Node SDK rejects with a plain object `{ statusCode, error: { code, description, source, step, reason, field } }`.
  if (error && typeof error === 'object' && error.error && typeof error.error === 'object') {
    const gatewayStatus = Number.isInteger(Number(error.statusCode))
      ? Number(error.statusCode)
      : 502;
    const code = sanitizeLogText(error.error.code || 'RAZORPAY_ERROR', 64) || 'RAZORPAY_ERROR';
    const description =
      sanitizeLogText(error.error.description || error.error.reason || '', 200) ||
      'Payment gateway error';
    const reason = sanitizeLogText(error.error.reason || 'none', 80) || 'none';
    const source = sanitizeLogText(error.error.source || 'none', 64) || 'none';
    const step = sanitizeLogText(error.error.step || 'none', 64) || 'none';
    const field = sanitizeLogText(error.error.field || 'none', 64) || 'none';

    console.error(
      `[Payment Route Error] Razorpay API error (status=${gatewayStatus}, code=${code}, reason=${reason}, source=${source}, step=${step}, field=${field}): ${description}`
    );

    if (gatewayStatus === 400) {
      return res.status(400).json({
        error: `Payment request could not be processed: ${description}`,
      });
    }

    return res.status(502).json({
      error: 'Payment gateway is temporarily unable to process this request. Please try again shortly.',
    });
  }

  if (error instanceof Error || (error && typeof error.message === 'string' && error.message.trim())) {
    const name = sanitizeLogText(error.name || 'Error', 64) || 'Error';
    const message = sanitizeLogText(error.message, 200) || 'Unknown error';
    console.error(`[Payment Route Error] ${name}: ${message}`);
    return res.status(500).json({
      error: 'Payment service failed. Please check backend logs and try again.',
    });
  }

  const fallbackSummary =
    typeof error === 'string' && error.trim()
      ? sanitizeLogText(error, 200)
      : `Unexpected ${error === null ? 'null' : typeof error} error thrown`;
  console.error(`[Payment Route Error] ${fallbackSummary}`);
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

router.handleRouteError = handleRouteError;
module.exports = router;

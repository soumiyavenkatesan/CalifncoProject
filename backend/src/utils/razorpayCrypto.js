const crypto = require('crypto');

/**
 * Generates the Razorpay HMAC-SHA256 signature for `razorpay_order_id|razorpay_payment_id`.
 */
function computeRazorpaySignature({ razorpayOrderId, razorpayPaymentId, keySecret }) {
  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  return crypto.createHmac('sha256', keySecret).update(payload).digest('hex');
}

/**
 * Timing-safe verification of a Razorpay Checkout payment signature.
 * Never compares strings with `===` to prevent timing side-channel leaks.
 */
function verifyRazorpaySignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret,
}) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !keySecret) {
    return false;
  }

  const expectedHex = computeRazorpaySignature({
    razorpayOrderId,
    razorpayPaymentId,
    keySecret,
  });

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  let providedBuf;
  try {
    providedBuf = Buffer.from(String(razorpaySignature).trim(), 'hex');
  } catch (_err) {
    return false;
  }

  if (expectedBuf.length !== providedBuf.length || expectedBuf.length === 0) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Converts rupees (INR) stored in Firestore into integer paise for Razorpay Orders API.
 */
function toPaise(amountInRupees) {
  const numeric = Number(amountInRupees);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new Error('Order amount must be a positive number.');
  }
  return Math.round(numeric * 100);
}

module.exports = {
  computeRazorpaySignature,
  verifyRazorpaySignature,
  toPaise,
};

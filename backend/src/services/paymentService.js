const { admin, getAdminDb } = require('../config/firebaseAdmin');
const { getRazorpayClient } = require('../config/razorpayClient');
const { validateRazorpayTestConfig } = require('../config/env');
const { toPaise, verifyRazorpaySignature } = require('../utils/razorpayCrypto');

class PaymentHttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getDefaultDeps() {
  const { keyId, keySecret } = validateRazorpayTestConfig();
  return {
    db: getAdminDb(),
    razorpay: getRazorpayClient(),
    keyId,
    keySecret,
    serverTimestamp: () => admin.firestore.FieldValue.serverTimestamp(),
  };
}

/**
 * Creates a Razorpay Test Order using the authoritative totalAmount from Firestore.
 * Never trusts client-submitted amounts or currencies.
 */
async function createRazorpayOrderForUser(
  { orderId, userUid },
  deps = getDefaultDeps()
) {
  const cleanOrderId = (orderId || '').trim();
  if (!cleanOrderId) {
    throw new PaymentHttpError(400, 'orderId is required.');
  }

  const { db, razorpay, keyId, serverTimestamp } = deps;
  const orderRef = db.collection('orders').doc(cleanOrderId);
  const orderSnap = await orderRef.get();

  if (!orderSnap.exists) {
    throw new PaymentHttpError(404, 'Order not found.');
  }

  const order = orderSnap.data();

  if (order.userId !== userUid) {
    throw new PaymentHttpError(403, 'You are not authorized to pay for this order.');
  }

  if (order.paymentStatus === 'paid') {
    throw new PaymentHttpError(409, 'This order has already been paid.');
  }

  if (order.orderStatus === 'Cancelled') {
    throw new PaymentHttpError(400, 'Cannot initiate payment for a cancelled order.');
  }

  const amountPaise = toPaise(order.totalAmount);

  const rzpOrder = await razorpay.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: cleanOrderId,
    notes: {
      califncoOrderId: cleanOrderId,
      buyerUid: userUid,
      orderType: order.orderType || 'customer',
    },
  });

  await orderRef.update({
    razorpayOrderId: rzpOrder.id,
    currency: rzpOrder.currency || 'INR',
    paymentStatus: 'pending',
    paymentFailureReason: null,
    updatedAt: serverTimestamp(),
  });

  return {
    orderId: cleanOrderId,
    razorpayOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    amountInRupees: Number(order.totalAmount),
    currency: rzpOrder.currency || 'INR',
    keyId,
    orderType: order.orderType || 'customer',
    prefill: {
      name: order.buyerName || '',
      email: order.buyerEmail || '',
      contact: order.buyerPhone || '',
    },
  };
}

/**
 * Verifies a Razorpay payment signature (HMAC-SHA256) and double-checks the payment
 * directly with Razorpay's API (order_id, amount, currency, status) before updating Firestore.
 */
async function verifyRazorpayPaymentForUser(
  {
    orderId,
    userUid,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  },
  deps = getDefaultDeps()
) {
  const cleanOrderId = (orderId || '').trim();
  const cleanRzpOrderId = (razorpayOrderId || '').trim();
  const cleanRzpPaymentId = (razorpayPaymentId || '').trim();
  const cleanSignature = (razorpaySignature || '').trim();

  if (!cleanOrderId || !cleanRzpOrderId || !cleanRzpPaymentId || !cleanSignature) {
    throw new PaymentHttpError(
      400,
      'Missing required Razorpay payment verification fields.'
    );
  }

  const { db, razorpay, keySecret, serverTimestamp } = deps;
  const orderRef = db.collection('orders').doc(cleanOrderId);

  // 1. Pre-check order state and ownership
  const preSnap = await orderRef.get();
  if (!preSnap.exists) {
    throw new PaymentHttpError(404, 'Order not found.');
  }

  const order = preSnap.data();
  if (order.userId !== userUid) {
    throw new PaymentHttpError(403, 'You are not authorized to verify this order.');
  }

  // Idempotent duplicate callback handling
  if (order.paymentStatus === 'paid') {
    if (order.razorpayPaymentId === cleanRzpPaymentId) {
      return {
        alreadyVerified: true,
        paymentStatus: 'paid',
        orderId: cleanOrderId,
        razorpayOrderId: order.razorpayOrderId,
        razorpayPaymentId: order.razorpayPaymentId,
        paymentMethod: order.paymentMethod || 'razorpay',
        amountPaid: order.amountPaid || Number(order.totalAmount),
        currency: order.currency || 'INR',
      };
    }
    throw new PaymentHttpError(
      409,
      'Order has already been paid with another transaction.'
    );
  }

  if (order.razorpayOrderId !== cleanRzpOrderId) {
    throw new PaymentHttpError(
      400,
      'Razorpay order ID does not match the active payment attempt for this order.'
    );
  }

  // 2. Cryptographic HMAC-SHA256 signature verification
  const isValidSignature = verifyRazorpaySignature({
    razorpayOrderId: cleanRzpOrderId,
    razorpayPaymentId: cleanRzpPaymentId,
    razorpaySignature: cleanSignature,
    keySecret,
  });

  if (!isValidSignature) {
    await orderRef.update({
      paymentStatus: 'failed',
      paymentFailureReason: 'Invalid Razorpay payment signature.',
      updatedAt: serverTimestamp(),
    });
    throw new PaymentHttpError(400, 'Payment signature verification failed.');
  }

  // 3. Server-to-server Razorpay API verification of amount, currency, order link, and status
  const rzpPayment = await razorpay.payments.fetch(cleanRzpPaymentId);
  if (!rzpPayment || rzpPayment.order_id !== cleanRzpOrderId) {
    await orderRef.update({
      paymentStatus: 'failed',
      paymentFailureReason: 'Razorpay payment does not belong to this order.',
      updatedAt: serverTimestamp(),
    });
    throw new PaymentHttpError(400, 'Payment order mismatch.');
  }

  const expectedPaise = toPaise(order.totalAmount);
  const actualPaise = Number(rzpPayment.amount);
  const currency = String(rzpPayment.currency || '').toUpperCase();

  if (currency !== 'INR' || actualPaise !== expectedPaise) {
    await orderRef.update({
      paymentStatus: 'failed',
      paymentFailureReason: 'Paid amount or currency did not match order total.',
      updatedAt: serverTimestamp(),
    });
    throw new PaymentHttpError(
      400,
      'Paid amount or currency mismatch detected.'
    );
  }

  const allowedStatuses = ['captured', 'authorized'];
  if (!allowedStatuses.includes(rzpPayment.status)) {
    await orderRef.update({
      paymentStatus: 'failed',
      paymentFailureReason: `Payment status is "${rzpPayment.status}".`,
      updatedAt: serverTimestamp(),
    });
    throw new PaymentHttpError(
      400,
      `Payment was not completed (status: ${rzpPayment.status}).`
    );
  }

  // 4. Atomic Firestore transaction to mark order paid (prevents race/replay conditions)
  const paymentMethod = rzpPayment.method || 'razorpay_test';
  const amountPaid = actualPaise / 100;

  const txResult = await db.runTransaction(async (transaction) => {
    const freshSnap = await transaction.get(orderRef);
    const freshOrder = freshSnap.data();

    if (freshOrder.paymentStatus === 'paid') {
      if (freshOrder.razorpayPaymentId === cleanRzpPaymentId) {
        return {
          alreadyVerified: true,
          paymentStatus: 'paid',
          orderId: cleanOrderId,
          razorpayOrderId: freshOrder.razorpayOrderId,
          razorpayPaymentId: freshOrder.razorpayPaymentId,
          paymentMethod: freshOrder.paymentMethod || paymentMethod,
          amountPaid: freshOrder.amountPaid || amountPaid,
          currency: freshOrder.currency || currency,
        };
      }
      throw new PaymentHttpError(
        409,
        'Order has already been paid with another transaction.'
      );
    }

    transaction.update(orderRef, {
      paymentStatus: 'paid',
      paymentMethod,
      razorpayOrderId: cleanRzpOrderId,
      razorpayPaymentId: cleanRzpPaymentId,
      currency,
      amountPaid,
      paymentVerifiedAt: serverTimestamp(),
      paymentFailureReason: null,
      updatedAt: serverTimestamp(),
    });

    return {
      alreadyVerified: false,
      paymentStatus: 'paid',
      orderId: cleanOrderId,
      razorpayOrderId: cleanRzpOrderId,
      razorpayPaymentId: cleanRzpPaymentId,
      paymentMethod,
      amountPaid,
      currency,
    };
  });

  return txResult;
}

/**
 * Records a failed or cancelled payment attempt without ever marking the order as paid.
 */
async function recordPaymentAttemptOutcome(
  {
    orderId,
    userUid,
    razorpayOrderId,
    outcome,
    reason,
    razorpayPaymentId,
  },
  deps = getDefaultDeps()
) {
  const cleanOrderId = (orderId || '').trim();
  if (!cleanOrderId) {
    throw new PaymentHttpError(400, 'orderId is required.');
  }

  if (outcome !== 'failed' && outcome !== 'cancelled') {
    throw new PaymentHttpError(
      400,
      'Outcome must be strictly "failed" or "cancelled".'
    );
  }

  const { db, serverTimestamp } = deps;
  const orderRef = db.collection('orders').doc(cleanOrderId);

  return db.runTransaction(async (transaction) => {
    const snap = await transaction.get(orderRef);
    if (!snap.exists) {
      throw new PaymentHttpError(404, 'Order not found.');
    }

    const order = snap.data();
    if (order.userId !== userUid) {
      throw new PaymentHttpError(403, 'Not authorized to update this order.');
    }

    // Never overwrite a verified paid order with failed/cancelled.
    if (order.paymentStatus === 'paid') {
      return {
        orderId: cleanOrderId,
        paymentStatus: 'paid',
        ignored: true,
      };
    }

    transaction.update(orderRef, {
      paymentStatus: outcome,
      ...(razorpayOrderId ? { razorpayOrderId } : {}),
      ...(razorpayPaymentId ? { lastAttemptPaymentId: razorpayPaymentId } : {}),
      paymentFailureReason:
        (reason || '').trim() ||
        (outcome === 'cancelled'
          ? 'Payment cancelled by user.'
          : 'Payment failed in Razorpay test checkout.'),
      updatedAt: serverTimestamp(),
    });

    return {
      orderId: cleanOrderId,
      paymentStatus: outcome,
      ignored: false,
    };
  });
}

module.exports = {
  PaymentHttpError,
  createRazorpayOrderForUser,
  verifyRazorpayPaymentForUser,
  recordPaymentAttemptOutcome,
};

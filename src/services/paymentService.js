import { doc, getDoc } from 'firebase/firestore';

import { getApiBaseUrl } from '../config/api';
import { auth, db } from '../config/firebase';

const REQUEST_TIMEOUT_MS = 15000;

async function authorizedPost(endpoint, body) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to complete payment.');
  }

  const idToken = await currentUser.getIdToken();
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data?.error || `Payment server error (HTTP ${response.status}).`
      );
    }

    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(
        `Payment server timed out at ${baseUrl}. Make sure the backend server is running and your iPhone is on the same Wi-Fi.`
      );
    }
    if (
      typeof error?.message === 'string' &&
      error.message.toLowerCase().includes('network request failed')
    ) {
      throw new Error(
        `Cannot connect to Califnco payment backend (${baseUrl}). Start "npm start" inside backend/ and keep your phone on the same Wi-Fi.`
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls the trusted backend to create a Razorpay Test Order using the verified Firestore total.
 */
export async function createPaymentOrder(orderId) {
  return authorizedPost('/api/payments/create-order', { orderId });
}

/**
 * Sends Razorpay checkout callback fields to the trusted backend for HMAC-SHA256
 * signature verification and server-side Firestore payment update.
 */
export async function verifyPayment({
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  return authorizedPost('/api/payments/verify', {
    orderId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });
}

/**
 * Records a failed or cancelled payment attempt on the backend (never marks paid).
 */
export async function recordPaymentAttempt({
  orderId,
  razorpayOrderId,
  outcome,
  reason,
  razorpayPaymentId,
}) {
  return authorizedPost('/api/payments/record-attempt', {
    orderId,
    razorpayOrderId,
    outcome,
    reason,
    razorpayPaymentId,
  });
}

/**
 * Re-reads an order document from Firestore after server-side payment verification.
 */
export async function fetchOrderById(orderId) {
  const snap = await getDoc(doc(db, 'orders', orderId));
  if (!snap.exists()) {
    return null;
  }
  return { id: snap.id, ...snap.data() };
}

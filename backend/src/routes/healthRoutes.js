const express = require('express');
const {
  loadFirebaseServiceAccount,
  validateRazorpayTestConfig,
} = require('../config/env');

const router = express.Router();
const IPIFY_ENDPOINT = 'https://api.ipify.org?format=json';

function sanitizeDiagnosticIp(rawIp) {
  const candidate = String(rawIp || '').trim();
  return /^[0-9a-fA-F:.]{3,64}$/.test(candidate) ? candidate : 'unknown';
}

async function logOutboundIpDiagnostic(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    console.warn('[Diagnostic] Outbound IP check unavailable: fetch not supported.');
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetchImpl(IPIFY_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn(`[Diagnostic] Outbound IP lookup failed with HTTP ${response.status}.`);
      return;
    }

    const data = await response.json().catch(() => ({}));
    const ip = sanitizeDiagnosticIp(data?.ip);
    console.log(`[Diagnostic] Render outbound IP: ${ip}`);
  } catch (error) {
    const reason =
      error?.name === 'AbortError'
        ? 'request timed out'
        : String(error?.message || 'unknown error').replace(/[\r\n\t]+/g, ' ').slice(0, 120);
    console.warn(`[Diagnostic] Outbound IP lookup failed: ${reason}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Safe health & configuration readiness endpoint.
 * Reports only boolean readiness and test mode — NEVER exposes secrets, keys, or server IPs.
 * When `?diag=ip` is passed, logs the server outbound IP privately to server logs only.
 */
function createHealthHandler(fetchImpl = globalThis.fetch) {
  return async function healthHandler(req, res) {
    if (String(req.query?.diag || '').trim() === 'ip') {
      await logOutboundIpDiagnostic(fetchImpl);
    }

    let razorpayReady = false;
    let razorpayMessage = '';
    try {
      validateRazorpayTestConfig();
      razorpayReady = true;
    } catch (error) {
      razorpayMessage = error.message;
    }

    let firebaseReady = false;
    let firebaseMessage = '';
    try {
      loadFirebaseServiceAccount();
      firebaseReady = true;
    } catch (error) {
      firebaseMessage = error.message;
    }

    return res.status(200).json({
      ok: true,
      service: 'califnco-payment-backend',
      mode: 'test',
      razorpayConfigured: razorpayReady,
      firebaseConfigured: firebaseReady,
      ...(razorpayReady ? {} : { razorpayIssue: razorpayMessage }),
      ...(firebaseReady ? {} : { firebaseIssue: firebaseMessage }),
    });
  };
}

router.get('/health', createHealthHandler());
router.createHealthHandler = createHealthHandler;

module.exports = router;

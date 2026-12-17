const express = require('express');
const {
  loadFirebaseServiceAccount,
  validateRazorpayTestConfig,
} = require('../config/env');

const router = express.Router();

/**
 * Safe health & configuration readiness endpoint.
 * Reports only boolean readiness and test mode — NEVER exposes secrets or keys.
 */
router.get('/health', (_req, res) => {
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
});

module.exports = router;

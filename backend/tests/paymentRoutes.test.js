const test = require('node:test');
const assert = require('node:assert/strict');

const paymentRoutes = require('../src/routes/paymentRoutes');
const { PaymentHttpError } = require('../src/services/paymentService');

function createMockRes() {
  const result = { statusCode: 200, body: null };
  return {
    result,
    res: {
      status(code) {
        result.statusCode = code;
        return this;
      },
      json(payload) {
        result.body = payload;
        return this;
      },
    },
  };
}

function captureConsoleError(fn) {
  const logs = [];
  const original = console.error;
  console.error = (...args) => {
    logs.push(args.join(' '));
  };
  try {
    fn();
  } finally {
    console.error = original;
  }
  return logs;
}

test('handleRouteError preserves PaymentHttpError status and message', () => {
  const { res, result } = createMockRes();
  const logs = captureConsoleError(() => {
    paymentRoutes.handleRouteError(res, new PaymentHttpError(403, 'Not authorized.'));
  });

  assert.equal(result.statusCode, 403);
  assert.deepEqual(result.body, { error: 'Not authorized.' });
  assert.equal(logs.length, 0);
});

test('handleRouteError extracts Razorpay 401 SDK plain object safely without logging undefined or secrets', () => {
  const { res, result } = createMockRes();
  const razorpayAuthErr = {
    statusCode: 401,
    error: {
      code: 'BAD_REQUEST_ERROR',
      description: 'Authentication failed for key rzp_test_SecretLeak1234',
      reason: 'invalid_api_key',
      source: 'business',
      step: 'payment_initiation',
      field: 'key_id',
    },
  };

  const logs = captureConsoleError(() => {
    paymentRoutes.handleRouteError(res, razorpayAuthErr);
  });

  assert.equal(result.statusCode, 502);
  assert.match(result.body.error, /Payment gateway is temporarily unable/i);
  assert.equal(logs.length, 1);
  assert.doesNotMatch(logs[0], /undefined/);
  assert.doesNotMatch(logs[0], /rzp_test_SecretLeak1234/);
  assert.match(logs[0], /status=401/);
  assert.match(logs[0], /code=BAD_REQUEST_ERROR/);
  assert.match(logs[0], /reason=invalid_api_key/);
  assert.match(logs[0], /source=business/);
  assert.match(logs[0], /step=payment_initiation/);
  assert.match(logs[0], /field=key_id/);
  assert.match(logs[0], /Authentication failed/);
});

test('handleRouteError returns 400 user-friendly message for Razorpay 400 validation errors', () => {
  const { res, result } = createMockRes();
  const razorpayBadReq = {
    statusCode: 400,
    error: {
      code: 'BAD_REQUEST_ERROR',
      description: 'Amount exceeds maximum amount allowed.',
    },
  };

  const logs = captureConsoleError(() => {
    paymentRoutes.handleRouteError(res, razorpayBadReq);
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.body.error, /Amount exceeds maximum amount allowed/);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /status=400/);
});

test('handleRouteError handles standard Error, null, string, and empty object safely', () => {
  for (const [sample, expectedPattern] of [
    [new Error('Firestore timeout with Bearer abc.def.ghi'), /Error: Firestore timeout with Bearer \[REDACTED\]/],
    [null, /Unexpected null error thrown/],
    ['plain string failure', /plain string failure/],
    [{}, /Unexpected object error thrown/],
  ]) {
    const { res, result } = createMockRes();
    const logs = captureConsoleError(() => {
      paymentRoutes.handleRouteError(res, sample);
    });

    assert.equal(result.statusCode, 500);
    assert.equal(
      result.body.error,
      'Payment service failed. Please check backend logs and try again.'
    );
    assert.equal(logs.length, 1);
    assert.doesNotMatch(logs[0], /\bundefined\b/);
    assert.match(logs[0], expectedPattern);
  }
});

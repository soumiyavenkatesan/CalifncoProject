const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { validateRazorpayTestConfig } = require('../src/config/env');
const {
  computeRazorpaySignature,
  verifyRazorpaySignature,
  toPaise,
} = require('../src/utils/razorpayCrypto');

test('validateRazorpayTestConfig accepts rzp_test_ keys and blocks live or placeholder keys', () => {
  const valid = validateRazorpayTestConfig({
    RAZORPAY_KEY_ID: 'rzp_test_1234567890abcdef',
    RAZORPAY_KEY_SECRET: 'test_secret_value_123',
  });
  assert.equal(valid.keyId, 'rzp_test_1234567890abcdef');

  assert.throws(() => {
    validateRazorpayTestConfig({
      RAZORPAY_KEY_ID: 'rzp_live_1234567890abcdef',
      RAZORPAY_KEY_SECRET: 'live_secret',
    });
  }, /Only Razorpay Test Mode keys/);

  assert.throws(() => {
    validateRazorpayTestConfig({
      RAZORPAY_KEY_ID: 'rzp_test_REPLACE_WITH_YOUR_TEST_KEY_ID',
      RAZORPAY_KEY_SECRET: 'REPLACE_WITH_YOUR_TEST_KEY_SECRET',
    });
  }, /missing or still set to the placeholder/);
});

test('verifyRazorpaySignature passes for valid HMAC-SHA256 and fails for tampered payloads', () => {
  const keySecret = 'my_test_secret_key';
  const razorpayOrderId = 'order_Test12345';
  const razorpayPaymentId = 'pay_Test67890';

  const signature = computeRazorpaySignature({
    razorpayOrderId,
    razorpayPaymentId,
    keySecret,
  });

  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: signature,
      keySecret,
    }),
    true
  );

  // Tampered payment ID must fail
  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId: 'pay_Tampered',
      razorpaySignature: signature,
      keySecret,
    }),
    false
  );

  // Tampered signature must fail
  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: '0'.repeat(signature.length),
      keySecret,
    }),
    false
  );

  // Missing fields must fail
  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: '',
      keySecret,
    }),
    false
  );
});

test('toPaise converts rupees accurately and rejects non-positive amounts', () => {
  assert.equal(toPaise(15990), 1599000);
  assert.equal(toPaise(499.5), 49950);
  assert.throws(() => toPaise(0), /positive number/);
  assert.throws(() => toPaise(-100), /positive number/);
});

test('frontend src/ contains zero Razorpay secrets or live keys', () => {
  const srcDir = path.resolve(__dirname, '../../src');
  const stack = [srcDir];
  const files = [];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.name.endsWith('.js')) {
        files.push(fullPath);
      }
    }
  }

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(content.includes('RAZORPAY_KEY_SECRET'), false, `Secret reference found in ${file}`);
    assert.equal(content.includes('rzp_live_'), false, `Live key found in ${file}`);
    assert.equal(content.includes('BEGIN PRIVATE KEY'), false, `Private key found in ${file}`);
  }
});

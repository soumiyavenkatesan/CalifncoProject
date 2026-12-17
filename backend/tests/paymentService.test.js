const test = require('node:test');
const assert = require('node:assert/strict');

const {
  PaymentHttpError,
  createRazorpayOrderForUser,
  verifyRazorpayPaymentForUser,
  recordPaymentAttemptOutcome,
} = require('../src/services/paymentService');
const { computeRazorpaySignature } = require('../src/utils/razorpayCrypto');

function createMockFirestore(initialOrders = {}) {
  const store = new Map(
    Object.entries(initialOrders).map(([id, data]) => [id, { ...data }])
  );

  function makeDocRef(id) {
    return {
      async get() {
        if (!store.has(id)) {
          return { exists: false, data: () => undefined };
        }
        return { exists: true, data: () => ({ ...store.get(id) }) };
      },
      async update(patch) {
        const current = store.get(id);
        store.set(id, { ...current, ...patch });
      },
      _id: id,
    };
  }

  return {
    collection(name) {
      assert.equal(name, 'orders');
      return {
        doc(id) {
          return makeDocRef(id);
        },
      };
    },
    async runTransaction(fn) {
      const tx = {
        async get(ref) {
          return ref.get();
        },
        update(ref, patch) {
          const current = store.get(ref._id);
          store.set(ref._id, { ...current, ...patch });
        },
      };
      return fn(tx);
    },
    _getRaw(id) {
      return store.get(id);
    },
  };
}

const KEY_ID = 'rzp_test_mock_key_id';
const KEY_SECRET = 'rzp_test_mock_secret_123';

test('Customer retail payment: create order + server verification marks order paid', async () => {
  const db = createMockFirestore({
    'CAL-20261217-CUST01': {
      orderId: 'CAL-20261217-CUST01',
      userId: 'cust_uid_1',
      orderType: 'customer',
      buyerName: 'Priya',
      buyerEmail: 'priya@example.com',
      buyerPhone: '9876543210',
      totalAmount: 15990,
      paymentStatus: 'pending',
      orderStatus: 'Pending',
    },
  });

  const razorpay = {
    orders: {
      async create(payload) {
        assert.equal(payload.amount, 1599000);
        assert.equal(payload.currency, 'INR');
        return { id: 'order_RzpCust01', amount: payload.amount, currency: 'INR' };
      },
    },
    payments: {
      async fetch(paymentId) {
        return {
          id: paymentId,
          order_id: 'order_RzpCust01',
          amount: 1599000,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
        };
      },
    },
  };

  const deps = {
    db,
    razorpay,
    keyId: KEY_ID,
    keySecret: KEY_SECRET,
    serverTimestamp: () => 'SERVER_TS',
  };

  const created = await createRazorpayOrderForUser(
    { orderId: 'CAL-20261217-CUST01', userUid: 'cust_uid_1' },
    deps
  );
  assert.equal(created.razorpayOrderId, 'order_RzpCust01');
  assert.equal(created.amount, 1599000);

  const signature = computeRazorpaySignature({
    razorpayOrderId: 'order_RzpCust01',
    razorpayPaymentId: 'pay_Cust01',
    keySecret: KEY_SECRET,
  });

  const verified = await verifyRazorpayPaymentForUser(
    {
      orderId: 'CAL-20261217-CUST01',
      userUid: 'cust_uid_1',
      razorpayOrderId: 'order_RzpCust01',
      razorpayPaymentId: 'pay_Cust01',
      razorpaySignature: signature,
    },
    deps
  );

  assert.equal(verified.paymentStatus, 'paid');
  assert.equal(verified.amountPaid, 15990);
  assert.equal(verified.paymentMethod, 'upi');

  const stored = db._getRaw('CAL-20261217-CUST01');
  assert.equal(stored.paymentStatus, 'paid');
  assert.equal(stored.orderStatus, 'Pending'); // Separate fulfilment status preserved
  assert.equal(stored.razorpayPaymentId, 'pay_Cust01');

  // Duplicate verification callback is idempotent for same paymentId
  const duplicate = await verifyRazorpayPaymentForUser(
    {
      orderId: 'CAL-20261217-CUST01',
      userUid: 'cust_uid_1',
      razorpayOrderId: 'order_RzpCust01',
      razorpayPaymentId: 'pay_Cust01',
      razorpaySignature: signature,
    },
    deps
  );
  assert.equal(duplicate.alreadyVerified, true);
});

test('Approved dealer wholesale payment uses verified wholesale totalAmount', async () => {
  const db = createMockFirestore({
    'CAL-20261217-DEAL01': {
      orderId: 'CAL-20261217-DEAL01',
      userId: 'dealer_uid_1',
      orderType: 'dealer',
      totalAmount: 23600,
      paymentStatus: 'pending',
      orderStatus: 'Pending',
    },
  });

  const deps = {
    db,
    razorpay: {
      orders: {
        async create(payload) {
          assert.equal(payload.amount, 2360000);
          return { id: 'order_RzpDeal01', amount: payload.amount, currency: 'INR' };
        },
      },
      payments: {
        async fetch(paymentId) {
          return {
            id: paymentId,
            order_id: 'order_RzpDeal01',
            amount: 2360000,
            currency: 'INR',
            status: 'captured',
            method: 'netbanking',
          };
        },
      },
    },
    keyId: KEY_ID,
    keySecret: KEY_SECRET,
    serverTimestamp: () => 'SERVER_TS',
  };

  await createRazorpayOrderForUser(
    { orderId: 'CAL-20261217-DEAL01', userUid: 'dealer_uid_1' },
    deps
  );

  const signature = computeRazorpaySignature({
    razorpayOrderId: 'order_RzpDeal01',
    razorpayPaymentId: 'pay_Deal01',
    keySecret: KEY_SECRET,
  });

  const verified = await verifyRazorpayPaymentForUser(
    {
      orderId: 'CAL-20261217-DEAL01',
      userUid: 'dealer_uid_1',
      razorpayOrderId: 'order_RzpDeal01',
      razorpayPaymentId: 'pay_Deal01',
      razorpaySignature: signature,
    },
    deps
  );

  assert.equal(verified.amountPaid, 23600);
  assert.equal(verified.paymentMethod, 'netbanking');
});

test('Failed, cancelled, retry, and replay-protection scenarios behave securely', async () => {
  const db = createMockFirestore({
    'CAL-20261217-RETRY1': {
      orderId: 'CAL-20261217-RETRY1',
      userId: 'cust_uid_2',
      orderType: 'customer',
      totalAmount: 1850,
      paymentStatus: 'pending',
      orderStatus: 'Pending',
      razorpayOrderId: 'order_RzpFail1',
    },
  });

  const deps = {
    db,
    razorpay: {
      orders: {
        async create(payload) {
          return { id: 'order_RzpRetry2', amount: payload.amount, currency: 'INR' };
        },
      },
      payments: {
        async fetch(paymentId) {
          if (paymentId === 'pay_MismatchAmt') {
            return {
              id: paymentId,
              order_id: 'order_RzpFail1',
              amount: 100, // tampered partial amount
              currency: 'INR',
              status: 'captured',
            };
          }
          return {
            id: paymentId,
            order_id: 'order_RzpRetry2',
            amount: 185000,
            currency: 'INR',
            status: 'captured',
            method: 'card',
          };
        },
      },
    },
    keyId: KEY_ID,
    keySecret: KEY_SECRET,
    serverTimestamp: () => 'SERVER_TS',
  };

  // 1. Unauthorized user blocked
  await assert.rejects(
    () =>
      createRazorpayOrderForUser(
        { orderId: 'CAL-20261217-RETRY1', userUid: 'other_attacker_uid' },
        deps
      ),
    (err) => err instanceof PaymentHttpError && err.statusCode === 403
  );

  // 2. Tampered signature rejected & marked failed
  await assert.rejects(
    () =>
      verifyRazorpayPaymentForUser(
        {
          orderId: 'CAL-20261217-RETRY1',
          userUid: 'cust_uid_2',
          razorpayOrderId: 'order_RzpFail1',
          razorpayPaymentId: 'pay_BadSig',
          razorpaySignature: 'deadbeef'.repeat(8),
        },
        deps
      ),
    /signature verification failed/
  );
  assert.equal(db._getRaw('CAL-20261217-RETRY1').paymentStatus, 'failed');

  // 3. Amount mismatch rejected even with valid HMAC signature
  const mismatchSig = computeRazorpaySignature({
    razorpayOrderId: 'order_RzpFail1',
    razorpayPaymentId: 'pay_MismatchAmt',
    keySecret: KEY_SECRET,
  });
  await assert.rejects(
    () =>
      verifyRazorpayPaymentForUser(
        {
          orderId: 'CAL-20261217-RETRY1',
          userUid: 'cust_uid_2',
          razorpayOrderId: 'order_RzpFail1',
          razorpayPaymentId: 'pay_MismatchAmt',
          razorpaySignature: mismatchSig,
        },
        deps
      ),
    /amount or currency mismatch/
  );

  // 4. User cancel recorded as cancelled (never paid)
  const cancelRes = await recordPaymentAttemptOutcome(
    {
      orderId: 'CAL-20261217-RETRY1',
      userUid: 'cust_uid_2',
      razorpayOrderId: 'order_RzpFail1',
      outcome: 'cancelled',
      reason: 'User closed checkout window',
    },
    deps
  );
  assert.equal(cancelRes.paymentStatus, 'cancelled');

  // 5. Retry creates a fresh Razorpay order and succeeds
  const retryOrder = await createRazorpayOrderForUser(
    { orderId: 'CAL-20261217-RETRY1', userUid: 'cust_uid_2' },
    deps
  );
  assert.equal(retryOrder.razorpayOrderId, 'order_RzpRetry2');

  const retrySig = computeRazorpaySignature({
    razorpayOrderId: 'order_RzpRetry2',
    razorpayPaymentId: 'pay_RetrySuccess',
    keySecret: KEY_SECRET,
  });

  const retryVerified = await verifyRazorpayPaymentForUser(
    {
      orderId: 'CAL-20261217-RETRY1',
      userUid: 'cust_uid_2',
      razorpayOrderId: 'order_RzpRetry2',
      razorpayPaymentId: 'pay_RetrySuccess',
      razorpaySignature: retrySig,
    },
    deps
  );
  assert.equal(retryVerified.paymentStatus, 'paid');

  // 6. Replay with a DIFFERENT payment ID after already paid is blocked (409)
  await assert.rejects(
    () =>
      verifyRazorpayPaymentForUser(
        {
          orderId: 'CAL-20261217-RETRY1',
          userUid: 'cust_uid_2',
          razorpayOrderId: 'order_RzpRetry2',
          razorpayPaymentId: 'pay_AnotherId',
          razorpaySignature: retrySig,
        },
        deps
      ),
    (err) => err instanceof PaymentHttpError && err.statusCode === 409
  );
});

const test = require('node:test');
const assert = require('node:assert/strict');

const healthRoutes = require('../src/routes/healthRoutes');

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

test('health endpoint without diag=ip never calls IP lookup and returns safe readiness JSON', async () => {
  let fetchCalled = false;
  const handler = healthRoutes.createHealthHandler(async () => {
    fetchCalled = true;
    return { ok: true, async json() { return { ip: '203.0.113.42' }; } };
  });

  const { res, result } = createMockRes();
  await handler({ query: {} }, res);

  assert.equal(fetchCalled, false);
  assert.equal(result.statusCode, 200);
  assert.equal(result.body.ok, true);
  assert.doesNotMatch(JSON.stringify(result.body), /203\.0\.113\.42/);
});

test('health endpoint with ?diag=ip logs outbound IP privately and keeps it out of HTTP response', async () => {
  const logs = [];
  const origLog = console.log;
  console.log = (...args) => logs.push(args.join(' '));

  try {
    const handler = healthRoutes.createHealthHandler(async () => ({
      ok: true,
      async json() {
        return { ip: '203.0.113.42' };
      },
    }));

    const { res, result } = createMockRes();
    await handler({ query: { diag: 'ip' } }, res);

    assert.equal(result.statusCode, 200);
    assert.equal(result.body.ok, true);
    assert.doesNotMatch(JSON.stringify(result.body), /203\.0\.113\.42/);
    assert.equal(logs.length, 1);
    assert.match(logs[0], /\[Diagnostic\] Render outbound IP: 203\.0\.113\.42/);
  } finally {
    console.log = origLog;
  }
});

test('health endpoint with ?diag=ip still responds 200 when IP lookup fails', async () => {
  const warns = [];
  const origWarn = console.warn;
  console.warn = (...args) => warns.push(args.join(' '));

  try {
    const handler = healthRoutes.createHealthHandler(async () => {
      throw new Error('Network unreachable');
    });

    const { res, result } = createMockRes();
    await handler({ query: { diag: 'ip' } }, res);

    assert.equal(result.statusCode, 200);
    assert.equal(result.body.ok, true);
    assert.equal(warns.length, 1);
    assert.match(warns[0], /Outbound IP lookup failed: Network unreachable/);
  } finally {
    console.warn = origWarn;
  }
});

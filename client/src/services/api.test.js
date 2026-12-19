import assert from 'node:assert/strict';
import test from 'node:test';
import { apiRequest, compareScenarios, saveScenario } from './api.js';

test('apiRequest returns parsed JSON on 200 OK', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'http://localhost:5000/health');
    assert.equal(options.headers['Content-Type'], 'application/json');
    return {
      ok: true,
      status: 200,
      async json() {
        return { status: 'ok' };
      },
    };
  };

  try {
    const res = await apiRequest('/health');
    assert.deepEqual(res, { status: 'ok' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('apiRequest preserves HTTP status and validation details on 400 / 503 errors', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    async json() {
      return {
        error: 'Invalid workload assessment payload.',
        details: [{ field: 'users', message: 'users must be >= 1.' }],
      };
    },
  });

  try {
    await assert.rejects(
      () => saveScenario({ scenarioName: 'Test', workload: {} }),
      (err) => {
        assert.equal(err.status, 400);
        assert.equal(err.details.length, 1);
        assert.match(err.message, /users must be >= 1/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('apiRequest produces a clear offline error when fetch rejects', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  try {
    await assert.rejects(
      () => compareScenarios('a', 'b'),
      (err) => {
        assert.match(err.message, /Unable to reach the CloudWise backend server/i);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

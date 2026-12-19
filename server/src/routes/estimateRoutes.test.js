import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../app.js';

function createValidPayload(overrides = {}) {
  return {
    appName: 'CampusConnect ERP',
    users: 1200,
    appType: 'custom',
    requiresOsControl: false,
    dataMustStayOnCampus: true,
    sharedAcrossInstitutions: false,
    nonSensitivePublicCloud: true,
    storageGb: 100,
    monthlyTransferGb: 50,
    hourlyRps: [
      10, 8, 6, 5, 8, 18, 45, 95, 160, 220, 240, 210,
      195, 230, 250, 225, 180, 120, 75, 50, 35, 25, 18, 12,
    ],
    ...overrides,
  };
}

async function withServer(fn) {
  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('POST /api/estimate returns 200 with service and deployment recommendations', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createValidPayload()),
    });

    assert.equal(response.status, 200);
    const data = await response.json();

    assert.equal(data.workload.appName, 'CampusConnect ERP');
    assert.equal(data.recommendations.serviceModel.model, 'PaaS');
    assert.equal(data.recommendations.deploymentModel.model, 'Hybrid Cloud');
    assert.ok(data.costComparison);
    assert.equal(data.costComparison.currency, 'INR');
    assert.equal(data.costComparison.models.length, 5);
    assert.equal(data.costComparison.iaasBreakdown.onDemand.tiers.length, 3);
    assert.equal(data.costComparison.iaasBreakdown.reserved.tiers.length, 3);
    assert.ok(data.costComparison.cheapestOption.id);
    assert.ok(Array.isArray(data.costComparison.assumptions));
    assert.ok(data.elasticity);
    assert.equal(data.elasticity.activeProfileId, 'paas');
    assert.equal(Object.keys(data.elasticity.profiles).length, 4);
    assert.equal(data.elasticity.profiles.paas.hourly.length, 24);
    assert.ok(Array.isArray(data.elasticity.assumptions));
    assert.equal(data.meta.phase, 6);
    assert.deepEqual(data.meta.pendingModules, []);
    assert.equal(data.stack, undefined);
  });
});

test('POST /api/estimate validates missing and invalid fields independently (400)', async () => {
  await withServer(async (baseUrl) => {
    const badPayload = {
      appName: '   ',
      users: 0,
      appType: 'invalid_type',
      requiresOsControl: 'yes', // string instead of boolean
      dataMustStayOnCampus: true,
      sharedAcrossInstitutions: false,
      nonSensitivePublicCloud: true,
      storageGb: -5,
      monthlyTransferGb: -1,
      hourlyRps: [10, -2], // wrong length and negative value
    };

    const response = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(badPayload),
    });

    assert.equal(response.status, 400);
    const data = await response.json();

    assert.equal(data.error, 'Invalid workload assessment payload.');
    assert.ok(Array.isArray(data.details));
    const fields = new Set(data.details.map((d) => d.field));
    assert.ok(fields.has('appName'));
    assert.ok(fields.has('users'));
    assert.ok(fields.has('appType'));
    assert.ok(fields.has('requiresOsControl'));
    assert.ok(fields.has('storageGb'));
    assert.ok(fields.has('monthlyTransferGb'));
    assert.ok(fields.has('hourlyRps'));
    assert.equal(data.stack, undefined);
  });
});

test('POST /api/estimate rejects empty object and negative hourly RPS element (400)', async () => {
  await withServer(async (baseUrl) => {
    const emptyRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(emptyRes.status, 400);

    const payloadWithNegHour = createValidPayload();
    payloadWithNegHour.hourlyRps[14] = -10;

    const negHourRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadWithNegHour),
    });
    assert.equal(negHourRes.status, 400);
    const negData = await negHourRes.json();
    assert.ok(negData.details.some((d) => d.field === 'hourlyRps[14]'));
  });
});

test('POST /api/estimate handles malformed JSON cleanly without stack trace (400)', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"appName": ',
    });

    assert.equal(response.status, 400);
    const data = await response.json();
    assert.equal(data.error, 'Malformed JSON in request body.');
    assert.equal(data.stack, undefined);
  });
});

test('POST /api/estimate rejects extreme inputs above upper bounds and accepts exact maximum boundaries', async () => {
  await withServer(async (baseUrl) => {
    const extremeRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        createValidPayload({
          users: 10_000_001,
          storageGb: 1e308,
          monthlyTransferGb: 1e308,
          hourlyRps: Array.from({ length: 24 }, (_, i) => (i === 0 ? 1_000_001 : 10)),
        })
      ),
    });

    assert.equal(extremeRes.status, 400);
    const extremeData = await extremeRes.json();
    const fields = new Set(extremeData.details.map((d) => d.field));
    assert.ok(fields.has('users'));
    assert.ok(fields.has('storageGb'));
    assert.ok(fields.has('monthlyTransferGb'));
    assert.ok(fields.has('hourlyRps[0]'));

    const boundaryRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        createValidPayload({
          users: 10_000_000,
          storageGb: 10_000_000,
          monthlyTransferGb: 10_000_000,
          hourlyRps: Array.from({ length: 24 }, () => 1_000_000),
        })
      ),
    });
    assert.equal(boundaryRes.status, 200);
    const boundaryData = await boundaryRes.json();
    assert.equal(typeof boundaryData.costComparison.cheapestOption.totalCostInr, 'number');
    assert.ok(Number.isFinite(boundaryData.costComparison.cheapestOption.totalCostInr));
  });
});

test('App sets trust proxy, security headers, rate-limit headers, normalized multi-origin CORS, and 100kb limit', async () => {
  const app = createApp({
    clientOrigins: 'https://cloudwise.vercel.app/, http://localhost:5173',
  });
  assert.equal(app.get('trust proxy'), 1);

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Allowed normalized origin (without trailing slash)
    const okRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://cloudwise.vercel.app',
      },
      body: JSON.stringify(createValidPayload()),
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('access-control-allow-origin'), 'https://cloudwise.vercel.app');
    assert.equal(okRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(okRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(okRes.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(okRes.headers.get('x-powered-by'), null);
    assert.ok(okRes.headers.get('ratelimit') || okRes.headers.get('ratelimit-policy'));

    // Disallowed origin does not receive Access-Control-Allow-Origin
    const blockedRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);

    // Oversized JSON (> 100kb) returns 413
    const hugeBody = JSON.stringify(createValidPayload({ appName: 'A'.repeat(120 * 1024) }));
    const largeRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: hugeBody,
    });
    assert.equal(largeRes.status, 413);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../app.js';

function makePayload(overrides = {}) {
  return {
    appName: 'CampusConnect ERP',
    users: 500,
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

/**
 * Lightweight Mongoose-compatible test double strictly for automated tests.
 * Verifies sorting, projection, ObjectId lookups, and delete behavior.
 */
function cloneWithObjectId(doc) {
  const copy = structuredClone(doc);
  copy._id = new mongoose.Types.ObjectId(doc._id);
  return copy;
}

function createMockScenarioModel() {
  const records = [];
  let clockOffset = 0;

  return {
    records,
    async create(doc) {
      clockOffset += 1000;
      const now = new Date(Date.UTC(2026, 11, 19, 12, 0, 0) + clockOffset);
      const saved = {
        _id: new mongoose.Types.ObjectId(),
        ...structuredClone(doc),
        createdAt: now,
        updatedAt: now,
      };
      records.push(saved);
      return cloneWithObjectId(saved);
    },
    find(_query = {}, projection = {}) {
      let sortSpec = null;
      return {
        sort(spec) {
          sortSpec = spec;
          return this;
        },
        async lean() {
          let list = [...records];
          if (sortSpec?.createdAt === -1) {
            list.sort((a, b) => b.createdAt - a.createdAt);
          }
          // Apply lightweight projection simulation so test verifies omitted bloat fields
          return list.map((doc) => {
            if (!projection || Object.keys(projection).length === 0) {
              return cloneWithObjectId(doc);
            }
            const activeProfileId = doc.elasticity?.activeProfileId || 'paas';
            return {
              _id: new mongoose.Types.ObjectId(doc._id),
              scenarioName: doc.scenarioName,
              workload: {
                appName: doc.workload.appName,
                users: doc.workload.users,
                appType: doc.workload.appType,
              },
              recommendations: {
                serviceModel: { model: doc.recommendations.serviceModel.model },
                deploymentModel: { model: doc.recommendations.deploymentModel.model },
              },
              costComparison: {
                cheapestOption: doc.costComparison.cheapestOption,
                peakRps: doc.costComparison.peakRps,
              },
              elasticity: {
                activeProfileId,
                profiles: {
                  [activeProfileId]: {
                    summary: doc.elasticity.profiles[activeProfileId].summary,
                  },
                },
              },
              createdAt: doc.createdAt,
              updatedAt: doc.updatedAt,
            };
          });
        },
      };
    },
    findById(id) {
      return {
        async lean() {
          const found = records.find((r) => String(r._id) === String(id));
          return found ? cloneWithObjectId(found) : null;
        },
      };
    },
    findByIdAndDelete(id) {
      return {
        async lean() {
          const idx = records.findIndex((r) => String(r._id) === String(id));
          if (idx === -1) return null;
          const [removed] = records.splice(idx, 1);
          return cloneWithObjectId(removed);
        },
      };
    },
  };
}

async function withServer(appOptions, fn) {
  const app = createApp(appOptions);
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

test('All scenario endpoints return 503 when MongoDB is disconnected while /api/estimate still works', async () => {
  await withServer({}, async (baseUrl) => {
    const validIdA = new mongoose.Types.ObjectId().toString();
    const validIdB = new mongoose.Types.ObjectId().toString();

    const postRes = await fetch(`${baseUrl}/api/scenarios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenarioName: 'Offline Test', workload: makePayload() }),
    });
    assert.equal(postRes.status, 503);
    const postErr = await postRes.json();
    assert.match(postErr.error, /MongoDB is currently disconnected/i);

    const listRes = await fetch(`${baseUrl}/api/scenarios`);
    assert.equal(listRes.status, 503);

    const compareRes = await fetch(
      `${baseUrl}/api/scenarios/compare?first=${validIdA}&second=${validIdB}`
    );
    assert.equal(compareRes.status, 503);

    const getRes = await fetch(`${baseUrl}/api/scenarios/${validIdA}`);
    assert.equal(getRes.status, 503);

    const delRes = await fetch(`${baseUrl}/api/scenarios/${validIdA}`, { method: 'DELETE' });
    assert.equal(delRes.status, 503);

    // Phase 1-6 /api/estimate remains fully functional without MongoDB
    const estimateRes = await fetch(`${baseUrl}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(makePayload()),
    });
    assert.equal(estimateRes.status, 200);
  });
});

test('POST /api/scenarios validates inputs, recomputes recommendations/cost/elasticity, and persists', async () => {
  const mockModel = createMockScenarioModel();
  await withServer(
    { scenarioDeps: { ScenarioModel: mockModel, checkDbConnected: () => true } },
    async (baseUrl) => {
      // Reject empty scenarioName
      const badNameRes = await fetch(`${baseUrl}/api/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioName: '   ', workload: makePayload() }),
      });
      assert.equal(badNameRes.status, 400);

      // Reject invalid workload
      const badWorkloadRes = await fetch(`${baseUrl}/api/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioName: 'Bad', workload: makePayload({ users: 0 }) }),
      });
      assert.equal(badWorkloadRes.status, 400);

      // Create valid scenario (even if client passed spoofed recommendations, server recomputes)
      const res = await fetch(`${baseUrl}/api/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioName: '  Campus ERP Baseline  ',
          workload: makePayload(),
          recommendations: { fake: true },
        }),
      });
      assert.equal(res.status, 201);
      const data = await res.json();
      assert.ok(data.scenario.id);
      assert.equal(data.scenario.scenarioName, 'Campus ERP Baseline');
      assert.equal(data.scenario.recommendations.serviceModel.model, 'PaaS');
      assert.equal(data.scenario.recommendations.deploymentModel.model, 'Hybrid Cloud');
      assert.equal(data.scenario.costComparison.models.length, 5);
      assert.equal(data.scenario.elasticity.profiles.paas.summary.slaBreachHours, 3);
      assert.ok(data.scenario.createdAt);
    }
  );
});

test('GET /api/scenarios returns newest-first summary items without large nested arrays', async () => {
  const mockModel = createMockScenarioModel();
  await withServer(
    { scenarioDeps: { ScenarioModel: mockModel, checkDbConnected: () => true } },
    async (baseUrl) => {
      await fetch(`${baseUrl}/api/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioName: 'First Created', workload: makePayload() }),
      });

      await fetch(`${baseUrl}/api/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioName: 'Second Created',
          workload: makePayload({ appName: 'Foodie App', requiresOsControl: true }),
        }),
      });

      const listRes = await fetch(`${baseUrl}/api/scenarios`);
      assert.equal(listRes.status, 200);
      const listData = await listRes.json();

      assert.equal(listData.count, 2);
      assert.equal(listData.scenarios[0].scenarioName, 'Second Created');
      assert.equal(listData.scenarios[1].scenarioName, 'First Created');
      assert.equal(listData.scenarios[0].serviceModel, 'IaaS');
      assert.ok(listData.scenarios[0].cheapestOption);
      assert.ok(listData.scenarios[0].elasticSummary);
      // Verify large nested fields are excluded from list response
      assert.equal(listData.scenarios[0].workload, undefined);
      assert.equal(listData.scenarios[0].hourlyRps, undefined);
      assert.equal(listData.scenarios[0].costComparison, undefined);
      assert.equal(listData.scenarios[0].elasticity, undefined);
    }
  );
});

test('GET /api/scenarios/:id, /compare, and DELETE handle valid, invalid, identical, and missing IDs', async () => {
  const mockModel = createMockScenarioModel();
  await withServer(
    { scenarioDeps: { ScenarioModel: mockModel, checkDbConnected: () => true } },
    async (baseUrl) => {
      const r1 = await (
        await fetch(`${baseUrl}/api/scenarios`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scenarioName: 'Scenario Alpha', workload: makePayload() }),
        })
      ).json();
      const r2 = await (
        await fetch(`${baseUrl}/api/scenarios`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioName: 'Scenario Beta',
            workload: makePayload({ appType: 'ready_made', users: 100 }),
          }),
        })
      ).json();

      const id1 = r1.scenario.id;
      const id2 = r2.scenario.id;
      const missingId = new mongoose.Types.ObjectId().toString();

      // GET /:id valid
      const getOk = await fetch(`${baseUrl}/api/scenarios/${id1}`);
      assert.equal(getOk.status, 200);
      const getOkData = await getOk.json();
      assert.equal(getOkData.scenario.scenarioName, 'Scenario Alpha');
      assert.equal(getOkData.scenario.workload.hourlyRps.length, 24);

      // GET /:id invalid ObjectId -> 400
      const getBadId = await fetch(`${baseUrl}/api/scenarios/invalid-id-123`);
      assert.equal(getBadId.status, 400);

      // GET /:id valid but nonexistent -> 404
      const getMissing = await fetch(`${baseUrl}/api/scenarios/${missingId}`);
      assert.equal(getMissing.status, 404);

      // GET /compare valid two IDs -> 200 (also verifies /compare registered before /:id)
      const cmpOk = await fetch(`${baseUrl}/api/scenarios/compare?first=${id1}&second=${id2}`);
      assert.equal(cmpOk.status, 200);
      const cmpData = await cmpOk.json();
      assert.equal(cmpData.first.id, id1);
      assert.equal(cmpData.second.id, id2);

      // GET /compare identical IDs -> 400
      const cmpSame = await fetch(`${baseUrl}/api/scenarios/compare?first=${id1}&second=${id1}`);
      assert.equal(cmpSame.status, 400);

      // GET /compare invalid or missing ID -> 400 / 404
      const cmpInvalid = await fetch(`${baseUrl}/api/scenarios/compare?first=bad&second=${id2}`);
      assert.equal(cmpInvalid.status, 400);
      const cmpMissing = await fetch(
        `${baseUrl}/api/scenarios/compare?first=${id1}&second=${missingId}`
      );
      assert.equal(cmpMissing.status, 404);

      // DELETE invalid -> 400, valid -> 200, then GET -> 404, DELETE again -> 404
      const delBad = await fetch(`${baseUrl}/api/scenarios/not-valid`, { method: 'DELETE' });
      assert.equal(delBad.status, 400);

      const delOk = await fetch(`${baseUrl}/api/scenarios/${id1}`, { method: 'DELETE' });
      assert.equal(delOk.status, 200);
      const delData = await delOk.json();
      assert.equal(delData.deleted, true);
      assert.equal(delData.id, id1);

      const getAfterDel = await fetch(`${baseUrl}/api/scenarios/${id1}`);
      assert.equal(getAfterDel.status, 404);

      const delAgain = await fetch(`${baseUrl}/api/scenarios/${id1}`, { method: 'DELETE' });
      assert.equal(delAgain.status, 404);
    }
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateRecommendations,
  recommendDeploymentModel,
  recommendServiceModel,
} from './recommendationService.js';

function makeBaseWorkload(overrides = {}) {
  return {
    appName: 'CloudWise Test App',
    users: 250,
    appType: 'custom',
    requiresOsControl: false,
    dataMustStayOnCampus: false,
    sharedAcrossInstitutions: false,
    nonSensitivePublicCloud: true,
    storageGb: 50,
    monthlyTransferGb: 20,
    hourlyRps: Array.from({ length: 24 }, () => 40),
    ...overrides,
  };
}

test('Service Model: recommends IaaS when OS-level control is required (custom app)', () => {
  const rec = recommendServiceModel(
    makeBaseWorkload({ requiresOsControl: true, appType: 'custom' })
  );
  assert.equal(rec.model, 'IaaS');
  assert.ok(rec.explanation.length > 10);
  assert.ok(rec.advantages.length >= 2);
  assert.ok(rec.limitations.length >= 2);
  assert.deepEqual(
    rec.rejectedAlternatives.map((item) => item.model),
    ['PaaS', 'SaaS']
  );
});

test('Service Model: OS-level control overrides ready-made software to recommend IaaS', () => {
  const rec = recommendServiceModel(
    makeBaseWorkload({ requiresOsControl: true, appType: 'ready_made' })
  );
  assert.equal(rec.model, 'IaaS');
  assert.match(rec.explanation, /OS-level control/i);
});

test('Service Model: recommends PaaS for custom application without OS-level control', () => {
  const rec = recommendServiceModel(
    makeBaseWorkload({ requiresOsControl: false, appType: 'custom' })
  );
  assert.equal(rec.model, 'PaaS');
  assert.deepEqual(
    rec.rejectedAlternatives.map((item) => item.model),
    ['IaaS', 'SaaS']
  );
});

test('Service Model: recommends SaaS for ready-made software without OS-level control', () => {
  const rec = recommendServiceModel(
    makeBaseWorkload({ requiresOsControl: false, appType: 'ready_made' })
  );
  assert.equal(rec.model, 'SaaS');
  assert.deepEqual(
    rec.rejectedAlternatives.map((item) => item.model),
    ['IaaS', 'PaaS']
  );
});

test('Deployment Model Rule 1: recommends Community Cloud when shared across institutions', () => {
  const rec = recommendDeploymentModel(
    makeBaseWorkload({
      sharedAcrossInstitutions: true,
      dataMustStayOnCampus: false,
      nonSensitivePublicCloud: true,
    })
  );
  assert.equal(rec.model, 'Community Cloud');
  assert.match(rec.priorityRule, /Priority 1/);
  assert.equal(rec.rejectedAlternatives.length, 3);
});

test('Deployment Model Rule 2: recommends Private Cloud when campus data and no public cloud', () => {
  const rec = recommendDeploymentModel(
    makeBaseWorkload({
      sharedAcrossInstitutions: false,
      dataMustStayOnCampus: true,
      nonSensitivePublicCloud: false,
    })
  );
  assert.equal(rec.model, 'Private Cloud');
  assert.match(rec.priorityRule, /Priority 2/);
});

test('Deployment Model Rule 3: recommends Hybrid Cloud when campus data but public cloud allowed for non-sensitive', () => {
  const rec = recommendDeploymentModel(
    makeBaseWorkload({
      sharedAcrossInstitutions: false,
      dataMustStayOnCampus: true,
      nonSensitivePublicCloud: true,
    })
  );
  assert.equal(rec.model, 'Hybrid Cloud');
  assert.match(rec.priorityRule, /Priority 3/);
});

test('Deployment Model Rule 4: recommends Public Cloud when no campus restriction and public cloud allowed', () => {
  const rec = recommendDeploymentModel(
    makeBaseWorkload({
      sharedAcrossInstitutions: false,
      dataMustStayOnCampus: false,
      nonSensitivePublicCloud: true,
    })
  );
  assert.equal(rec.model, 'Public Cloud');
  assert.match(rec.priorityRule, /Priority 4/);
});

test('Deployment Model Rule 5: recommends Private Cloud when no campus restriction but public cloud prohibited', () => {
  const rec = recommendDeploymentModel(
    makeBaseWorkload({
      sharedAcrossInstitutions: false,
      dataMustStayOnCampus: false,
      nonSensitivePublicCloud: false,
    })
  );
  assert.equal(rec.model, 'Private Cloud');
  assert.match(rec.priorityRule, /Priority 5/);
});

test('Deployment Priority Conflict: Community Cloud (Priority 1) overrides Private/Hybrid when multi-institution and campus residency are both true', () => {
  const rec = recommendDeploymentModel(
    makeBaseWorkload({
      sharedAcrossInstitutions: true,
      dataMustStayOnCampus: true,
      nonSensitivePublicCloud: false,
    })
  );
  assert.equal(rec.model, 'Community Cloud');
  const privateRejection = rec.rejectedAlternatives.find((a) => a.model === 'Private Cloud');
  assert.ok(privateRejection);
  assert.match(privateRejection.reason, /Priority Rule 1/i);
});

test('generateRecommendations returns both serviceModel and deploymentModel', () => {
  const result = generateRecommendations(makeBaseWorkload());
  assert.ok(result.serviceModel);
  assert.ok(result.deploymentModel);
});

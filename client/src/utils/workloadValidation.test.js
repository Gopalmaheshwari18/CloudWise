import assert from 'node:assert/strict';
import test from 'node:test';
import { WORKLOAD_TEMPLATES } from './workloadTemplates.js';
import {
  buildWorkloadPayload,
  INITIAL_WORKLOAD_FORM,
  validateHourRps,
  validateWorkloadForm,
} from './workloadValidation.js';

function createValidForm() {
  return {
    appName: 'CampusConnect ERP',
    users: '500',
    appType: 'custom',
    requiresOsControl: 'no',
    dataMustStayOnCampus: 'yes',
    sharedAcrossInstitutions: 'no',
    nonSensitivePublicCloud: 'yes',
    storageGb: '120',
    monthlyTransferGb: '45.5',
    hourlyRps: WORKLOAD_TEMPLATES[0].hourlyRps.map(String),
  };
}

test('accepts a complete valid workload form and normalizes payload', () => {
  const form = createValidForm();
  const result = validateWorkloadForm(form);
  assert.equal(result.isValid, true);
  assert.deepEqual(result.fieldErrors, {});
  assert.equal(result.hourlyErrors.some(Boolean), false);

  const payload = buildWorkloadPayload(form);
  assert.equal(payload.appName, 'CampusConnect ERP');
  assert.equal(payload.users, 500);
  assert.equal(payload.requiresOsControl, false);
  assert.equal(payload.dataMustStayOnCampus, true);
  assert.equal(payload.storageGb, 120);
  assert.equal(payload.monthlyTransferGb, 45.5);
  assert.equal(payload.hourlyRps.length, 24);
  assert.equal(typeof payload.hourlyRps[0], 'number');
});

test('rejects empty initial form across all required fields and 24 hours', () => {
  const result = validateWorkloadForm(INITIAL_WORKLOAD_FORM);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors.appName);
  assert.ok(result.fieldErrors.users);
  assert.ok(result.fieldErrors.appType);
  assert.ok(result.fieldErrors.requiresOsControl);
  assert.ok(result.fieldErrors.dataMustStayOnCampus);
  assert.ok(result.fieldErrors.sharedAcrossInstitutions);
  assert.ok(result.fieldErrors.nonSensitivePublicCloud);
  assert.ok(result.fieldErrors.storageGb);
  assert.ok(result.fieldErrors.monthlyTransferGb);
  assert.equal(result.hourlyErrors.filter(Boolean).length, 24);
});

test('rejects negative, zero, or fractional user counts and negative storage/transfer', () => {
  const form = createValidForm();
  form.users = '0';
  form.storageGb = '-10';
  form.monthlyTransferGb = '-1';

  let result = validateWorkloadForm(form);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors.users);
  assert.ok(result.fieldErrors.storageGb);
  assert.ok(result.fieldErrors.monthlyTransferGb);

  form.users = '12.5';
  form.storageGb = '0';
  form.monthlyTransferGb = '0';
  result = validateWorkloadForm(form);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors.users);
  assert.equal(result.fieldErrors.storageGb, undefined);
  assert.equal(result.fieldErrors.monthlyTransferGb, undefined);
});

test('rejects negative or non-numeric hourly RPS values while allowing 0', () => {
  assert.equal(validateHourRps('0', 0), '');
  assert.equal(validateHourRps('125', 5), '');
  assert.notEqual(validateHourRps('-5', 3), '');
  assert.notEqual(validateHourRps('abc', 4), '');
  assert.notEqual(validateHourRps('', 12), '');
});

test('all 4 predefined templates are marked simulated and contain 24 non-negative RPS values', () => {
  assert.equal(WORKLOAD_TEMPLATES.length, 4);
  for (const template of WORKLOAD_TEMPLATES) {
    assert.equal(template.isSimulated, true);
    assert.equal(template.hourlyRps.length, 24);
    for (const rps of template.hourlyRps) {
      assert.equal(typeof rps, 'number');
      assert.ok(rps >= 0);
    }
  }
});

test('rejects extreme inputs exceeding upper bounds while accepting exact maximum limits', () => {
  const form = createValidForm();
  form.users = '10000001';
  form.storageGb = '10000001';
  form.monthlyTransferGb = '10000001';
  form.hourlyRps[0] = '1000001';

  let result = validateWorkloadForm(form);
  assert.equal(result.isValid, false);
  assert.ok(result.fieldErrors.users);
  assert.ok(result.fieldErrors.storageGb);
  assert.ok(result.fieldErrors.monthlyTransferGb);
  assert.ok(result.hourlyErrors[0]);

  form.users = '10000000';
  form.storageGb = '10000000';
  form.monthlyTransferGb = '10000000';
  form.hourlyRps[0] = '1000000';

  result = validateWorkloadForm(form);
  assert.equal(result.isValid, true);
});

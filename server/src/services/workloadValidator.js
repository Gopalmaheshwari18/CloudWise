/**
 * Validates and normalizes incoming workload assessment payloads for POST /api/estimate.
 * Keeps backend validation independent from frontend validation.
 */

const VALID_APP_TYPES = new Set(['ready_made', 'custom']);

export const WORKLOAD_LIMITS = Object.freeze({
  maxAppNameLength: 100,
  maxUsers: 10_000_000,
  maxStorageGb: 10_000_000,
  maxMonthlyTransferGb: 10_000_000,
  maxHourlyRps: 1_000_000,
});

export class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.details = details;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStrictBoolean(value) {
  return typeof value === 'boolean';
}

export function validateWorkloadPayload(payload) {
  if (!isPlainObject(payload)) {
    throw new ValidationError('Request body must be a JSON object.', [
      { field: 'body', message: 'Expected a JSON object with workload parameters.' },
    ]);
  }

  const details = [];

  // 1. appName
  if (typeof payload.appName !== 'string' || payload.appName.trim().length === 0) {
    details.push({
      field: 'appName',
      message: 'appName is required and must be a non-empty string.',
    });
  } else if (payload.appName.trim().length > 100) {
    details.push({
      field: 'appName',
      message: 'appName must be 100 characters or fewer.',
    });
  }

  // 2. users
  if (
    typeof payload.users !== 'number' ||
    !Number.isFinite(payload.users) ||
    !Number.isInteger(payload.users) ||
    payload.users < 1 ||
    payload.users > WORKLOAD_LIMITS.maxUsers
  ) {
    details.push({
      field: 'users',
      message: `users must be a whole integer between 1 and ${WORKLOAD_LIMITS.maxUsers.toLocaleString('en-US')}.`,
    });
  }

  // 3. appType
  if (!VALID_APP_TYPES.has(payload.appType)) {
    details.push({
      field: 'appType',
      message: "appType must be either 'ready_made' or 'custom'.",
    });
  }

  // 4-7. Boolean constraint flags
  const booleanFields = [
    'requiresOsControl',
    'dataMustStayOnCampus',
    'sharedAcrossInstitutions',
    'nonSensitivePublicCloud',
  ];

  for (const field of booleanFields) {
    if (!isStrictBoolean(payload[field])) {
      details.push({
        field,
        message: `${field} must be a boolean (true or false).`,
      });
    }
  }

  // 8. storageGb
  if (
    typeof payload.storageGb !== 'number' ||
    !Number.isFinite(payload.storageGb) ||
    payload.storageGb < 0 ||
    payload.storageGb > WORKLOAD_LIMITS.maxStorageGb
  ) {
    details.push({
      field: 'storageGb',
      message: `storageGb must be between 0 and ${WORKLOAD_LIMITS.maxStorageGb.toLocaleString('en-US')} GB.`,
    });
  }

  // 9. monthlyTransferGb
  if (
    typeof payload.monthlyTransferGb !== 'number' ||
    !Number.isFinite(payload.monthlyTransferGb) ||
    payload.monthlyTransferGb < 0 ||
    payload.monthlyTransferGb > WORKLOAD_LIMITS.maxMonthlyTransferGb
  ) {
    details.push({
      field: 'monthlyTransferGb',
      message: `monthlyTransferGb must be between 0 and ${WORKLOAD_LIMITS.maxMonthlyTransferGb.toLocaleString('en-US')} GB.`,
    });
  }

  // 10. hourlyRps (24 hourly values)
  if (!Array.isArray(payload.hourlyRps) || payload.hourlyRps.length !== 24) {
    details.push({
      field: 'hourlyRps',
      message: 'hourlyRps must be an array of exactly 24 hourly RPS numbers.',
    });
  } else {
    payload.hourlyRps.forEach((rps, hour) => {
      if (
        typeof rps !== 'number' ||
        !Number.isFinite(rps) ||
        rps < 0 ||
        rps > WORKLOAD_LIMITS.maxHourlyRps
      ) {
        details.push({
          field: `hourlyRps[${hour}]`,
          message: `hourlyRps[${hour}] must be between 0 and ${WORKLOAD_LIMITS.maxHourlyRps.toLocaleString('en-US')} req/s.`,
        });
      }
    });
  }

  if (details.length > 0) {
    throw new ValidationError('Invalid workload assessment payload.', details);
  }

  return {
    appName: payload.appName.trim(),
    users: payload.users,
    appType: payload.appType,
    requiresOsControl: payload.requiresOsControl,
    dataMustStayOnCampus: payload.dataMustStayOnCampus,
    sharedAcrossInstitutions: payload.sharedAcrossInstitutions,
    nonSensitivePublicCloud: payload.nonSensitivePublicCloud,
    storageGb: payload.storageGb,
    monthlyTransferGb: payload.monthlyTransferGb,
    hourlyRps: [...payload.hourlyRps],
  };
}

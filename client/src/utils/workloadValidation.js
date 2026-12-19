/**
 * Input validation and payload normalization for the Workload Assessment form.
 * Contains ZERO recommendation, cost, or capacity calculation logic.
 */

export const WORKLOAD_LIMITS = Object.freeze({
  maxAppNameLength: 100,
  maxUsers: 10_000_000,
  maxStorageGb: 10_000_000,
  maxMonthlyTransferGb: 10_000_000,
  maxHourlyRps: 1_000_000,
});

export const INITIAL_WORKLOAD_FORM = {
  appName: '',
  users: '',
  appType: '',
  requiresOsControl: '',
  dataMustStayOnCampus: '',
  sharedAcrossInstitutions: '',
  nonSensitivePublicCloud: '',
  storageGb: '',
  monthlyTransferGb: '',
  hourlyRps: Array.from({ length: 24 }, () => ''),
};

const YES_NO_VALUES = new Set(['yes', 'no']);
const APP_TYPES = new Set(['ready_made', 'custom']);

function parseNonNegativeNumber(rawValue) {
  if (rawValue === null || rawValue === undefined) return null;
  const trimmed = String(rawValue).trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

export function validateSingleField(name, value) {
  switch (name) {
    case 'appName': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Please enter a startup or application name.';
      if (trimmed.length > 100) return 'Application name must be 100 characters or fewer.';
      return '';
    }

    case 'users': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Please enter the estimated number of users.';
      const num = Number(trimmed);
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
        return 'Number of users must be a whole number of at least 1.';
      }
      if (num > WORKLOAD_LIMITS.maxUsers) {
        return `Number of users cannot exceed ${WORKLOAD_LIMITS.maxUsers.toLocaleString('en-IN')}.`;
      }
      return '';
    }

    case 'appType':
      return APP_TYPES.has(value) ? '' : 'Please select an application type.';

    case 'requiresOsControl':
    case 'dataMustStayOnCampus':
    case 'sharedAcrossInstitutions':
    case 'nonSensitivePublicCloud':
      return YES_NO_VALUES.has(value) ? '' : 'Please choose Yes or No.';

    case 'storageGb': {
      const parsed = parseNonNegativeNumber(value);
      if (parsed === null) return 'Storage must be 0 or a positive number (GB).';
      if (parsed > WORKLOAD_LIMITS.maxStorageGb) {
        return `Storage cannot exceed ${WORKLOAD_LIMITS.maxStorageGb.toLocaleString('en-IN')} GB.`;
      }
      return '';
    }

    case 'monthlyTransferGb': {
      const parsed = parseNonNegativeNumber(value);
      if (parsed === null) return 'Monthly data transfer must be 0 or a positive number (GB).';
      if (parsed > WORKLOAD_LIMITS.maxMonthlyTransferGb) {
        return `Monthly data transfer cannot exceed ${WORKLOAD_LIMITS.maxMonthlyTransferGb.toLocaleString('en-IN')} GB.`;
      }
      return '';
    }

    default:
      return '';
  }
}

export function validateHourRps(rawValue, hourIndex) {
  const parsed = parseNonNegativeNumber(rawValue);
  const label = String(hourIndex).padStart(2, '0');
  if (parsed === null) {
    return `Hour ${label}:00 must be 0 or a positive RPS value.`;
  }
  if (parsed > WORKLOAD_LIMITS.maxHourlyRps) {
    return `Hour ${label}:00 cannot exceed ${WORKLOAD_LIMITS.maxHourlyRps.toLocaleString('en-IN')} req/s.`;
  }
  return '';
}

/**
 * Validates the full workload form and returns field + hourly errors.
 */
export function validateWorkloadForm(values) {
  const fieldErrors = {};
  const scalarFields = [
    'appName',
    'users',
    'appType',
    'requiresOsControl',
    'dataMustStayOnCampus',
    'sharedAcrossInstitutions',
    'nonSensitivePublicCloud',
    'storageGb',
    'monthlyTransferGb',
  ];

  for (const field of scalarFields) {
    const error = validateSingleField(field, values?.[field]);
    if (error) {
      fieldErrors[field] = error;
    }
  }

  const hourlyErrors = Array.from({ length: 24 }, () => '');
  const rpsList = Array.isArray(values?.hourlyRps) ? values.hourlyRps : [];

  for (let hour = 0; hour < 24; hour += 1) {
    const hourError = validateHourRps(rpsList[hour], hour);
    if (hourError) {
      hourlyErrors[hour] = hourError;
    }
  }

  const hasHourlyErrors = hourlyErrors.some(Boolean);
  const isValid = Object.keys(fieldErrors).length === 0 && !hasHourlyErrors;

  return {
    isValid,
    fieldErrors,
    hourlyErrors,
  };
}

/**
 * Converts validated form strings into a clean JSON payload for future backend calls.
 */
export function buildWorkloadPayload(values) {
  return {
    appName: String(values.appName).trim(),
    users: Number(String(values.users).trim()),
    appType: values.appType,
    requiresOsControl: values.requiresOsControl === 'yes',
    dataMustStayOnCampus: values.dataMustStayOnCampus === 'yes',
    sharedAcrossInstitutions: values.sharedAcrossInstitutions === 'yes',
    nonSensitivePublicCloud: values.nonSensitivePublicCloud === 'yes',
    storageGb: Number(String(values.storageGb).trim()),
    monthlyTransferGb: Number(String(values.monthlyTransferGb).trim()),
    hourlyRps: values.hourlyRps.map((val) => Number(String(val).trim())),
  };
}

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');

/**
 * Shared helper for making JSON requests to the CloudWise backend API.
 */
export async function apiRequest(path, options = {}) {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  let response;
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error(
      'Unable to reach the CloudWise backend server. Please verify the backend is running and try again.'
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const detailText = Array.isArray(data?.details)
      ? data.details.map((d) => d.message).join(' ')
      : '';
    const message = detailText
      ? `${data?.error || 'Validation failed.'} ${detailText}`
      : data?.error || `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.details = data?.details || [];
    throw error;
  }

  return data;
}

/**
 * Calls the backend GET /health endpoint to verify connectivity.
 */
export function fetchHealthStatus() {
  return apiRequest('/health');
}

/**
 * Calls POST /api/estimate to validate the workload and retrieve recommendations,
 * monthly cost comparisons, and 24-hour elasticity simulations.
 */
export function estimateWorkload(workloadPayload) {
  return apiRequest('/api/estimate', {
    method: 'POST',
    body: JSON.stringify(workloadPayload),
  });
}

/**
 * Persists a validated workload as a saved scenario in MongoDB Atlas.
 */
export function saveScenario({ scenarioName, workload }) {
  return apiRequest('/api/scenarios', {
    method: 'POST',
    body: JSON.stringify({ scenarioName, workload }),
  });
}

/**
 * Fetches summary list of saved scenarios (newest first).
 */
export function fetchScenarios() {
  return apiRequest('/api/scenarios');
}

/**
 * Fetches a single complete saved scenario by ID.
 */
export function fetchScenarioById(id) {
  return apiRequest(`/api/scenarios/${encodeURIComponent(id)}`);
}

/**
 * Deletes a saved scenario by ID.
 */
export function deleteScenario(id) {
  return apiRequest(`/api/scenarios/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/**
 * Fetches two distinct saved scenarios for side-by-side comparison.
 */
export function compareScenarios(firstId, secondId) {
  const params = new URLSearchParams({
    first: firstId,
    second: secondId,
  });
  return apiRequest(`/api/scenarios/compare?${params.toString()}`);
}

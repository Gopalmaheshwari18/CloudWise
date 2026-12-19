import mongoose from 'mongoose';
import { isDatabaseConnected } from '../config/db.js';
import { Scenario } from '../models/Scenario.js';
import { calculateCostComparison } from './costService.js';
import { simulateElasticity } from './elasticityService.js';
import { generateRecommendations } from './recommendationService.js';
import { validateWorkloadPayload, ValidationError } from './workloadValidator.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export class ServiceUnavailableError extends Error {
  constructor(message = 'Database service is unavailable.') {
    super(message);
    this.name = 'ServiceUnavailableError';
    this.statusCode = 503;
  }
}

export class NotFoundError extends Error {
  constructor(message = 'Resource not found.') {
    super(message);
    this.name = 'NotFoundError';
    this.statusCode = 404;
  }
}

function resolveDeps(deps = {}) {
  return {
    ScenarioModel: deps.ScenarioModel || Scenario,
    checkDbConnected: deps.checkDbConnected || isDatabaseConnected,
  };
}

function assertDatabaseReady(checkDbConnected) {
  if (!checkDbConnected()) {
    throw new ServiceUnavailableError(
      'MongoDB is currently disconnected. Please ensure the database is configured and connected.'
    );
  }
}

export function validateScenarioName(rawName) {
  if (typeof rawName !== 'string' || rawName.trim().length === 0) {
    throw new ValidationError('Invalid scenario payload.', [
      { field: 'scenarioName', message: 'scenarioName is required and must be a non-empty string.' },
    ]);
  }

  const trimmed = rawName.trim();
  if (trimmed.length > 120) {
    throw new ValidationError('Invalid scenario payload.', [
      { field: 'scenarioName', message: 'scenarioName must be 120 characters or fewer.' },
    ]);
  }

  return trimmed;
}

export function validateObjectId(id, fieldName = 'id') {
  if (typeof id !== 'string' || !OBJECT_ID_REGEX.test(id) || !mongoose.Types.ObjectId.isValid(id)) {
    throw new ValidationError(`Invalid ${fieldName} format.`, [
      { field: fieldName, message: `${fieldName} must be a valid 24-character scenario ID.` },
    ]);
  }
  return id;
}

function formatFullScenario(doc) {
  return {
    id: String(doc._id),
    scenarioName: doc.scenarioName,
    workload: doc.workload,
    recommendations: doc.recommendations,
    costComparison: doc.costComparison,
    elasticity: doc.elasticity,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function formatScenarioSummary(doc) {
  const activeProfileId = doc.elasticity?.activeProfileId || 'paas';
  const activeProfile = doc.elasticity?.profiles?.[activeProfileId] || null;

  return {
    id: String(doc._id),
    scenarioName: doc.scenarioName,
    appName: doc.workload?.appName || '',
    users: doc.workload?.users ?? null,
    appType: doc.workload?.appType || '',
    serviceModel: doc.recommendations?.serviceModel?.model || '',
    deploymentModel: doc.recommendations?.deploymentModel?.model || '',
    cheapestOption: doc.costComparison?.cheapestOption || null,
    peakRps: doc.costComparison?.peakRps ?? null,
    activeElasticProfileId: activeProfileId,
    elasticSummary: activeProfile?.summary
      ? {
          savingsInr: activeProfile.summary.savingsInr,
          savingsPercent: activeProfile.summary.savingsPercent,
          slaBreachHours: activeProfile.summary.slaBreachHours,
        }
      : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/**
 * Validates scenarioName + workload, recomputes all advisor outputs using
 * existing Phase 4-6 services, and persists the scenario in MongoDB.
 */
export async function createScenario(body, deps) {
  const { ScenarioModel, checkDbConnected } = resolveDeps(deps);
  assertDatabaseReady(checkDbConnected);

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Request body must be a JSON object.', [
      { field: 'body', message: 'Expected { scenarioName, workload }.' },
    ]);
  }

  const scenarioName = validateScenarioName(body.scenarioName);
  const workload = validateWorkloadPayload(body.workload);

  // Recompute all results server-side so backend remains the single source of truth
  const recommendations = generateRecommendations(workload);
  const costComparison = calculateCostComparison(workload);
  const elasticity = simulateElasticity(workload, recommendations, costComparison);

  const created = await ScenarioModel.create({
    scenarioName,
    workload,
    recommendations,
    costComparison,
    elasticity,
  });

  const plainDoc = typeof created.toObject === 'function' ? created.toObject() : created;
  return formatFullScenario(plainDoc);
}

/**
 * Lists saved scenarios newest-first with compact summary fields only.
 */
export async function listScenarios(deps) {
  const { ScenarioModel, checkDbConnected } = resolveDeps(deps);
  assertDatabaseReady(checkDbConnected);

  const summaryProjection = {
    scenarioName: 1,
    'workload.appName': 1,
    'workload.users': 1,
    'workload.appType': 1,
    'recommendations.serviceModel.model': 1,
    'recommendations.deploymentModel.model': 1,
    'costComparison.cheapestOption': 1,
    'costComparison.peakRps': 1,
    'elasticity.activeProfileId': 1,
    'elasticity.profiles.paas.summary': 1,
    'elasticity.profiles.iaas-small.summary': 1,
    'elasticity.profiles.iaas-medium.summary': 1,
    'elasticity.profiles.iaas-large.summary': 1,
    createdAt: 1,
    updatedAt: 1,
  };

  const docs = await ScenarioModel.find({}, summaryProjection)
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(formatScenarioSummary);
}

/**
 * Fetches one complete saved scenario by ObjectId.
 */
export async function getScenarioById(id, deps) {
  const { ScenarioModel, checkDbConnected } = resolveDeps(deps);
  assertDatabaseReady(checkDbConnected);

  validateObjectId(id, 'id');

  const doc = await ScenarioModel.findById(id).lean();
  if (!doc) {
    throw new NotFoundError('Saved scenario not found.');
  }

  return formatFullScenario(doc);
}

/**
 * Validates and fetches two distinct saved scenarios for side-by-side comparison.
 */
export async function compareScenarios(firstId, secondId, deps) {
  const { ScenarioModel, checkDbConnected } = resolveDeps(deps);
  assertDatabaseReady(checkDbConnected);

  if (!firstId || !secondId) {
    throw new ValidationError('Both first and second scenario IDs are required.', [
      ...(!firstId ? [{ field: 'first', message: 'first query parameter is required.' }] : []),
      ...(!secondId ? [{ field: 'second', message: 'second query parameter is required.' }] : []),
    ]);
  }

  validateObjectId(firstId, 'first');
  validateObjectId(secondId, 'second');

  if (firstId === secondId) {
    throw new ValidationError('Cannot compare a scenario with itself.', [
      { field: 'second', message: 'Please select two different scenarios to compare.' },
    ]);
  }

  const [firstDoc, secondDoc] = await Promise.all([
    ScenarioModel.findById(firstId).lean(),
    ScenarioModel.findById(secondId).lean(),
  ]);

  if (!firstDoc || !secondDoc) {
    const missing = [];
    if (!firstDoc) missing.push(firstId);
    if (!secondDoc) missing.push(secondId);
    throw new NotFoundError(`Scenario not found for ID: ${missing.join(', ')}`);
  }

  return {
    first: formatFullScenario(firstDoc),
    second: formatFullScenario(secondDoc),
  };
}

/**
 * Deletes a saved scenario by ObjectId, returning 404 if absent.
 */
export async function deleteScenarioById(id, deps) {
  const { ScenarioModel, checkDbConnected } = resolveDeps(deps);
  assertDatabaseReady(checkDbConnected);

  validateObjectId(id, 'id');

  const deleted = await ScenarioModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new NotFoundError('Saved scenario not found.');
  }

  return {
    deleted: true,
    id: String(deleted._id),
    scenarioName: deleted.scenarioName,
  };
}

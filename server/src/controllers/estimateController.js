import { calculateCostComparison } from '../services/costService.js';
import { simulateElasticity } from '../services/elasticityService.js';
import { generateRecommendations } from '../services/recommendationService.js';
import { validateWorkloadPayload } from '../services/workloadValidator.js';

/**
 * Handles POST /api/estimate requests.
 * Validates the workload independently and returns recommendations,
 * ABES Cloud monthly cost comparisons, and 24-hour elasticity simulations.
 */
export function postEstimate(req, res, next) {
  try {
    const workload = validateWorkloadPayload(req.body);
    const recommendations = generateRecommendations(workload);
    const costComparison = calculateCostComparison(workload);
    const elasticity = simulateElasticity(workload, recommendations, costComparison);

    res.status(200).json({
      workload,
      recommendations,
      costComparison,
      elasticity,
      meta: {
        phase: 6,
        implementedModules: ['recommendations', 'costComparison', 'elasticity'],
        pendingModules: [],
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

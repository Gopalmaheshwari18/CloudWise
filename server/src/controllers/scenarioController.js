import {
  compareScenarios,
  createScenario,
  deleteScenarioById,
  getScenarioById,
  listScenarios,
} from '../services/scenarioService.js';

export function createScenarioController(deps = {}) {
  return {
    async create(req, res, next) {
      try {
        const scenario = await createScenario(req.body, deps);
        res.status(201).json({ scenario });
      } catch (error) {
        next(error);
      }
    },

    async list(req, res, next) {
      try {
        const scenarios = await listScenarios(deps);
        res.status(200).json({ scenarios, count: scenarios.length });
      } catch (error) {
        next(error);
      }
    },

    async compare(req, res, next) {
      try {
        const { first, second } = req.query;
        const comparison = await compareScenarios(first, second, deps);
        res.status(200).json(comparison);
      } catch (error) {
        next(error);
      }
    },

    async getById(req, res, next) {
      try {
        const scenario = await getScenarioById(req.params.id, deps);
        res.status(200).json({ scenario });
      } catch (error) {
        next(error);
      }
    },

    async remove(req, res, next) {
      try {
        const result = await deleteScenarioById(req.params.id, deps);
        res.status(200).json(result);
      } catch (error) {
        next(error);
      }
    },
  };
}

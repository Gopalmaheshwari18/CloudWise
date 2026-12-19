import { Router } from 'express';
import { createScenarioController } from '../controllers/scenarioController.js';

export function createScenarioRouter(deps = {}) {
  const router = Router();
  const controller = createScenarioController(deps);

  router.post('/', controller.create);
  router.get('/', controller.list);

  // IMPORTANT: /compare must be registered BEFORE /:id so Express doesn't match 'compare' as an :id
  router.get('/compare', controller.compare);

  router.get('/:id', controller.getById);
  router.delete('/:id', controller.remove);

  return router;
}

export default createScenarioRouter();

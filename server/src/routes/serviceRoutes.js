import { Router } from 'express';
import {
  createRelease,
  listReleasesForService,
} from '../controllers/releaseController.js';
import {
  createService,
  deleteService,
  getService,
  listServices,
  updateService,
} from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireAuth);

router.route('/').get(listServices).post(createService);

router
  .route('/:id')
  .all(validateObjectId('id'))
  .get(getService)
  .put(updateService)
  .delete(deleteService);

router
  .route('/:id/releases')
  .all(validateObjectId('id'))
  .get(listReleasesForService)
  .post(createRelease);

export default router;

import { Router } from 'express';
import {
  deleteRelease,
  getRelease,
  rollbackRelease,
  updateReleaseGitInfo,
  updateReleaseStatus,
} from '../controllers/releaseController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireAuth);

router.get('/:id', validateObjectId('id'), getRelease);
router.delete('/:id', validateObjectId('id'), deleteRelease);
router.patch('/:id/git', validateObjectId('id'), updateReleaseGitInfo);
router.patch('/:id/status', validateObjectId('id'), updateReleaseStatus);
router.post('/:id/rollback', validateObjectId('id'), rollbackRelease);

export default router;

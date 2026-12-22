import { Router } from 'express';
import {
  createOfficer,
  getAdminAnalytics,
  getAdminStats,
  getOfficers,
  getSystemSettingsStatus,
  getVerifications,
  reviewVerification,
} from '../controllers/adminController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

// Strictly admin-only endpoints
router.use(protect, authorize('admin'));

router.get('/stats', getAdminStats);
router.get('/analytics', getAdminAnalytics);
router.get('/officers', getOfficers);
router.post('/officers', createOfficer);
router.get('/verifications', getVerifications);
router.put('/verifications/:id', reviewVerification);
router.get('/settings', getSystemSettingsStatus);

export default router;

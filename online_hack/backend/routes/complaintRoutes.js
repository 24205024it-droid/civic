import { Router } from 'express';
import {
  acknowledgeComplaint,
  assignOfficerToComplaint,
  checkDuplicate,
  createComplaint,
  getComplaintById,
  getComplaints,
  getMyComplaints,
  getPublicOverviewStats,
  supportComplaint,
  updateComplaintDepartment,
  updateComplaintStatus,
} from '../controllers/complaintController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

// Public aggregate stats for landing page (strictly counts from MongoDB, no PII)
router.get('/public-stats', getPublicOverviewStats);

// Protected routes
router.use(protect);

// Specific paths MUST be declared before /:id
router.get('/my', getMyComplaints);
router.post('/check-duplicate', checkDuplicate);

router.post('/', uploadImage.single('image'), createComplaint);
router.get('/', getComplaints);
router.get('/:id', getComplaintById);

router.put(
  '/:id/acknowledge',
  authorize('officer', 'admin'),
  acknowledgeComplaint
);
router.put(
  '/:id/status',
  authorize('officer', 'admin'),
  uploadImage.single('afterImage'),
  updateComplaintStatus
);
router.put('/:id/department', authorize('admin'), updateComplaintDepartment);
router.put('/:id/assign', authorize('admin'), assignOfficerToComplaint);
router.post('/:id/support', supportComplaint);

export default router;

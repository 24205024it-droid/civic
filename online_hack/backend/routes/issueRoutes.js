import { Router } from 'express';
import {
  createComplaint,
  getComplaintById,
  getComplaints,
  updateComplaintStatus,
} from '../controllers/complaintController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

router.use(protect);

// Citizen-scoped on GET /api/issues; Officer & Admin see all genuine MongoDB records
router.get('/', (req, res, next) => {
  if (req.user.role === 'citizen') {
    // Delegate to citizen-filtered query without altering existing /api/complaints behavior
    req.query.reportedByMe = 'true';
  }
  return getComplaints(req, res, next);
});

router.post('/', authorize('citizen'), uploadImage.single('image'), createComplaint);
router.get('/:id', getComplaintById);
router.patch(
  '/:id/status',
  authorize('officer', 'admin'),
  uploadImage.single('afterImage'),
  updateComplaintStatus
);

export default router;

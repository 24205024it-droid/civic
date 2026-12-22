import { Router } from 'express';
import {
  analyzeImage,
  extractLocationFromImage,
  getAIStatus,
  verifyRepair,
} from '../controllers/aiController.js';
import { authorize, protect } from '../middleware/auth.js';
import { uploadImage, uploadRepairImages } from '../middleware/upload.js';

const router = Router();

router.use(protect);

router.get('/status', getAIStatus);
router.post('/extract-location', uploadImage.single('image'), extractLocationFromImage);
router.post('/analyze', uploadImage.single('image'), analyzeImage);
router.post(
  '/verify-repair',
  authorize('officer', 'admin'),
  uploadRepairImages.fields([{ name: 'afterImage', maxCount: 1 }]),
  verifyRepair
);

export default router;

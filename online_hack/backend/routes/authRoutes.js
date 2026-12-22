import { Router } from 'express';
import {
  demoLogin,
  getDemoAccounts,
  getProfile,
  login,
  register,
  updateProfile,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/demo-accounts', getDemoAccounts);
router.post('/demo-login', demoLogin);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);

export default router;

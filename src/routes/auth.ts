import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { loginLimiter, passwordRecoveryLimiter, registrationLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/register', registrationLimiter, auth.register);
router.post('/login', loginLimiter, auth.login);
router.post('/refresh', auth.refresh);
router.post('/logout', protect, auth.logout);
router.get('/me', protect, auth.getMe);
router.put('/me', protect, auth.updateProfile);
router.put('/change-password', protect, auth.changePassword);
router.post('/forgot-password', passwordRecoveryLimiter, auth.forgotPassword);
router.post('/reset-password', passwordRecoveryLimiter, auth.resetPassword);

export default router;

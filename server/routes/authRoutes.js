import { Router } from 'express';
import { register, login, getMe } from '../controllers/authController.js';
import { updateProfile, addAddress, updateAddress, deleteAddress, setDefaultAddress } from '../controllers/profileController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);

// Signed-in customer's own profile and address book (always scoped to req.user).
router.put('/profile', protect, updateProfile);
router.post('/addresses', protect, addAddress);
router.put('/addresses/:addressId', protect, updateAddress);
router.delete('/addresses/:addressId', protect, deleteAddress);
router.put('/addresses/:addressId/default', protect, setDefaultAddress);

export default router;

import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  getStats,
  listProducts,
  updateStock,
  listCategories,
  listOrders,
  updateOrderStatus,
  listUsers,
  updateUserRole,
  listReviews,
  deleteReview,
} from '../controllers/adminController.js';

// Every admin endpoint requires a valid JWT (401) AND the admin role (403).
const router = Router();
router.use(protect, authorize('admin'));

router.get('/stats', getStats);
router.get('/products', listProducts);
router.patch('/products/:id/stock', updateStock);
router.get('/categories', listCategories);
router.get('/orders', listOrders);
router.put('/orders/:id/status', updateOrderStatus);
router.get('/users', listUsers);
router.put('/users/:id/role', updateUserRole);
router.get('/reviews', listReviews);
router.delete('/reviews/:id', deleteReview);

export default router;

import { Router } from 'express';
import { getProducts, getProduct, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.route('/').get(getProducts).post(protect, authorize('admin'), createProduct);
router
  .route('/:id') // :id accepts a MongoDB id or a product slug
  .get(getProduct)
  .put(protect, authorize('admin'), updateProduct)
  .delete(protect, authorize('admin'), deleteProduct);

export default router;

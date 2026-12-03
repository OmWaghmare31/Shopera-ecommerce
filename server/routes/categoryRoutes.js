import { Router } from 'express';
import { getCategories, getCategory, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.route('/').get(getCategories).post(protect, authorize('admin'), createCategory);
router
  .route('/:id') // :id accepts a MongoDB id or a category slug
  .get(getCategory)
  .put(protect, authorize('admin'), updateCategory)
  .delete(protect, authorize('admin'), deleteCategory);

export default router;

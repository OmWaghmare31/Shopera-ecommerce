import { Router } from 'express';
import { getProductReviews, createReview } from '../controllers/reviewController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', protect, createReview);
router.get('/:productId', getProductReviews); // public

export default router;

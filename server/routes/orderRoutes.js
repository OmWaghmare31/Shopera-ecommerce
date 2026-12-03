import { Router } from 'express';
import { createOrder, getOrders, getOrder, cancelOrder, getPaymentOptions } from '../controllers/orderController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/payment-options', getPaymentOptions);
router.route('/').get(getOrders).post(createOrder);
router.get('/:id', getOrder);
router.put('/:id/cancel', cancelOrder);

export default router;

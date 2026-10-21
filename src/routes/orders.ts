import { Router } from 'express';
import * as order from '../controllers/orderController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import * as invoice from '../controllers/invoiceController.js';
import { trackOrderLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/', protect, order.createOrder);
router.get('/my', protect, order.getMyOrders);
router.get('/track/:trackingId', trackOrderLimiter, invoice.trackOrder);
router.post('/track/:trackingId/invoice.pdf', trackOrderLimiter, invoice.getTrackedOrderInvoicePdf);
router.get('/:orderId/invoice', protect, invoice.getOrderInvoice);
router.get('/:id', protect, order.getOrderById);
router.get('/', protect, restrictTo('admin'), order.getAllOrders);
router.put('/:id/status', protect, restrictTo('admin'), order.updateOrderStatus);

export default router;

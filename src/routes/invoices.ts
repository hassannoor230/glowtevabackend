import { Router } from 'express';
import * as invoice from '../controllers/invoiceController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.get('/my', protect, invoice.getMyInvoices);
router.get('/:invoiceNumber', protect, invoice.getInvoiceByNumber);
router.get('/:invoiceNumber/pdf', protect, invoice.getInvoicePdf);
router.get('/orders/:orderId/invoice', protect, invoice.getOrderInvoice);

export default router;

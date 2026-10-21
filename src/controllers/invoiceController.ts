import { Request, Response } from 'express';
import { Order } from '../models/Order.js';
import { Invoice } from '../models/Invoice.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success, error } from '../utils/apiResponse.js';
import { AuthRequest } from '../middleware/auth.js';
import {
  createInvoiceForOrder,
  reconcileInvoiceForOrder,
  voidInvoice,
  fromMinor,
} from '../services/invoiceService.js';
import { generateInvoicePdfBuffer } from '../services/pdfService.js';
import {
  invoiceNumberParamSchema,
  trackingIdParamSchema,
  orderIdParamSchema,
  adminInvoicesQuerySchema,
  voidInvoiceSchema,
} from '../validators/invoice.js';

const buildInvoiceView = (invoice: any) => ({
  _id: invoice._id,
  invoiceNumber: invoice.invoiceNumber,
  orderNumber: invoice.orderNumber,
  trackingId: invoice.trackingId,
  order: invoice.order,
  invoiceStatus: invoice.invoiceStatus,
  paymentStatus: invoice.paymentStatus,
  paymentMethod: invoice.paymentMethod,
  currency: invoice.currency,
  items: invoice.items.map((item: any) => ({
    ...item,
    unitPrice: fromMinor(item.unitPriceMinor),
    lineTotal: fromMinor(item.lineTotalMinor),
  })),
  subtotalMinor: invoice.subtotalMinor,
  discountsMinor: invoice.discountsMinor,
  shippingChargesMinor: invoice.shippingChargesMinor,
  taxMinor: invoice.taxMinor,
  totalMinor: invoice.totalMinor,
  customerSnapshot: invoice.customerSnapshot,
  storeSnapshot: invoice.storeSnapshot,
  subtotal: fromMinor(invoice.subtotalMinor),
  discount: fromMinor(invoice.discountsMinor),
  shippingCharges: fromMinor(invoice.shippingChargesMinor),
  tax: fromMinor(invoice.taxMinor),
  total: fromMinor(invoice.totalMinor),
  customer: invoice.customerSnapshot,
  issuedAt: invoice.issuedAt,
  createdAt: invoice.createdAt,
  updatedAt: invoice.updatedAt,
});

export const getMyInvoices = asyncHandler(async (req: AuthRequest, res) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const [invoices, total] = await Promise.all([
    Invoice.find({ customer: req.user!.userId, invoiceStatus: 'issued' })
      .populate('order', 'orderNumber orderStatus paymentStatus total createdAt')
      .sort({ issuedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Invoice.countDocuments({ customer: req.user!.userId, invoiceStatus: 'issued' }),
  ]);
  return success(res, {
    data: invoices.map(buildInvoiceView),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

export const getInvoiceByNumber = asyncHandler(async (req: AuthRequest, res) => {
  const { invoiceNumber } = invoiceNumberParamSchema.parse(req.params);
  const invoice = await Invoice.findOne({ invoiceNumber })
    .populate('order', 'orderNumber orderStatus paymentStatus total createdAt')
    .lean();
  if (!invoice) return error(res, 'Invoice not found', 404);

  const isAdmin = req.user!.role === 'admin';
  if (invoice.invoiceStatus !== 'issued' && !isAdmin) return error(res, 'Invoice not found', 404);
  const isOwner = invoice.customer.toString() === req.user!.userId;
  if (!isAdmin && !isOwner) {
    return error(res, 'Not authorized to view this invoice', 403);
  }
  return success(res, buildInvoiceView(invoice));
});

export const getInvoicePdf = asyncHandler(async (req: AuthRequest, res) => {
  const { invoiceNumber } = invoiceNumberParamSchema.parse(req.params);
  const invoice = await Invoice.findOne({ invoiceNumber }).populate('order').lean();
  if (!invoice) return error(res, 'Invoice not found', 404);

  const isAdmin = req.user!.role === 'admin';
  const isOwner = invoice.customer.toString() === req.user!.userId;
  if (!isAdmin && !isOwner) {
    return error(res, 'Not authorized to download this invoice', 403);
  }
  if (invoice.invoiceStatus !== 'issued' && !isAdmin) return error(res, 'Invoice not found', 404);
  const pdfBuffer = await generateInvoicePdfBuffer(invoice, invoice.storeSnapshot);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.setHeader('Cache-Control', 'private, no-cache');
  return res.send(pdfBuffer);
});

export const getOrderInvoice = asyncHandler(async (req: AuthRequest, res) => {
  const { orderId } = orderIdParamSchema.parse(req.params);
  if (!/^[0-9a-fA-F]{24}$/.test(orderId)) {
    return error(res, 'Invalid order ID format', 400);
  }
  const order = await Order.findById(orderId).lean();
  if (!order) return error(res, 'Order not found', 404);
  if (order.user.toString() !== req.user!.userId && req.user!.role !== 'admin') {
    return error(res, 'Not authorized', 403);
  }
  const invoice = await Invoice.findOne({ order: order._id })
    .populate('order', 'orderNumber orderStatus paymentStatus total createdAt')
    .lean();
  if (!invoice) return error(res, 'Invoice not issued for this order', 404);
  return success(res, buildInvoiceView(invoice));
});

async function buildAdminInvoiceFilter(query: ReturnType<typeof adminInvoicesQuerySchema.parse>) {
  const filter: any = {};
  if (query.search) {
    const safeSearch = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: safeSearch, $options: 'i' };
    filter.$or = [
      { invoiceNumber: regex },
      { orderNumber: regex },
      { trackingId: regex },
      { 'customerSnapshot.name': regex },
    ];
  }
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.invoiceStatus) filter.invoiceStatus = query.invoiceStatus;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.orderStatus) {
    const orderIds = await Order.distinct('_id', { orderStatus: query.orderStatus });
    filter.order = { $in: orderIds };
  }
  if (query.startDate || query.endDate) {
    filter.issuedAt = {};
    if (query.startDate) filter.issuedAt.$gte = new Date(`${query.startDate}T00:00:00.000Z`);
    if (query.endDate) filter.issuedAt.$lte = new Date(`${query.endDate}T23:59:59.999Z`);
  }
  return filter;
}

function buildAdminInvoiceSort(query: ReturnType<typeof adminInvoicesQuerySchema.parse>) {
  let sort: any = { issuedAt: -1 };
  if (query.sort === 'oldest') sort = { issuedAt: 1 };
  if (query.sort === 'total-asc') sort = { totalMinor: 1 };
  if (query.sort === 'total-desc') sort = { totalMinor: -1 };
  return sort;
}

export const getAdminInvoices = asyncHandler(async (req: AuthRequest, res) => {
  const query = adminInvoicesQuerySchema.parse(req.query);
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const filter = await buildAdminInvoiceFilter(query);
  const sort = buildAdminInvoiceSort(query);

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .populate('order', 'orderNumber orderStatus paymentStatus total createdAt')
      .populate('customer', 'name email')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Invoice.countDocuments(filter),
  ]);

  return success(res, {
    data: invoices.map(buildInvoiceView),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export const exportAdminInvoicesCsv = asyncHandler(async (req: AuthRequest, res) => {
  const query = adminInvoicesQuerySchema.parse(req.query);
  const filter = await buildAdminInvoiceFilter(query);
  const total = await Invoice.countDocuments(filter);
  const maxRows = 10000;
  if (total > maxRows) return error(res, `Export is limited to ${maxRows} invoices. Apply filters and try again.`, 400);

  const invoices = await Invoice.find(filter)
    .populate('order', 'orderStatus')
    .sort(buildAdminInvoiceSort(query))
    .limit(maxRows)
    .lean();
  const rows = [
    ['Invoice Number', 'Order Number', 'Tracking ID', 'Customer Name', 'Customer Email', 'Issued At', 'Invoice Status', 'Payment Status', 'Payment Method', 'Order Status', 'Subtotal', 'Discount', 'Shipping', 'Tax', 'Total', 'Currency'],
    ...invoices.map((invoice) => {
      const order = invoice.order as unknown as { orderStatus?: string };
      return [
        invoice.invoiceNumber,
        invoice.orderNumber,
        invoice.trackingId,
        invoice.customerSnapshot?.name,
        invoice.customerSnapshot?.email,
        invoice.issuedAt?.toISOString(),
        invoice.invoiceStatus,
        invoice.paymentStatus,
        invoice.paymentMethod,
        order?.orderStatus,
        fromMinor(invoice.subtotalMinor).toFixed(2),
        fromMinor(invoice.discountsMinor).toFixed(2),
        fromMinor(invoice.shippingChargesMinor).toFixed(2),
        fromMinor(invoice.taxMinor).toFixed(2),
        fromMinor(invoice.totalMinor).toFixed(2),
        invoice.currency,
      ];
    }),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="invoices.csv"');
  res.setHeader('Cache-Control', 'private, no-store');
  return res.send(csv);
});

export const getAdminInvoiceByNumber = asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'admin') return error(res, 'Admin access required', 403);
  const { invoiceNumber } = invoiceNumberParamSchema.parse(req.params);
  const invoice = await Invoice.findOne({ invoiceNumber })
    .populate('order', 'orderNumber orderStatus paymentStatus total createdAt')
    .populate('customer', 'name email')
    .lean();
  if (!invoice) return error(res, 'Invoice not found', 404);
  return success(res, buildInvoiceView(invoice));
});

export const getAdminInvoicePdf = asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'admin') return error(res, 'Admin access required', 403);
  const { invoiceNumber } = invoiceNumberParamSchema.parse(req.params);
  const invoice = await Invoice.findOne({ invoiceNumber }).populate('order').lean();
  if (!invoice) return error(res, 'Invoice not found', 404);

  const pdfBuffer = await generateInvoicePdfBuffer(invoice, invoice.storeSnapshot);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.setHeader('Cache-Control', 'private, no-cache');
  return res.send(pdfBuffer);
});

export const getInvoicesAnalytics = asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'admin') return error(res, 'Admin access required', 403);
  const [totalInvoices, paidInvoices, pendingInvoices, voidInvoices, totalAmount, paidAmount] =
    await Promise.all([
      Invoice.countDocuments(),
      Invoice.countDocuments({ paymentStatus: 'paid', invoiceStatus: 'issued' }),
      Invoice.countDocuments({ paymentStatus: 'pending', invoiceStatus: 'issued' }),
      Invoice.countDocuments({ invoiceStatus: 'void' }),
      Invoice.aggregate([
        { $match: { invoiceStatus: 'issued' } },
        { $group: { _id: null, total: { $sum: '$totalMinor' } } },
      ]),
      Invoice.aggregate([
        { $match: { paymentStatus: 'paid', invoiceStatus: 'issued' } },
        { $group: { _id: null, total: { $sum: '$totalMinor' } } },
      ]),
    ]);
  return success(res, {
    totalInvoices,
    paidInvoices,
    pendingInvoices,
    voidInvoices,
    totalInvoicedAmount: fromMinor(totalAmount[0]?.total ?? 0),
    totalPaidAmount: fromMinor(paidAmount[0]?.total ?? 0),
  });
});

export const reconcileInvoice = asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'admin') return error(res, 'Admin access required', 403);
  const { orderId } = orderIdParamSchema.parse(req.params);
  if (!/^[0-9a-fA-F]{24}$/.test(orderId)) {
    return error(res, 'Invalid order ID format', 400);
  }
  const order = await Order.findById(orderId);
  if (!order) return error(res, 'Order not found', 404);
  const invoice = await reconcileInvoiceForOrder(orderId);
  return success(res, buildInvoiceView(invoice), 'Invoice reconciled');
});

export const voidAdminInvoice = asyncHandler(async (req: AuthRequest, res) => {
  if (req.user!.role !== 'admin') return error(res, 'Admin access required', 403);
  const { invoiceNumber } = invoiceNumberParamSchema.parse(req.params);
  const data = voidInvoiceSchema.parse(req.body);
  const invoice = await voidInvoice(invoiceNumber, req.user!.userId, data.reason);
  return success(res, buildInvoiceView(invoice), 'Invoice voided');
});

export const trackOrder = asyncHandler(async (req: Request, res: Response) => {
  const { trackingId } = trackingIdParamSchema.parse(req.params);
  const email = typeof req.get('X-Order-Email') === 'string' ? req.get('X-Order-Email')!.trim().toLowerCase() : '';
  if (!/^GT-[A-HJ-NP-Z2-9]{10}$/.test(trackingId) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return error(res, 'Enter a valid tracking ID and order email address', 400);
  }
  const order = await Order.findOne({ trackingId }).lean();
  if (!order) return error(res, 'Order not found. Check the tracking ID and email address.', 404);
  const customer = await User.findById(order.user).select('email').lean();
  if (!customer || customer.email.toLowerCase() !== email) {
    return error(res, 'Order not found. Check the tracking ID and email address.', 404);
  }
  const invoice = await Invoice.findOne({ order: order._id, invoiceStatus: 'issued' }).select('invoiceNumber').lean();

  return success(res, {
    trackingId: order.trackingId,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    items: order.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
    })),
    tracking: {
      courier: order.tracking?.courier,
      trackingNumber: order.tracking?.trackingNumber,
      estimatedDelivery: order.tracking?.estimatedDelivery,
      lastUpdate: order.tracking?.lastUpdate,
    },
    statusHistory: (order.statusHistory || []).map(({ status, createdAt }) => ({ status, createdAt })),
    invoiceNumber: invoice?.invoiceNumber,
  });
});

export const getTrackedOrderInvoicePdf = asyncHandler(async (req: Request, res: Response) => {
  const { trackingId } = trackingIdParamSchema.parse(req.params);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^GT-[A-HJ-NP-Z2-9]{10}$/.test(trackingId) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return error(res, 'Enter a valid tracking ID and order email address', 400);
  }

  const order = await Order.findOne({ trackingId }).select('_id user').lean();
  if (!order) return error(res, 'Invoice not found', 404);
  const customer = await User.findById(order.user).select('email').lean();
  if (!customer || customer.email.toLowerCase() !== email) return error(res, 'Invoice not found', 404);

  const invoice = await Invoice.findOne({ order: order._id, invoiceStatus: 'issued' }).populate('order').lean();
  if (!invoice) return error(res, 'Invoice not found', 404);
  const pdfBuffer = await generateInvoicePdfBuffer(invoice, invoice.storeSnapshot);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.setHeader('Cache-Control', 'private, no-store');
  return res.send(pdfBuffer);
});

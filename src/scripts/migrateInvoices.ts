import mongoose from 'mongoose';
import { config } from '../config/index.js';
import { Invoice } from '../models/Invoice.js';
import { InvoiceCounter } from '../models/InvoiceCounter.js';
import { Order } from '../models/Order.js';
import { createInvoiceForOrder, generateTrackingId } from '../services/invoiceService.js';

async function main() {
  if (!config.mongodbUri) {
    throw new Error('MONGODB_URI is required to migrate invoice data.');
  }

  await mongoose.connect(config.mongodbUri, { autoIndex: false });
  try {
    const existingTrackingIds = new Set<string>(
      await Order.distinct('trackingId', { trackingId: { $type: 'string', $ne: '' } })
    );
    const seenTrackingIds = new Set<string>();
    const cursor = Order.find().cursor();
    let processed = 0;

    for await (const order of cursor) {
      if (!order.trackingId || seenTrackingIds.has(order.trackingId)) {
        let trackingId = generateTrackingId();
        while (existingTrackingIds.has(trackingId) || seenTrackingIds.has(trackingId)) trackingId = generateTrackingId();
        order.trackingId = trackingId;
        existingTrackingIds.add(trackingId);
      }
      seenTrackingIds.add(order.trackingId);
      if (!order.invoiceStatus) order.invoiceStatus = 'pending';
      if (!order.statusHistory.length) {
        order.statusHistory.push({ status: 'ORDER_PLACED', createdAt: order.createdAt || new Date() });
      }

      const existingInvoice = await Invoice.findOne({ order: order._id }).lean();
      if (existingInvoice) {
        order.invoiceNumber = existingInvoice.invoiceNumber;
        order.invoiceStatus = existingInvoice.invoiceStatus;
        await order.save();
      } else {
        await order.save();
        await createInvoiceForOrder(order._id.toString());
      }
      processed += 1;
    }

    const existingIndexes = await Order.collection.indexes();
    if (existingIndexes.some((index) => index.name === 'user_1_idempotencyKey_1')) {
      await Order.collection.dropIndex('user_1_idempotencyKey_1');
    }

    await Order.createIndexes();
    await Invoice.createIndexes();
    await InvoiceCounter.createIndexes();
    console.log(`Invoice migration completed for ${processed} orders.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((migrationError: unknown) => {
  console.error('Invoice migration failed:', migrationError);
  process.exitCode = 1;
});

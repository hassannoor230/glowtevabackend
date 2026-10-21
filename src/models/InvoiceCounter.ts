import { Schema, model } from 'mongoose';

const invoiceCounterSchema = new Schema({
  _id: { type: String, required: true },
  sequence: { type: Number, required: true, default: 0 },
});

export const InvoiceCounter = model('InvoiceCounter', invoiceCounterSchema);

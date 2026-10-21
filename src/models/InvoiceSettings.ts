import mongoose, { Document, Schema } from 'mongoose';

export interface IInvoiceSettings extends Document {
  storeName: string;
  storeLogo?: string;
  storeWebsite?: string;
  businessAddress?: string;
  contactEmail?: string;
  contactPhone?: string;
  currency: string;
  invoicePrefix: string;
  invoiceSequence: number;
  taxEnabled: boolean;
  taxRate?: number;
  footerMessage?: string;
  returnPolicy?: string;
  pdfAccentColor?: string;
  pdfTextColor?: string;
  trackingPageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSettingsSchema = new Schema<IInvoiceSettings>(
  {
    storeName: { type: String, default: 'GlowTeva Organics' },
    storeLogo: { type: String },
    storeWebsite: { type: String },
    businessAddress: { type: String },
    contactEmail: { type: String },
    contactPhone: { type: String },
    currency: { type: String, default: 'PKR' },
    invoicePrefix: { type: String, default: 'INV' },
    invoiceSequence: { type: Number, default: 0 },
    taxEnabled: { type: Boolean, default: false },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    footerMessage: { type: String },
    returnPolicy: { type: String },
    pdfAccentColor: { type: String, default: '#C5A46E' },
    pdfTextColor: { type: String, default: '#2C3E2D' },
    trackingPageUrl: { type: String, default: '/track-order' },
  },
  { timestamps: true }
);

export const InvoiceSettings = mongoose.model<IInvoiceSettings>('InvoiceSettings', invoiceSettingsSchema);

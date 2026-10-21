import PDFDocument from 'pdfkit';
import { fromMinor } from './invoiceService.js';
type PdfDocument = PDFKit.PDFDocument;

const CREAM = '#F8F5F0';
const FOREST = '#2C3E2D';
const GOLD = '#C5A46E';
const SOFT_GREEN = '#4A5D4E';
const BORDER = '#DED7CC';
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

function money(minor: number, currency = 'PKR'): string {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromMinor(minor));
}

function drawBarcode(doc: PdfDocument, x: number, y: number, text: string) {
  const barWidth = 2.2;
  const gap = 1.6;
  const height = 30;
  let cx = x;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const bits = code % 2 === 0 ? [1, 0] : [0, 1];
    for (const bit of bits) {
      if (bit) doc.rect(cx, y, barWidth, height).fill(FOREST);
      cx += barWidth + gap;
    }
  }
  cx -= gap;
  doc.font('Helvetica').fontSize(8).fillColor(FOREST).text(text, x, y + height + 6, { width: cx - x, align: 'center' });
}

function drawHeader(doc: PdfDocument, invoice: any, settings: any): number {
  doc.fillColor(CREAM).rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fill();

  doc.strokeColor(GOLD).lineWidth(2).lineCap('round');
  doc.moveTo(MARGIN, 46).lineTo(PAGE_WIDTH - MARGIN, 46).stroke();
  doc.strokeColor(FOREST).lineWidth(0.8);
  doc.moveTo(MARGIN, 49).lineTo(PAGE_WIDTH - MARGIN, 49).stroke();

  let cursorY = 70;
  const hasLogo = Boolean(settings?.storeLogo || settings?.logo);
  let logoRight = MARGIN;
  if (hasLogo) {
    try {
      doc.image(settings.storeLogo || settings.logo, MARGIN, cursorY, { width: 42, height: 42, fit: [42, 42] });
    } catch {
      // ignore image errors
    }
    logoRight = MARGIN + 52;
  }

  doc.font('Times-Bold').fontSize(21).fillColor(FOREST);
  doc.text(settings?.storeName || settings?.name || 'GlowTeva Organics', logoRight, cursorY + 6);
  doc.font('Helvetica').fontSize(9).fillColor(SOFT_GREEN);
  doc.text('Pure by Nature. Luxury by Choice.', logoRight, cursorY + 30);

  const contactLines: string[] = [];
  if (settings?.businessAddress || settings?.address) contactLines.push(settings.businessAddress || settings.address);
  if (settings?.contactEmail) contactLines.push(settings.contactEmail);
  if (settings?.contactPhone) contactLines.push(settings.contactPhone);
  if (contactLines.length > 0) {
    doc.font('Helvetica').fontSize(8).fillColor(SOFT_GREEN);
    doc.text(contactLines.join('  •  '), logoRight, cursorY + 44, { width: 220 });
  }

  const metaX = PAGE_WIDTH - MARGIN - 210;
  doc.font('Times-Bold').fontSize(17).fillColor(FOREST).text('INVOICE', metaX, cursorY);
  doc.font('Helvetica').fontSize(9).fillColor(FOREST);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, metaX, cursorY + 22);
  doc.text(`Order ID: ${invoice.order?.orderNumber || invoice.order}`, metaX, cursorY + 36);
  const issuedAt = new Date(invoice.issuedAt || invoice.createdAt);
  doc.text(
    `Issue Date: ${issuedAt.toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' })}`,
    metaX,
    cursorY + 50
  );
  const orderDate = new Date(invoice.order?.createdAt || issuedAt);
  doc.text(
    `Order Date: ${orderDate.toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' })}`,
    metaX,
    cursorY + 64
  );
  const paymentMethodLabel = String(invoice.paymentMethod || 'COD').replace(/_/g, ' ');
  doc.text(`Payment Method: ${paymentMethodLabel}`, metaX, cursorY + 78);
  const paymentStatusLabel =
    String(invoice.paymentStatus || 'pending').charAt(0).toUpperCase() + String(invoice.paymentStatus || 'pending').slice(1);
  doc.text(`Payment Status: ${paymentStatusLabel}`, metaX, cursorY + 92);

  cursorY = 170;
  doc.strokeColor(BORDER).lineWidth(0.6);
  doc.moveTo(MARGIN, cursorY).lineTo(PAGE_WIDTH - MARGIN, cursorY).stroke();
  return cursorY + 16;
}

function drawCustomerBlock(doc: PdfDocument, invoice: any, cursorY: number): number {
  doc.font('Helvetica-Bold').fontSize(9).fillColor(SOFT_GREEN).text('BILL TO', MARGIN, cursorY);
  doc.font('Helvetica').fontSize(8.5).fillColor(FOREST);
  const customerName = invoice.customerSnapshot?.name || 'Valued Customer';
  const custLines = [
    customerName,
    invoice.customerSnapshot?.email || '',
    ...Object.values(invoice.customerSnapshot?.shippingAddress || {}).filter(Boolean),
  ].filter(Boolean);
  const customerText = custLines.join('\n');
  const customerWidth = 225;
  doc.text(customerText, MARGIN, cursorY + 12, { width: customerWidth });
  const customerHeight = doc.heightOfString(customerText, { width: customerWidth });
  return cursorY + 12 + customerHeight + 14;
}

const COL_X = {
  image: MARGIN,
  name: MARGIN + 38,
  sku: MARGIN + 178,
  variant: MARGIN + 233,
  qty: MARGIN + 307,
  unit: MARGIN + 339,
  disc: MARGIN + 406,
  total: MARGIN + 458,
};

function drawTableHeader(doc: PdfDocument, cursorY: number): number {
  doc.fillColor(FOREST).rect(MARGIN, cursorY, PAGE_WIDTH - 2 * MARGIN, 20).fill();
  doc.fillColor(CREAM).font('Helvetica-Bold').fontSize(7.5);
  const headers = [
    { x: COL_X.name, width: 136, text: 'PRODUCT', align: 'left' as const },
    { x: COL_X.sku, width: 52, text: 'SKU', align: 'left' as const },
    { x: COL_X.variant, width: 72, text: 'VARIANT', align: 'left' as const },
    { x: COL_X.qty, width: 30, text: 'QTY', align: 'right' as const },
    { x: COL_X.unit, width: 64, text: 'UNIT PRICE', align: 'right' as const },
    { x: COL_X.disc, width: 50, text: 'DISCOUNT', align: 'right' as const },
    { x: COL_X.total, width: 57, text: 'LINE TOTAL', align: 'right' as const },
  ];
  headers.forEach((h) => doc.text(h.text, h.x, cursorY + 6, { width: h.width, align: h.align, lineBreak: false }));
  return cursorY + 20;
}

function drawItemRow(doc: PdfDocument, item: any, rowTop: number, thumbnailBuffer: Buffer | null, currency: string): number {
  const variantLabel =
    item.variant && Object.keys(item.variant).length
      ? Object.entries(item.variant).map(([k, v]) => `${k}: ${v}`).join(', ')
      : '—';
  const nameWidth = 136;
  const skuWidth = 52;
  const variantWidth = 72;
  doc.font('Helvetica').fontSize(8);
  const textHeight = Math.max(
    doc.heightOfString(item.name, { width: nameWidth }),
    doc.heightOfString(item.sku || '—', { width: skuWidth }),
    doc.heightOfString(variantLabel, { width: variantWidth })
  );
  const rowHeight = Math.max(38, textHeight + 10);

  if (thumbnailBuffer) {
    try {
      doc.image(thumbnailBuffer, COL_X.image, rowTop + (rowHeight - 30) / 2, { width: 30, height: 30, fit: [30, 30] });
    } catch {
      // ignore
    }
  }
  doc.fillColor(FOREST).font('Helvetica').fontSize(8);
  doc.text(item.name, COL_X.name, rowTop + 5, { width: nameWidth });
  doc.text(item.sku || '—', COL_X.sku, rowTop + 5, { width: skuWidth });
  doc.text(variantLabel, COL_X.variant, rowTop + 5, { width: variantWidth });
  doc.text(String(item.quantity), COL_X.qty, rowTop + 5, { width: 30, align: 'right', lineBreak: false });
  doc.text(money(item.unitPriceMinor, currency), COL_X.unit, rowTop + 5, { width: 64, align: 'right', lineBreak: false });
  doc.text('—', COL_X.disc, rowTop + 5, { width: 50, align: 'right', lineBreak: false });
  doc.font('Helvetica-Bold').text(money(item.lineTotalMinor, currency), COL_X.total, rowTop + 5, { width: 57, align: 'right', lineBreak: false });
  doc.strokeColor(BORDER).lineWidth(0.4);
  doc.moveTo(MARGIN, rowTop + rowHeight).lineTo(PAGE_WIDTH - MARGIN, rowTop + rowHeight).stroke();
  return rowHeight;
}

function drawSummary(doc: PdfDocument, invoice: any, cursorY: number): number {
  const summaryX = PAGE_WIDTH - MARGIN - 190;
  const summaryRows = [
    { label: 'Subtotal', value: money(invoice.subtotalMinor, invoice.currency), bold: false },
    { label: 'Product Discount', value: invoice.discountsMinor > 0 ? `-${money(invoice.discountsMinor, invoice.currency)}` : '—', bold: false },
    { label: 'Coupon Discount', value: '—', bold: false },
    { label: 'Shipping Charges', value: invoice.shippingChargesMinor === 0 ? 'Free' : money(invoice.shippingChargesMinor, invoice.currency), bold: false },
  ];
  if (invoice.taxMinor > 0) {
    summaryRows.push({ label: 'Tax', value: money(invoice.taxMinor, invoice.currency), bold: false });
  }
  summaryRows.push({ label: 'Total Payable', value: money(invoice.totalMinor, invoice.currency), bold: true });

  doc.font('Helvetica').fontSize(8.5);
  summaryRows.forEach((row) => {
    doc.font(row.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(row.bold ? 9.5 : 8.5).fillColor(row.bold ? FOREST : SOFT_GREEN);
    doc.text(row.label, summaryX, cursorY, { width: 120, lineBreak: false });
    doc.text(row.value, summaryX + 120, cursorY, { width: 70, align: 'right', lineBreak: false });
    cursorY += row.bold ? 16 : 13;
  });
  return cursorY + 10;
}

function drawFooter(doc: PdfDocument, invoice: any, settings: any, cursorY: number) {
  const footerTop = PAGE_HEIGHT - MARGIN - 78;
  const top = Math.max(cursorY, footerTop);

  doc.strokeColor(BORDER).lineWidth(0.6);
  doc.moveTo(MARGIN, top).lineTo(PAGE_WIDTH - MARGIN, top).stroke();
  let y = top + 10;

  doc.font('Helvetica-Bold').fontSize(8).fillColor(SOFT_GREEN).text('ORDER TRACKING ID', MARGIN, y);
  doc.font('Courier-Bold').fontSize(13).fillColor(FOREST).text(invoice.trackingId, MARGIN, y + 10);
  drawBarcode(doc, MARGIN + 150, y + 2, invoice.trackingId);
  doc.font('Helvetica').fontSize(7.5).fillColor(SOFT_GREEN);
  if (settings?.trackingPageUrl) {
    doc.text(`Track your order at ${settings.trackingPageUrl} using this ID.`, MARGIN + 150, y + 44, { width: 200 });
  }

  const supportX = PAGE_WIDTH - MARGIN - 180;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(SOFT_GREEN).text('CUSTOMER SUPPORT', supportX, y);
  doc.font('Helvetica').fontSize(7.5).fillColor(FOREST);
  if (settings?.contactEmail) doc.text(settings.contactEmail, supportX, y + 10);
  if (settings?.contactPhone) doc.text(settings.contactPhone, supportX, y + 18);

  if (settings?.returnPolicy) {
    doc.font('Helvetica-Bold').fontSize(8).fillColor(SOFT_GREEN).text('RETURN & REFUND POLICY', supportX, y + 30);
    doc.font('Helvetica').fontSize(7.5).fillColor(FOREST);
    doc.text(settings.returnPolicy, supportX, y + 40, { width: 170 });
  }

  const bottomY = PAGE_HEIGHT - MARGIN - 34;
  if (settings?.footerMessage) {
    doc.font('Times-Italic').fontSize(11).fillColor(GOLD).text(settings.footerMessage, MARGIN, bottomY);
  } else {
    doc.font('Times-Italic').fontSize(11).fillColor(GOLD).text('Thank you for your order.', MARGIN, bottomY);
  }
  if (settings?.storeWebsite || settings?.website) {
    doc.font('Helvetica').fontSize(7.5).fillColor(SOFT_GREEN).text(settings.storeWebsite || settings.website, PAGE_WIDTH - MARGIN - 120, bottomY + 2, { align: 'right' });
  }
}

export async function generateInvoicePdfBuffer(invoice: any, settings: any): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'portrait',
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    info: {
      Title: `Invoice ${invoice.invoiceNumber}`,
      Author: settings?.storeName || settings?.name || 'GlowTeva Organics',
      Subject: `Order ${invoice.order?.orderNumber || invoice.order}`,
    },
  });

  const buffers: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => buffers.push(chunk));
  const pdfReady = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);
  });

  let cursorY = drawHeader(doc, invoice, settings);
  cursorY = drawCustomerBlock(doc, invoice, cursorY);
  cursorY = drawTableHeader(doc, cursorY);

  const items = invoice.items || [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    let thumbnailBuffer: Buffer | null = null;
    const thumb = item.thumbnail || invoice.order?.items?.[i]?.thumbnail;
    if (thumb) thumbnailBuffer = await fetchImageBuffer(thumb);

    doc.font('Helvetica').fontSize(8);
    const rowHeight = Math.max(
      38,
      doc.heightOfString(item.name, { width: 136 }) + 10,
      doc.heightOfString(item.variant && Object.keys(item.variant).length
        ? Object.entries(item.variant).map(([key, value]) => `${key}: ${value}`).join(', ')
        : '—', { width: 72 }) + 10
    );
    const summaryAndFooterSpace = 200;
    if (cursorY + rowHeight + summaryAndFooterSpace > PAGE_HEIGHT - MARGIN) {
      doc.addPage();
      cursorY = drawHeader(doc, invoice, settings);
      cursorY = drawTableHeader(doc, cursorY);
    }
    cursorY += drawItemRow(doc, item, cursorY, thumbnailBuffer, invoice.currency || 'PKR');
  }

  cursorY = drawSummary(doc, invoice, cursorY);
  drawFooter(doc, invoice, settings, cursorY);

  doc.end();
  return pdfReady;
}

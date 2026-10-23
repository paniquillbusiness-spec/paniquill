import PDFDocument from 'pdfkit';
import { Order } from './order.entity';

const inr = (paise: number) => 'Rs ' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });

/**
 * Builds a simple invoice PDF in memory. Seller details come only from optional env settings
 * (SELLER_NAME, SELLER_ADDRESS, SELLER_GSTIN): nothing is invented, and GST lines appear only if GST was charged.
 */
export function buildInvoice(o: Order, customer: { name: string; email: string }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const navy = '#003366';
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(22).text(process.env.SELLER_NAME || 'Paniquill');
    doc.font('Helvetica').fontSize(10).fillColor('#444');
    if (process.env.SELLER_ADDRESS) doc.text(process.env.SELLER_ADDRESS);
    if (process.env.SELLER_GSTIN) doc.text(`GSTIN: ${process.env.SELLER_GSTIN}`);
    doc.moveDown();

    doc.fillColor(navy).font('Helvetica-Bold').fontSize(16).text(o.gstPaise ? 'Tax invoice' : 'Invoice');
    doc.font('Helvetica').fontSize(10).fillColor('#222');
    doc.text(`Order number: ${o.id.slice(0, 8).toUpperCase()}`);
    doc.text(`Date: ${(o.paidAt ?? o.createdAt).toISOString().slice(0, 10)}`);
    doc.text(`Status: ${o.status}`);
    if (o.trackingId) doc.text(`Courier: ${o.carrier ?? '-'}   Tracking number: ${o.trackingId}`);
    doc.moveDown();

    doc.font('Helvetica-Bold').text('Billed to');
    doc.font('Helvetica').text(`${customer.name} (${customer.email})`);
    doc.text(`${o.address.name}, ${o.address.line1}, ${o.address.city}, ${o.address.state} ${o.address.pincode}`);
    doc.text(`Phone: ${o.address.phone}`);
    doc.moveDown();

    const y0 = doc.y;
    doc.font('Helvetica-Bold').text('Item', 50, y0).text('Qty', 330, y0, { width: 40, align: 'right' }).text('Price', 380, y0, { width: 70, align: 'right' }).text('Amount', 460, y0, { width: 85, align: 'right' });
    doc.moveTo(50, y0 + 15).lineTo(545, y0 + 15).strokeColor('#ccc').stroke();
    doc.font('Helvetica');
    let y = y0 + 22;
    for (const i of o.items) {
      doc.text(i.name, 50, y, { width: 270 }).text(String(i.qty), 330, y, { width: 40, align: 'right' }).text(inr(i.unitPaise), 380, y, { width: 70, align: 'right' }).text(inr(i.unitPaise * i.qty), 460, y, { width: 85, align: 'right' });
      y = Math.max(doc.y, y + 16) + 4;
    }
    doc.moveTo(50, y).lineTo(545, y).strokeColor('#ccc').stroke();
    y += 8;
    const line = (label: string, v: string, bold = false) => { doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').text(label, 330, y, { width: 120, align: 'right' }).text(v, 460, y, { width: 85, align: 'right' }); y += 18; };
    const subtotal = o.subtotalPaise || o.items.reduce((a, i) => a + i.unitPaise * i.qty, 0);
    line('Subtotal', inr(subtotal));
    if (o.discountPaise) line(`Discount${o.couponCode ? ` (${o.couponCode})` : ''}`, '-' + inr(o.discountPaise));
    line('Shipping', 'Free');
    if (o.gstPaise) line('GST', inr(o.gstPaise));
    line('Total', inr(o.totalPaise), true);
    doc.fontSize(9).fillColor('#666').text('Thank you for choosing Paniquill.', 50, y + 20);
    doc.end();
  });
}

/**
 * Packing slip that goes inside the parcel. For gifts it is addressed to the recipient, shows the gift note,
 * and (if the buyer asked) shows no prices at all.
 */
export function buildPackingSlip(o: Order): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const navy = '#003366';
    const showPrices = !o.gift?.hidePrices;
    const to = o.gift?.recipient ?? o.address;
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(22).text(process.env.SELLER_NAME || 'Paniquill');
    doc.moveDown(0.5).fontSize(16).text(o.gift ? 'A gift for you' : 'Packing slip');
    doc.font('Helvetica').fontSize(10).fillColor('#222').text(`Order number: ${o.id.slice(0, 8).toUpperCase()}`);
    doc.moveDown();
    doc.font('Helvetica-Bold').text('Deliver to');
    doc.font('Helvetica').text(to.name).text(to.line1).text(`${to.city}, ${to.state} ${to.pincode}`).text(to.country && to.country !== 'IN' ? to.country : 'India').text(`Phone: ${to.phone}`);
    doc.moveDown();
    if (o.gift?.message) {
      doc.font('Helvetica-Bold').text('Gift message');
      doc.font('Helvetica-Oblique').fontSize(12).text(`"${o.gift.message}"`, { width: 495 });
      doc.fontSize(10).moveDown();
    }
    const y0 = doc.y;
    doc.font('Helvetica-Bold').text('Item', 50, y0).text('Qty', 380, y0, { width: 40, align: 'right' });
    if (showPrices) doc.text('Amount', 460, y0, { width: 85, align: 'right' });
    doc.moveTo(50, y0 + 15).lineTo(545, y0 + 15).strokeColor('#ccc').stroke();
    doc.font('Helvetica');
    let y = y0 + 22;
    for (const i of o.items) {
      doc.text(i.name, 50, y, { width: 320 }).text(String(i.qty), 380, y, { width: 40, align: 'right' });
      if (showPrices) doc.text(inr(i.unitPaise * i.qty), 460, y, { width: 85, align: 'right' });
      y = Math.max(doc.y, y + 16) + 4;
    }
    if (showPrices) doc.font('Helvetica-Bold').text(`Total: ${inr(o.totalPaise)}`, 380, y + 10, { width: 165, align: 'right' });
    doc.font('Helvetica').fontSize(9).fillColor('#666').text('With care, from Paniquill.', 50, y + 40);
    doc.end();
  });
}

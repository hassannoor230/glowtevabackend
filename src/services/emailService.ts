import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { config } from '../config/index.js';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface OrderItemEmail {
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
  thumbnail?: string;
}

class EmailService {
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter | null {
    if (this.transporter) return this.transporter;

    if (!config.smtp.host || !config.smtp.user || !config.smtp.pass) {
      console.warn('SMTP not configured. Emails will not be sent.');
      return null;
    }

    this.transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });

    return this.transporter;
  }

  async sendEmail(options: EmailOptions): Promise<boolean> {
    const transporter = this.getTransporter();
    if (!transporter) {
      console.log('Email not sent (SMTP not configured):', options.subject);
      return false;
    }

    try {
      await transporter.sendMail({
        from: `"GlowTeva Organics" <${config.smtp.from}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });
      console.log('Email sent successfully:', options.subject, '→', options.to);
      return true;
    } catch (error: any) {
      const errMsg = error?.message || String(error);
      const errCode = error?.code || 'UNKNOWN';
      console.error(`Failed to send email [${errCode}]:`, options.subject, '→', options.to, '-', errMsg);
      return false;
    }
  }

  async testConnection(): Promise<boolean> {
    const transporter = this.getTransporter();
    if (!transporter) {
      console.warn('SMTP not configured. Cannot test connection.');
      return false;
    }
    try {
      await transporter.verify();
      console.log('SMTP connection verified successfully.');
      return true;
    } catch (error) {
      console.error('SMTP connection failed:', error);
      return false;
    }
  }

  async sendContactNotification(contactData: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<boolean> {
    const adminHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .field { margin-bottom: 16px; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #4A5D4E; margin-bottom: 4px; }
            .value { font-size: 16px; color: #2C3E2D; }
            .message-box { background: #F8F5F0; border-radius: 8px; padding: 16px; border: 1px solid #DED7CC; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">New Contact Message</div>
            </div>
            <div class="field">
              <div class="label">Name</div>
              <div class="value">${contactData.name}</div>
            </div>
            <div class="field">
              <div class="label">Email</div>
              <div class="value">${contactData.email}</div>
            </div>
            <div class="field">
              <div class="label">Subject</div>
              <div class="value">${contactData.subject}</div>
            </div>
            <div class="field">
              <div class="label">Message</div>
              <div class="message-box">${contactData.message.replace(/\n/g, '<br>')}</div>
            </div>
            <div class="footer">
              Sent from GlowTeva Organics Contact Form
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({
      to: config.adminEmail,
      subject: `New Contact: ${contactData.subject}`,
      html: adminHtml,
    });
  }

  async sendContactConfirmation(contactData: {
    name: string;
    email: string;
  }): Promise<boolean> {
    const userHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .content { font-size: 16px; color: #2C3E2D; }
            .gold-line { height: 1px; width: 64px; background: #C5A46E; margin: 24px auto; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">Thank you for reaching out</div>
            </div>
            <div class="content">
              <p>Dear ${contactData.name},</p>
              <p>We've received your message and our team will get back to you within 24 hours.</p>
              <p>In the meantime, feel free to explore our <a href="${config.clientUrl}/shop" style="color: #C5A46E;">latest collections</a> or read our <a href="${config.clientUrl}/journal" style="color: #C5A46E;">journal</a> for skincare rituals and tips.</p>
            </div>
            <div class="gold-line"></div>
            <div class="footer">
              With botanical care,<br>The GlowTeva Team
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({
      to: contactData.email,
      subject: 'We received your message - GlowTeva Organics',
      html: userHtml,
    });
  }

  async sendOrderConfirmation(orderData: {
    orderNumber: string;
    orderId: string;
    invoiceNumber?: string;
    trackingId?: string;
    userEmail: string;
    userName: string;
    items: OrderItemEmail[];
    subtotal: number;
    shippingCost: number;
    discount: number;
    total: number;
    paymentMethod: string;
    orderStatus: string;
    shippingAddress: {
      firstName: string;
      lastName: string;
      street: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
  }): Promise<boolean> {
    const itemsHtml = orderData.items
      .map(
        (item) => `
        <tr>
          <td style="padding:12px;border:1px solid #DED7CC;font-size:14px;color:#2C3E2D;">
            ${item.name} (x${item.quantity})
          </td>
          <td style="padding:12px;border:1px solid #DED7CC;font-size:14px;color:#2C3E2D;text-align:right;">
            $${item.subtotal.toFixed(2)}
          </td>
        </tr>`
      )
      .join('');

    const paymentMethodName = orderData.paymentMethod.replace('_', ' ');

    const userHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .status-badge { display: inline-block; background: #2C3E2D; color: #C5A46E; padding: 6px 16px; border-radius: 20px; font-size: 13px; font-weight: 600; letter-spacing: 0.05em; margin-top: 8px; }
            .section { margin: 24px 0; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #4A5D4E; margin-bottom: 4px; }
            .value { font-size: 15px; color: #2C3E2D; }
            table { width: 100%; border-collapse: collapse; margin: 16px 0; }
            th { text-align: left; padding: 12px; background: #F8F5F0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #4A5D4E; border-bottom: 2px solid #C5A46E; }
            .summary-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px; color: #2C3E2D; }
            .summary-row.total { border-top: 2px solid #C5A46E; margin-top: 8px; padding-top: 12px; font-weight: 700; font-size: 16px; color: #2C3E2D; }
            .gold-line { height: 1px; width: 64px; background: #C5A46E; margin: 24px auto; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
            .order-id { font-family: monospace; background: #F8F5F0; padding: 2px 8px; border-radius: 4px; font-size: 14px; color: #C5A46E; }
            .address-box { background: #F8F5F0; border-radius: 8px; padding: 16px; border: 1px solid #DED7CC; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">Order Confirmation</div>
              <div class="status-badge">Order ${orderData.orderStatus}</div>
            </div>
            <div class="section">
              <p style="font-size:16px;color:#2C3E2D;">Dear ${orderData.userName},</p>
              <p style="font-size:15px;color:#2C3E2D;">Thank you for your order! Your order has been ${orderData.orderStatus === 'CONFIRMED' ? 'confirmed' : 'received'}.</p>
              <p style="font-size:15px;color:#2C3E2D;">Your Order ID: <span class="order-id">${orderData.orderNumber}</span></p>
              ${orderData.invoiceNumber ? `<p style="font-size:15px;color:#2C3E2D;">Invoice: <span class="order-id">${orderData.invoiceNumber}</span></p>` : ''}
              ${orderData.trackingId ? `<p style="font-size:15px;color:#2C3E2D;">Tracking ID: <span class="order-id">${orderData.trackingId}</span></p>` : ''}
            </div>
            <div class="section">
              <div class="label">Order Details</div>
              <table>
                <thead><tr><th>Item</th><th style="text-align:right">Total</th></tr></thead>
                <tbody>${itemsHtml}</tbody>
              </table>
            </div>
            <div class="section">
              <div class="label">Shipping Address</div>
              <div class="address-box">
                <p style="font-size:15px;color:#2C3E2D;">${orderData.shippingAddress.firstName} ${orderData.shippingAddress.lastName}</p>
                <p style="font-size:14px;color:#2C3E2D;">${orderData.shippingAddress.street}</p>
                <p style="font-size:14px;color:#2C3E2D;">${orderData.shippingAddress.city}, ${orderData.shippingAddress.state} ${orderData.shippingAddress.postalCode}</p>
                <p style="font-size:14px;color:#2C3E2D;">${orderData.shippingAddress.country}</p>
              </div>
            </div>
            <div class="section">
              <div class="summary-row"><span>Subtotal</span><span>$${orderData.subtotal.toFixed(2)}</span></div>
              <div class="summary-row"><span>Shipping</span><span>${orderData.shippingCost === 0 ? 'Free' : '$' + orderData.shippingCost.toFixed(2)}</span></div>
              ${orderData.discount > 0 ? `<div class="summary-row"><span>Discount</span><span>-$${orderData.discount.toFixed(2)}</span></div>` : ''}
              <div class="summary-row total"><span>Total</span><span>$${orderData.total.toFixed(2)}</span></div>
            </div>
            <div class="gold-line"></div>
            <div class="footer">
              Payment Method: ${paymentMethodName}<br>
              Sign in to your account to view your invoice and use your tracking ID with the email address on your order at ${config.clientUrl}/track-order.<br>
              With botanical care,<br>The GlowTeva Team
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({
      to: orderData.userEmail,
      subject: `Order ${orderData.orderNumber} - GlowTeva Organics`,
      html: userHtml,
    });
  }

  async sendOrderAdminNotification(orderData: {
    orderNumber: string;
    orderId: string;
    userName: string;
    userEmail: string;
    items: OrderItemEmail[];
    subtotal: number;
    shippingCost: number;
    discount: number;
    total: number;
    paymentMethod: string;
    orderStatus: string;
    shippingAddress: {
      firstName: string;
      lastName: string;
      street: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
  }): Promise<boolean> {
    const itemsHtml = orderData.items
      .map(
        (item) => `
        <tr>
          <td style="padding:12px;border:1px solid #DED7CC;font-size:14px;color:#2C3E2D;">
            ${item.name} (x${item.quantity})
          </td>
          <td style="padding:12px;border:1px solid #DED7CC;font-size:14px;color:#2C3E2D;text-align:right;">
            $${item.subtotal.toFixed(2)}
          </td>
        </tr>`
      )
      .join('');

    const paymentMethodName = orderData.paymentMethod.replace('_', ' ');

    const adminHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .alert-badge { display: inline-block; background: #C5A46E; color: #2C3E2D; padding: 6px 16px; border-radius: 20px; font-size: 13px; font-weight: 600; letter-spacing: 0.05em; }
            .section { margin: 24px 0; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #4A5D4E; margin-bottom: 4px; }
            .value { font-size: 15px; color: #2C3E2D; }
            table { width: 100%; border-collapse: collapse; margin: 16px 0; }
            th { text-align: left; padding: 12px; background: #F8F5F0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #4A5D4E; border-bottom: 2px solid #C5A46E; }
            .summary-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px; color: #2C3E2D; }
            .summary-row.total { border-top: 2px solid #C5A46E; margin-top: 8px; padding-top: 12px; font-weight: 700; font-size: 16px; color: #2C3E2D; }
            .gold-line { height: 1px; width: 64px; background: #C5A46E; margin: 24px auto; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
            .order-id { font-family: monospace; background: #F8F5F0; padding: 2px 8px; border-radius: 4px; font-size: 14px; color: #C5A46E; }
            .address-box { background: #F8F5F0; border-radius: 8px; padding: 16px; border: 1px solid #DED7CC; }
            .customer-link { color: #C5A46E; text-decoration: none; font-weight: 600; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">New Order Received</div>
              <div class="alert-badge">ACTION REQUIRED</div>
            </div>
            <div class="section">
              <p style="font-size:16px;color:#2C3E2D;">A new order has been placed.</p>
              <p style="font-size:15px;color:#2C3E2D;">Order ID: <span class="order-id">${orderData.orderNumber}</span></p>
            </div>
            <div class="section">
              <div class="label">Customer</div>
              <div class="value">${orderData.userName} (${orderData.userEmail})</div>
            </div>
            <div class="section">
              <div class="label">Order Details</div>
              <table>
                <thead><tr><th>Item</th><th style="text-align:right">Total</th></tr></thead>
                <tbody>${itemsHtml}</tbody>
              </table>
            </div>
            <div class="section">
              <div class="label">Shipping Address</div>
              <div class="address-box">
                <p style="font-size:15px;color:#2C3E2D;">${orderData.shippingAddress.firstName} ${orderData.shippingAddress.lastName}</p>
                <p style="font-size:14px;color:#2C3E2D;">${orderData.shippingAddress.street}</p>
                <p style="font-size:14px;color:#2C3E2D;">${orderData.shippingAddress.city}, ${orderData.shippingAddress.state} ${orderData.shippingAddress.postalCode}</p>
                <p style="font-size:14px;color:#2C3E2D;">${orderData.shippingAddress.country}</p>
              </div>
            </div>
            <div class="section">
              <div class="summary-row"><span>Subtotal</span><span>$${orderData.subtotal.toFixed(2)}</span></div>
              <div class="summary-row"><span>Shipping</span><span>${orderData.shippingCost === 0 ? 'Free' : '$' + orderData.shippingCost.toFixed(2)}</span></div>
              ${orderData.discount > 0 ? `<div class="summary-row"><span>Discount</span><span>-$${orderData.discount.toFixed(2)}</span></div>` : ''}
              <div class="summary-row total"><span>Total</span><span>$${orderData.total.toFixed(2)}</span></div>
            </div>
            <div class="gold-line"></div>
            <div class="footer">
              Payment Method: ${paymentMethodName}<br>
              Status: ${orderData.orderStatus}<br>
              The GlowTeva Team
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({
      to: config.adminEmail,
      subject: `New Order ${orderData.orderNumber} - ${orderData.userName}`,
      html: adminHtml,
    });
  }

  async sendInvoiceReady(orderData: {
    orderNumber: string;
    invoiceNumber: string;
    trackingId: string;
    userEmail: string;
    userName: string;
    total: number;
    paymentMethod: string;
    invoiceUrl: string;
  }): Promise<boolean> {
    const userHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .section { margin: 24px 0; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #4A5D4E; margin-bottom: 4px; }
            .value { font-size: 15px; color: #2C3E2D; }
            .invoice-id { font-family: monospace; background: #F8F5F0; padding: 2px 8px; border-radius: 4px; font-size: 14px; color: #C5A46E; }
            .button { display: inline-block; background: #2C3E2D; color: #ffffff; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: 600; letter-spacing: 0.05em; margin-top: 12px; }
            .gold-line { height: 1px; width: 64px; background: #C5A46E; margin: 24px auto; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">Your invoice is ready</div>
            </div>
            <div class="section">
              <p style="font-size:16px;color:#2C3E2D;">Dear ${orderData.userName},</p>
              <p style="font-size:15px;color:#2C3E2D;">Thank you for your order! Your invoice has been issued and is available for download.</p>
              <p style="font-size:15px;color:#2C3E2D;">Order ID: <span class="invoice-id">${orderData.orderNumber}</span></p>
              <p style="font-size:15px;color:#2C3E2D;">Invoice Number: <span class="invoice-id">${orderData.invoiceNumber}</span></p>
              <p style="font-size:15px;color:#2C3E2D;">Tracking ID: <span class="invoice-id">${orderData.trackingId}</span></p>
            </div>
            <div class="section">
              <div class="summary-row"><span>Total</span><span>$${orderData.total.toFixed(2)}</span></div>
              <div class="summary-row"><span>Payment Method</span><span>${orderData.paymentMethod.replace('_', ' ')}</span></div>
              <a href="${orderData.invoiceUrl}" class="button">Download Invoice</a>
            </div>
            <div class="gold-line"></div>
            <div class="footer">
              You can track your order from your account page.<br>
              With botanical care,<br>The GlowTeva Team
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({
      to: orderData.userEmail,
      subject: `Invoice ${orderData.invoiceNumber} - GlowTeva Organics`,
      html: userHtml,
    });
  }

  async sendNewsletterWelcome(subscriberEmail: string, adminEmail: string): Promise<boolean> {
    const userHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .content { font-size: 16px; color: #2C3E2D; }
            .gold-line { height: 1px; width: 64px; background: #C5A46E; margin: 24px auto; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">Welcome to the Family</div>
            </div>
            <div class="content">
              <p>Dear valued customer,</p>
              <p>Thank you for subscribing to the GlowTeva newsletter! You'll receive exclusive offers, skincare rituals, and ingredient insights directly in your inbox.</p>
              <p>Explore our <a href="${config.clientUrl}/shop" style="color: #C5A46E;">latest collections</a> or read our <a href="${config.clientUrl}/journal" style="color: #C5A46E;">journal</a> for skincare tips.</p>
            </div>
            <div class="gold-line"></div>
            <div class="footer">
              With botanical care,<br>The GlowTeva Team
            </div>
          </div>
        </body>
      </html>
    `;

    const adminHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .field { margin-bottom: 16px; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #4A5D4E; margin-bottom: 4px; }
            .value { font-size: 16px; color: #2C3E2D; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">New Newsletter Subscriber</div>
            </div>
            <div class="field">
              <div class="label">Subscriber Email</div>
              <div class="value">${subscriberEmail}</div>
            </div>
            <div class="footer">
              Sent from GlowTeva Organics Newsletter
            </div>
          </div>
        </body>
      </html>
    `;

    await this.sendEmail({
      to: subscriberEmail,
      subject: 'Welcome to GlowTeva Newsletter',
      html: userHtml,
    });

    return this.sendEmail({
      to: adminEmail,
      subject: 'New Newsletter Subscriber - GlowTeva',
      html: adminHtml,
    });
  }

  async sendNewsletterAdminNotification(subscriberEmail: string): Promise<boolean> {
    const adminHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Georgia, serif; line-height: 1.6; color: #2C3E2D; max-width: 600px; margin: 0 auto; padding: 20px; background: #F8F5F0; }
            .container { background: white; border-radius: 12px; padding: 32px; border: 1px solid #DED7CC; }
            .header { text-align: center; margin-bottom: 24px; }
            .logo { font-size: 24px; font-weight: 600; color: #2C3E2D; letter-spacing: 0.15em; }
            .tagline { color: #C5A46E; font-size: 14px; margin-top: 4px; }
            .field { margin-bottom: 16px; }
            .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #4A5D4E; margin-bottom: 4px; }
            .value { font-size: 16px; color: #2C3E2D; }
            .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #DED7CC; color: #4A5D4E; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">GLOWTEVA</div>
              <div class="tagline">New Newsletter Subscriber</div>
            </div>
            <div class="field">
              <div class="label">Subscriber Email</div>
              <div class="value">${subscriberEmail}</div>
            </div>
            <div class="footer">
              Sent from GlowTeva Organics Newsletter
            </div>
          </div>
        </body>
      </html>
    `;

    return this.sendEmail({
      to: config.adminEmail,
      subject: 'New Newsletter Subscriber - GlowTeva',
      html: adminHtml,
    });
  }
}

export const emailService = new EmailService();
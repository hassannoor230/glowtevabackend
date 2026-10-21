import { SiteSettings, HeroSection, BlogPost, Media, PaymentSettings } from '../models/Settings.js';
import { InvoiceSettings } from '../models/InvoiceSettings.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { success, error } from '../utils/apiResponse.js';
import { AuthRequest } from '../middleware/auth.js';
import { z } from 'zod';

export const getSettings = asyncHandler(async (req: AuthRequest, res) => {
  const [siteSettings, heroSections, blogPosts, media] = await Promise.all([
    SiteSettings.findOne().lean(),
    HeroSection.find().sort({ position: 1 }).lean(),
    BlogPost.find().sort({ createdAt: -1 }).limit(50).lean(),
    Media.find().sort({ createdAt: -1 }).limit(100).lean(),
  ]);

  return success(res, {
    site: siteSettings || {
      name: 'GlowTeva Organics',
      tagline: 'Pure by Nature. Luxury by Choice.',
      description: '',
      logo: '',
      favicon: '',
      contactEmail: '',
      contactPhone: '',
      address: '',
      socialLinks: {
        instagram: '',
        facebook: '',
        twitter: '',
        pinterest: '',
        youtube: '',
        tiktok: '',
      },
      seo: {
        metaTitle: '',
        metaDescription: '',
        ogImage: '',
      },
    },
    hero: heroSections || [],
    blog: blogPosts || [],
    media: media || [],
  });
});

export const updateSiteSettings = asyncHandler(async (req: AuthRequest, res) => {
  let settings = await SiteSettings.findOne();
  if (settings) {
    settings = await SiteSettings.findOneAndUpdate({}, req.body, { new: true, runValidators: true });
  } else {
    settings = await SiteSettings.create(req.body);
  }
  return success(res, settings, 'Site settings updated successfully');
});

export const updateHeroSettings = asyncHandler(async (req: AuthRequest, res) => {
  const heroSections = req.body;
  await HeroSection.deleteMany({});
  if (heroSections.length > 0) {
    await HeroSection.insertMany(heroSections);
  }
  const updated = await HeroSection.find().sort({ position: 1 }).lean();
  return success(res, updated, 'Hero sections updated successfully');
});

export const updateBlogSettings = asyncHandler(async (req: AuthRequest, res) => {
  return success(res, req.body, 'Blog settings updated successfully');
});

export const getPaymentSettings = asyncHandler(async (_req: AuthRequest, res) => {
  const settings = await PaymentSettings.findOne().lean();
  return success(res, settings || await PaymentSettings.create({}));
});

export const updatePaymentSettings = asyncHandler(async (req: AuthRequest, res) => {
  const settings = await PaymentSettings.findOneAndUpdate({}, req.body, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  return success(res, settings, 'Payment settings updated successfully');
});

export const getInvoiceSettings = asyncHandler(async (_req: AuthRequest, res) => {
  const settings = await InvoiceSettings.findOneAndUpdate(
    {},
    { $setOnInsert: { storeName: 'GlowTeva Organics' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();
  return success(res, settings, 'Invoice settings loaded');
});

export const updateInvoiceSettings = asyncHandler(async (req: AuthRequest, res) => {
  const schema = z.object({
    storeName: z.string().max(100).optional(),
    storeLogo: z.string().max(500).optional(),
    storeWebsite: z.string().max(500).optional(),
    businessAddress: z.string().max(500).optional(),
    contactEmail: z.string().email().max(200).optional(),
    contactPhone: z.string().max(50).optional(),
    currency: z.string().regex(/^[A-Z]{3}$/).optional(),
    invoicePrefix: z.string().max(20).regex(/^[A-Z0-9_-]+$/).transform((value) => value.toUpperCase()).optional(),
    taxEnabled: z.boolean().optional(),
    taxRate: z.number().min(0).max(100).optional(),
    footerMessage: z.string().max(1000).optional(),
    returnPolicy: z.string().max(2000).optional(),
    pdfAccentColor: z.string().max(20).optional(),
    pdfTextColor: z.string().max(20).optional(),
    trackingPageUrl: z.string().max(200).optional(),
  });
  const data = schema.parse(req.body);
  let settings = await InvoiceSettings.findOne();
  if (settings) {
    settings = await InvoiceSettings.findOneAndUpdate({}, data, { new: true, runValidators: true });
  } else {
    settings = await InvoiceSettings.create(data);
  }
  return success(res, settings, 'Invoice settings updated successfully');
});
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateInvoiceSettings = exports.getInvoiceSettings = exports.updatePaymentSettings = exports.getPaymentSettings = exports.updateBlogSettings = exports.updateHeroSettings = exports.updateSiteSettings = exports.getSettings = void 0;
const Settings_js_1 = require("../models/Settings.js");
const InvoiceSettings_js_1 = require("../models/InvoiceSettings.js");
const asyncHandler_js_1 = require("../utils/asyncHandler.js");
const apiResponse_js_1 = require("../utils/apiResponse.js");
const zod_1 = require("zod");
exports.getSettings = (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
    const [siteSettings, heroSections, blogPosts, media] = await Promise.all([
        Settings_js_1.SiteSettings.findOne().lean(),
        Settings_js_1.HeroSection.find().sort({ position: 1 }).lean(),
        Settings_js_1.BlogPost.find().sort({ createdAt: -1 }).limit(50).lean(),
        Settings_js_1.Media.find().sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    return (0, apiResponse_js_1.success)(res, {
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
exports.updateSiteSettings = (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
    let settings = await Settings_js_1.SiteSettings.findOne();
    if (settings) {
        settings = await Settings_js_1.SiteSettings.findOneAndUpdate({}, req.body, { new: true, runValidators: true });
    }
    else {
        settings = await Settings_js_1.SiteSettings.create(req.body);
    }
    return (0, apiResponse_js_1.success)(res, settings, 'Site settings updated successfully');
});
exports.updateHeroSettings = (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
    const heroSections = req.body;
    await Settings_js_1.HeroSection.deleteMany({});
    if (heroSections.length > 0) {
        await Settings_js_1.HeroSection.insertMany(heroSections);
    }
    const updated = await Settings_js_1.HeroSection.find().sort({ position: 1 }).lean();
    return (0, apiResponse_js_1.success)(res, updated, 'Hero sections updated successfully');
});
exports.updateBlogSettings = (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
    return (0, apiResponse_js_1.success)(res, req.body, 'Blog settings updated successfully');
});
exports.getPaymentSettings = (0, asyncHandler_js_1.asyncHandler)(async (_req, res) => {
    const settings = await Settings_js_1.PaymentSettings.findOne().lean();
    return (0, apiResponse_js_1.success)(res, settings || await Settings_js_1.PaymentSettings.create({}));
});
exports.updatePaymentSettings = (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
    const settings = await Settings_js_1.PaymentSettings.findOneAndUpdate({}, req.body, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
    return (0, apiResponse_js_1.success)(res, settings, 'Payment settings updated successfully');
});
exports.getInvoiceSettings = (0, asyncHandler_js_1.asyncHandler)(async (_req, res) => {
    const settings = await InvoiceSettings_js_1.InvoiceSettings.findOneAndUpdate({}, { $setOnInsert: { storeName: 'GlowTeva Organics' } }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();
    return (0, apiResponse_js_1.success)(res, settings, 'Invoice settings loaded');
});
exports.updateInvoiceSettings = (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
    const schema = zod_1.z.object({
        storeName: zod_1.z.string().max(100).optional(),
        storeLogo: zod_1.z.string().max(500).optional(),
        storeWebsite: zod_1.z.string().max(500).optional(),
        businessAddress: zod_1.z.string().max(500).optional(),
        contactEmail: zod_1.z.string().email().max(200).optional(),
        contactPhone: zod_1.z.string().max(50).optional(),
        currency: zod_1.z.string().regex(/^[A-Z]{3}$/).optional(),
        invoicePrefix: zod_1.z.string().max(20).regex(/^[A-Z0-9_-]+$/).transform((value) => value.toUpperCase()).optional(),
        taxEnabled: zod_1.z.boolean().optional(),
        taxRate: zod_1.z.number().min(0).max(100).optional(),
        footerMessage: zod_1.z.string().max(1000).optional(),
        returnPolicy: zod_1.z.string().max(2000).optional(),
        pdfAccentColor: zod_1.z.string().max(20).optional(),
        pdfTextColor: zod_1.z.string().max(20).optional(),
        trackingPageUrl: zod_1.z.string().max(200).optional(),
    });
    const data = schema.parse(req.body);
    let settings = await InvoiceSettings_js_1.InvoiceSettings.findOne();
    if (settings) {
        settings = await InvoiceSettings_js_1.InvoiceSettings.findOneAndUpdate({}, data, { new: true, runValidators: true });
    }
    else {
        settings = await InvoiceSettings_js_1.InvoiceSettings.create(data);
    }
    return (0, apiResponse_js_1.success)(res, settings, 'Invoice settings updated successfully');
});
//# sourceMappingURL=settingsController.js.map
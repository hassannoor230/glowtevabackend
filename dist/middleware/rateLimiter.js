"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.trackingLimiter = exports.trackOrderLimiter = exports.contactLimiter = exports.passwordRecoveryLimiter = exports.registrationLimiter = exports.loginLimiter = exports.generalLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
exports.generalLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 200,
    skip: (req) => req.method === 'OPTIONS' || req.path === '/api/auth/login',
    message: { success: false, message: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});
exports.loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 20,
    skip: (req) => req.method === 'OPTIONS',
    message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
});
exports.registrationLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 20,
    skip: (req) => req.method === 'OPTIONS',
    message: { success: false, message: 'Too many registration attempts. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});
exports.passwordRecoveryLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    skip: (req) => req.method === 'OPTIONS',
    message: { success: false, message: 'Too many password recovery attempts. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});
exports.contactLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: { success: false, message: 'Too many contact submissions.' },
});
exports.trackOrderLimiter = (0, express_rate_limit_1.default)({
    windowMs: 1 * 60 * 1000,
    max: 15,
    message: { success: false, message: 'Too many tracking requests. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});
exports.trackingLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 8,
    message: { success: false, message: 'Too many tracking attempts. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});
//# sourceMappingURL=rateLimiter.js.map
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

// Global limiter (basic protection for all routes)
export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // max 100 requests per IP
    message: {
        success: false,
        message: "Too many requests, please try again later"
    },
    standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
    legacyHeaders: false, // Disable `X-RateLimit-*` headers
    skip: (req) => req.path === '/api/v1/content/live', // Skip rate limiting for public live content
    keyGenerator: ipKeyGenerator, // IPv6-safe IP tracking
});

// Auth limiter (strict for login/register)
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // only 5 login/register attempts
    message: {
        success: false,
        message: "Too many login attempts, please try again after 15 minutes"
    },
    skipSuccessfulRequests: true, // Don't count successful auth requests
    skipFailedRequests: false, // Count all failed requests
    keyGenerator: ipKeyGenerator, // IPv6-safe IP tracking
});

// Upload limiter (per-user upload rate limiting)
export const uploadLimiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 20, // 20 uploads per 10 minutes
    message: {
        success: false,
        message: "Upload limit exceeded, try again later"
    },
    // Rate limit per authenticated user ID, fallback to IPv6-safe IP
    keyGenerator: (req) => {
        if (req.user?.id) {
            return `user_${req.user.id}`; // Prefix for clarity
        }
        return ipKeyGenerator(req); // IPv6-safe IP fallback
    },
});

// Approval limiter (prevent spam in approval operations)
export const approvalLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 30, // 30 approval/rejection operations per 5 minutes
    message: {
        success: false,
        message: "Too many approval operations, please try again later"
    },
    // Rate limit per authenticated user ID, fallback to IPv6-safe IP
    keyGenerator: (req) => {
        if (req.user?.id) {
            return `principal_${req.user.id}`; // Prefix for clarity
        }
        return ipKeyGenerator(req); // IPv6-safe IP fallback
    },
});


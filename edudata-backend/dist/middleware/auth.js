"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRole = exports.auth = void 0;
/**
 * This file wraps the existing JS middleware (auth.js / auth.middleware.js) and re-exports
 * typed functions for use in other TypeScript files.
 *
 * It tries to import common export shapes (named or default) to be resilient.
 */
const rawAuthModule = require('./auth.js') || require('./auth.middleware.js') || {};
/** typed wrapper for auth middleware */
const auth = (req, res, next) => {
    const fn = rawAuthModule.auth || rawAuthModule.default?.auth || rawAuthModule.authMiddleware || rawAuthModule;
    return fn(req, res, next);
};
exports.auth = auth;
/** typed wrapper for requireRole(role) -> middleware */
const requireRole = (role) => {
    const factory = rawAuthModule.requireRole || rawAuthModule.hasRole || rawAuthModule.require_role;
    if (typeof factory === 'function') {
        return (req, res, next) => factory(role)(req, res, next);
    }
    // fallback: simple checker (if raw factory not present)
    return (req, res, next) => {
        // @ts-ignore - try to use user attached by auth
        const user = req.user;
        if (!user)
            return res.status(401).json({ message: 'Not authenticated' });
        if (user.role === role || user.role === 'admin')
            return next();
        return res.status(403).json({ message: 'Forbidden' });
    };
};
exports.requireRole = requireRole;

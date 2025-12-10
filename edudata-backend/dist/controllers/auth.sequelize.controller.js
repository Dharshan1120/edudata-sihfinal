"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signup = signup;
exports.login = login;
exports.verifyOtp = verifyOtp;
exports.resendOtp = resendOtp;
exports.resendOtpEmail = resendOtpEmail;
exports.me = me;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const twilio_1 = __importDefault(require("twilio"));
const models_1 = require("../models");
const JWT_SECRET = process.env.JWT_SECRET || 'changeme';
// OTP config
const ENABLE_OTP = (process.env.ENABLE_OTP ?? 'true') !== 'false';
const OTP_LENGTH = Number(process.env.OTP_LENGTH || 6);
const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES || 5);
const OTP_RATE_LIMIT_COUNT = Number(process.env.OTP_RATE_LIMIT_COUNT || 3);
const OTP_RATE_LIMIT_WINDOW_MINUTES = Number(process.env.OTP_RATE_LIMIT_WINDOW_MINUTES || 10);
// Twilio config (optional)
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || '';
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || '';
const TWILIO_FROM_NUMBER = process.env.TWILIO_FROM_NUMBER || '';
let twilioClient = null;
if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
    try {
        twilioClient = (0, twilio_1.default)(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
    }
    catch (err) {
        console.warn('Twilio init failed:', err);
        twilioClient = null;
    }
}
async function sendOtpToContact(contact, code) {
    // 1) Try SMS via Twilio when contact looks like a phone number
    if (twilioClient && contact && contact.startsWith('+')) {
        try {
            await twilioClient.messages.create({
                body: `Your EduData OTP is: ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`,
                from: TWILIO_FROM_NUMBER,
                to: contact,
            });
            return { via: 'sms' };
        }
        catch (err) {
            console.warn('Twilio send failed:', err);
        }
    }
    // 2) Fallback: just log to console (for dev/demo)
    console.log(`[OTP] contact=${contact} code=${code}`);
    return { via: 'console' };
}
function signJwt(user) {
    return jsonwebtoken_1.default.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}
// ---------- signup ----------
async function signup(req, res) {
    try {
        const { email, password, display_name, role } = req.body || {};
        if (!email || !password)
            return res.status(400).json({ message: 'email and password required' });
        const existing = await models_1.User.findOne({ where: { email } });
        if (existing)
            return res.status(400).json({ message: 'User exists' });
        const hash = await bcryptjs_1.default.hash(password, 10);
        const user = await models_1.User.create({
            email,
            password_hash: hash,
            display_name,
            role: role || 'student',
        });
        if (!ENABLE_OTP) {
            const token = signJwt(user);
            return res.json({ user: { id: user.id, email: user.email, role: user.role, display_name: user.display_name }, token });
        }
        // With OTP enabled, require login to start a session instead of issuing token here
        return res.json({ ok: true, message: 'User created. Please login to receive OTP.' });
    }
    catch (err) {
        console.error('signup error:', err);
        return res.status(500).json({ error: String(err) });
    }
}
// ---------- login (password check -> maybe OTP session) ----------
async function login(req, res) {
    try {
        const { email, id, loginId, password } = req.body || {};
        if (!password)
            return res.status(400).json({ message: 'Missing password' });
        const where = {};
        if (email)
            where.email = email;
        else if (loginId || id)
            where.login_id = loginId || id;
        else
            return res.status(400).json({ message: 'Provide email or loginId' });
        const user = await models_1.User.findOne({ where });
        if (!user)
            return res.status(400).json({ message: 'Invalid credentials' });
        const ok = await bcryptjs_1.default.compare(password, user.password_hash);
        if (!ok)
            return res.status(400).json({ message: 'Invalid credentials' });
        if (!ENABLE_OTP) {
            const token = signJwt(user);
            return res.json({
                user: { id: user.id, email: user.email, role: user.role, display_name: user.display_name },
                token,
            });
        }
        const contact = user.phone || user.email; // assume columns exist / will be added
        const windowAgo = new Date(Date.now() - OTP_RATE_LIMIT_WINDOW_MINUTES * 60000);
        const recentCount = await models_1.OtpSession.count({
            where: {
                contact,
                created_at: { $gte: windowAgo },
            },
        });
        if (recentCount >= OTP_RATE_LIMIT_COUNT) {
            return res.status(429).json({
                message: `Too many OTP attempts. Try again after ${OTP_RATE_LIMIT_WINDOW_MINUTES} minutes.`,
            });
        }
        const code = String(Math.floor(Math.random() * 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
        const sessionToken = crypto_1.default.randomBytes(16).toString('hex');
        const hashedCode = await bcryptjs_1.default.hash(code, 10);
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60000);
        await models_1.OtpSession.create({
            token: sessionToken,
            user_id: user.id,
            contact,
            code_hash: hashedCode,
            expires_at: expiresAt,
            used: false,
        });
        await sendOtpToContact(contact, code);
        return res.json({
            otpRequired: true,
            sessionToken,
            message: 'OTP sent to registered contact.',
        });
    }
    catch (err) {
        console.error('login error:', err);
        return res.status(500).json({ error: String(err) });
    }
}
// ---------- verifyOtp ----------
async function verifyOtp(req, res) {
    try {
        const { sessionToken, code } = req.body || {};
        if (!sessionToken || !code)
            return res.status(400).json({ message: 'sessionToken and code required' });
        const session = await models_1.OtpSession.findOne({ where: { token: sessionToken } });
        if (!session)
            return res.status(400).json({ message: 'Invalid or expired OTP session' });
        if (session.used)
            return res.status(400).json({ message: 'OTP already used' });
        if (session.expires_at < new Date())
            return res.status(400).json({ message: 'OTP expired' });
        const ok = await bcryptjs_1.default.compare(String(code), session.code_hash);
        if (!ok)
            return res.status(400).json({ message: 'Invalid OTP code' });
        session.used = true;
        await session.save();
        const user = await models_1.User.findByPk(session.user_id);
        if (!user)
            return res.status(400).json({ message: 'User not found' });
        const token = signJwt(user);
        return res.json({
            user: { id: user.id, email: user.email, role: user.role, display_name: user.display_name },
            token,
        });
    }
    catch (err) {
        console.error('verifyOtp error:', err);
        return res.status(500).json({ error: String(err) });
    }
}
// ---------- resendOtp ----------
async function resendOtp(req, res) {
    try {
        const { sessionToken } = req.body || {};
        if (!sessionToken)
            return res.status(400).json({ message: 'sessionToken required' });
        const old = await models_1.OtpSession.findOne({ where: { token: sessionToken } });
        if (!old)
            return res.status(400).json({ message: 'Invalid sessionToken' });
        if (old.used)
            return res.status(400).json({ message: 'OTP already used' });
        const windowAgo = new Date(Date.now() - OTP_RATE_LIMIT_WINDOW_MINUTES * 60000);
        const recentCount = await models_1.OtpSession.count({
            where: {
                contact: old.contact,
                created_at: { $gte: windowAgo },
            },
        });
        if (recentCount >= OTP_RATE_LIMIT_COUNT) {
            return res.status(429).json({
                message: `Too many OTP attempts. Try again after ${OTP_RATE_LIMIT_WINDOW_MINUTES} minutes.`,
            });
        }
        const code = String(Math.floor(Math.random() * 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
        const newToken = crypto_1.default.randomBytes(16).toString('hex');
        const hashed = await bcryptjs_1.default.hash(code, 10);
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60000);
        await models_1.OtpSession.create({
            token: newToken,
            user_id: old.user_id,
            contact: old.contact,
            code_hash: hashed,
            expires_at: expiresAt,
            used: false,
        });
        await sendOtpToContact(old.contact, code);
        return res.json({ sessionToken: newToken, message: 'OTP resent' });
    }
    catch (err) {
        console.error('resendOtp error:', err);
        return res.status(500).json({ error: String(err) });
    }
}
// For now, resendOtpEmail can delegate to resendOtp or be specialized later.
async function resendOtpEmail(req, res) {
    return resendOtp(req, res);
}
// ---------- me ----------
async function me(req, res) {
    try {
        const id = req.user?.id;
        if (!id)
            return res.status(401).json({ message: 'Unauthorized' });
        const user = await models_1.User.findByPk(id, {
            attributes: ['id', 'email', 'display_name', 'role'],
        });
        if (!user)
            return res.status(404).json({ message: 'User not found' });
        return res.json(user);
    }
    catch (err) {
        console.error('me error:', err);
        return res.status(500).json({ error: String(err) });
    }
}

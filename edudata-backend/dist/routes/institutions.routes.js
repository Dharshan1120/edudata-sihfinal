"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// edudata-backend/src/routes/institutions.routes.ts (Sequelize version)
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const auth_1 = require("../middleware/auth");
const models_1 = require("../models");
const router = (0, express_1.Router)();
// List institutions (gov view)
router.get('/', auth_1.auth, (0, auth_1.requireRole)('government'), async (req, res) => {
    try {
        const where = {};
        const { aishe } = req.query;
        if (aishe)
            where.aishe_code = aishe;
        const rows = await models_1.Institution.findAll({ where, raw: true });
        return res.json({ institutions: rows });
    }
    catch (err) {
        console.error('GET /api/institutions error', err);
        return res.status(500).json({ message: 'Server error' });
    }
});
// Government creates a new institution and auto-generates institution login credentials
router.post('/', auth_1.auth, (0, auth_1.requireRole)('government'), async (req, res) => {
    try {
        const payload = req.body || {};
        const { name, aisheCode, location, type, nirfRank, establishedYear, performanceScore, complianceScore, graduationRate, placementRate, email, } = payload;
        if (!name || !aisheCode) {
            return res.status(400).json({ message: 'name and aisheCode are required' });
        }
        const existingInst = await models_1.Institution.findOne({ where: { aishe_code: aisheCode } });
        if (existingInst) {
            return res.status(400).json({ message: 'Institution already exists for this AISHE code' });
        }
        const existingUser = await models_1.User.findOne({ where: { login_id: aisheCode } });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists for this AISHE code' });
        }
        const generatedLoginId = aisheCode;
        const generatedPassword = `${aisheCode}123`;
        const password_hash = await bcryptjs_1.default.hash(generatedPassword, 10);
        const user = await models_1.User.create({
            login_id: generatedLoginId,
            email: email || `${generatedLoginId}@institution.local`,
            display_name: name,
            role: 'institution',
            password_hash,
        });
        const inst = await models_1.Institution.create({
            name,
            aishe_code: aisheCode,
            location,
            type,
            nirf_rank: nirfRank,
            established_year: establishedYear,
            students_count: 0,
            teachers_count: 0,
            performance_score: performanceScore ?? null,
            compliance_score: complianceScore ?? null,
            graduation_rate: graduationRate ?? null,
            placement_rate: placementRate ?? null,
        });
        return res.json({
            ok: true,
            institution: inst,
            user,
            credentials: {
                loginId: generatedLoginId,
                password: generatedPassword,
            },
        });
    }
    catch (err) {
        console.error('POST /api/institutions error', err);
        return res.status(500).json({ message: 'Server error' });
    }
});
exports.default = router;

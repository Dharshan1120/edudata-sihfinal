"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// edudata-backend/src/routes/analytics.routes.ts
const express_1 = require("express");
const sequelize_1 = require("sequelize");
const models_1 = require("../models");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// -----------------------
// GET /api/metrics/latest
// Lightweight aggregate metrics for real-time dashboards.
// This is intentionally left unauthenticated so the frontend's
// RealTimeAnalytics fallback (simple fetch) keeps working without
// custom headers. Do NOT put any PII here.
// -----------------------
router.get('/metrics/latest', async (_req, res) => {
    try {
        const [studentCount, teacherCount, institutionCount, schemeCount] = await Promise.all([
            models_1.User.count({ where: { role: 'student' } }),
            models_1.User.count({ where: { role: 'teacher' } }),
            models_1.Institution.count(),
            models_1.Scheme.count(),
        ]);
        // Average CGPA and placement rate from student_profiles
        const [cgpaRow, placedRow, totalRow] = await Promise.all([
            models_1.StudentProfile.findOne({
                attributes: [[(0, sequelize_1.fn)('AVG', (0, sequelize_1.col)('cgpa')), 'avg_cgpa']],
            }),
            models_1.StudentProfile.count({ where: { placement_status: { [sequelize_1.Op.eq]: 'Placed' } } }),
            models_1.StudentProfile.count(),
        ]);
        const avgCgpa = Number(cgpaRow?.get?.('avg_cgpa') ?? 0) || 0;
        const placementRate = totalRow > 0 ? (placedRow / totalRow) * 100 : 0;
        const metrics = [
            {
                id: 'total_students',
                name: 'Total Students',
                value: studentCount,
                unit: 'count',
                category: 'academic',
            },
            {
                id: 'total_teachers',
                name: 'Total Teachers',
                value: teacherCount,
                unit: 'count',
                category: 'academic',
            },
            {
                id: 'total_institutions',
                name: 'Total Institutions',
                value: institutionCount,
                unit: 'count',
                category: 'operational',
            },
            {
                id: 'active_schemes',
                name: 'Active Schemes',
                value: schemeCount,
                unit: 'count',
                category: 'financial',
            },
            {
                id: 'avg_cgpa',
                name: 'Average CGPA',
                value: Number(avgCgpa.toFixed(2)),
                unit: 'score',
                category: 'academic',
            },
            {
                id: 'placement_rate',
                name: 'Placement Rate',
                value: Number(placementRate.toFixed(2)),
                unit: 'percentage',
                category: 'academic',
            },
        ];
        return res.json({ metrics });
    }
    catch (err) {
        console.error('GET /api/metrics/latest error', err);
        return res.status(500).json({ message: 'Server error' });
    }
});
// ------------------------------
// GET /api/government/statistics
// Summary roll-ups used by government-level views.
// ------------------------------
router.get('/government/statistics', auth_1.auth, (0, auth_1.requireRole)('government'), async (_req, res) => {
    try {
        const [institutionCount, schemeCount, totalStudents, totalTeachers] = await Promise.all([
            models_1.Institution.count(),
            models_1.Scheme.count(),
            models_1.Institution.sum('students_count'),
            models_1.Institution.sum('teachers_count'),
        ]);
        const budgetRow = await models_1.Scheme.findOne({
            attributes: [[(0, sequelize_1.fn)('SUM', (0, sequelize_1.col)('budget')), 'total_budget']],
        });
        const totalBudget = Number(budgetRow?.get?.('total_budget') ?? 0) || 0;
        const placementAgg = await models_1.Placement.findOne({
            attributes: [
                [(0, sequelize_1.fn)('COUNT', (0, sequelize_1.col)('id')), 'total_placements'],
                [(0, sequelize_1.fn)('AVG', (0, sequelize_1.col)('package_lpa')), 'avg_package'],
            ],
        });
        const stats = {
            institutions: institutionCount,
            schemes: schemeCount,
            totalStudents: totalStudents ?? 0,
            totalTeachers: totalTeachers ?? 0,
            totalBudget,
            totalPlacements: Number(placementAgg?.get?.('total_placements') ?? 0) || 0,
            averagePackageLpa: Number(placementAgg?.get?.('avg_package') ?? 0) || 0,
        };
        return res.json(stats);
    }
    catch (err) {
        console.error('GET /api/government/statistics error', err);
        return res.status(500).json({ message: 'Server error' });
    }
});
// ------------------------------
// Placements analytics
// ------------------------------
router.get('/placements/statistics', auth_1.auth, (0, auth_1.requireRole)('admin'), async (_req, res) => {
    try {
        const [totalPlacements, latestRow] = await Promise.all([
            models_1.Placement.count(),
            models_1.Placement.findOne({ order: [['created_at', 'DESC']] }),
        ]);
        const pkgAgg = await models_1.Placement.findOne({
            attributes: [
                [(0, sequelize_1.fn)('AVG', (0, sequelize_1.col)('package_lpa')), 'avg_package'],
                [(0, sequelize_1.fn)('MAX', (0, sequelize_1.col)('package_lpa')), 'max_package'],
            ],
        });
        const stats = {
            totalPlacements,
            averagePackageLpa: Number(pkgAgg?.get?.('avg_package') ?? 0) || 0,
            maxPackageLpa: Number(pkgAgg?.get?.('max_package') ?? 0) || 0,
            lastPlacementAt: latestRow?.get?.('created_at') ?? null,
        };
        return res.json(stats);
    }
    catch (err) {
        console.error('GET /api/placements/statistics error', err);
        return res.status(500).json({ message: 'Server error' });
    }
});
router.get('/placements/recent', auth_1.auth, async (req, res) => {
    try {
        const limit = Number(req.query.limit ?? '10') || 10;
        const rows = await models_1.Placement.findAll({
            limit,
            order: [['created_at', 'DESC']],
            include: [
                { model: models_1.Institution, as: 'institution', attributes: ['name'] },
                { model: models_1.User, as: 'studentUser', attributes: ['email', 'display_name'] },
            ],
        });
        const placements = rows.map((row) => {
            const plain = row.get({ plain: true });
            return {
                id: plain.id,
                studentName: plain.studentUser?.display_name ?? plain.studentUser?.email ?? 'Student',
                institutionName: plain.institution?.name ?? '',
                department: plain.department_name ?? '',
                company: plain.company ?? '',
                package: plain.package_lpa ? Number(plain.package_lpa) : null,
                date: plain.date,
            };
        });
        return res.json({ placements });
    }
    catch (err) {
        console.error('GET /api/placements/recent error', err);
        return res.status(500).json({ message: 'Server error' });
    }
});
exports.default = router;

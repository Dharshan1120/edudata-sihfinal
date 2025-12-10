// edudata-backend/src/routes/analytics.routes.ts
import { Router } from 'express';
import { Op, fn, col, literal } from 'sequelize';
import {
  User,
  StudentProfile,
  Institution,
  Scheme,
  Placement,
  sequelize,
} from '../models';
import { auth, requireRole } from '../middleware/auth';

const router = Router();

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
      (User as any).count({ where: { role: 'student' } }),
      (User as any).count({ where: { role: 'teacher' } }),
      (Institution as any).count(),
      (Scheme as any).count(),
    ]);

    // Average CGPA and placement rate from student_profiles
    const [cgpaRow, placedRow, totalRow] = await Promise.all([
      (StudentProfile as any).findOne({
        attributes: [[fn('AVG', col('cgpa')), 'avg_cgpa']],
      }),
      (StudentProfile as any).count({ where: { placement_status: { [Op.eq]: 'Placed' } } }),
      (StudentProfile as any).count(),
    ]);

    const avgCgpa = Number((cgpaRow as any)?.get?.('avg_cgpa') ?? 0) || 0;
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
  } catch (err) {
    console.error('GET /api/metrics/latest error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// ------------------------------
// GET /api/government/statistics
// Summary roll-ups used by government-level views.
// ------------------------------
router.get('/government/statistics', auth, requireRole('government'), async (_req, res) => {
  try {
    const [institutionCount, schemeCount, totalStudents, totalTeachers] = await Promise.all([
      (Institution as any).count(),
      (Scheme as any).count(),
      (Institution as any).sum('students_count'),
      (Institution as any).sum('teachers_count'),
    ]);

    const budgetRow = await (Scheme as any).findOne({
      attributes: [[fn('SUM', col('budget')), 'total_budget']],
    });
    const totalBudget = Number((budgetRow as any)?.get?.('total_budget') ?? 0) || 0;

    const placementAgg = await (Placement as any).findOne({
      attributes: [
        [fn('COUNT', col('id')), 'total_placements'],
        [fn('AVG', col('package_lpa')), 'avg_package'],
      ],
    });

    const stats = {
      institutions: institutionCount,
      schemes: schemeCount,
      totalStudents: totalStudents ?? 0,
      totalTeachers: totalTeachers ?? 0,
      totalBudget,
      totalPlacements: Number((placementAgg as any)?.get?.('total_placements') ?? 0) || 0,
      averagePackageLpa: Number((placementAgg as any)?.get?.('avg_package') ?? 0) || 0,
    };

    return res.json(stats);
  } catch (err) {
    console.error('GET /api/government/statistics error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// ------------------------------
// Placements analytics
// ------------------------------
router.get('/placements/statistics', auth, requireRole('admin'), async (_req, res) => {
  try {
    const [totalPlacements, latestRow] = await Promise.all([
      (Placement as any).count(),
      (Placement as any).findOne({ order: [['created_at', 'DESC']] }),
    ]);

    const pkgAgg = await (Placement as any).findOne({
      attributes: [
        [fn('AVG', col('package_lpa')), 'avg_package'],
        [fn('MAX', col('package_lpa')), 'max_package'],
      ],
    });

    const stats = {
      totalPlacements,
      averagePackageLpa: Number((pkgAgg as any)?.get?.('avg_package') ?? 0) || 0,
      maxPackageLpa: Number((pkgAgg as any)?.get?.('max_package') ?? 0) || 0,
      lastPlacementAt: (latestRow as any)?.get?.('created_at') ?? null,
    };

    return res.json(stats);
  } catch (err) {
    console.error('GET /api/placements/statistics error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.get('/placements/recent', auth, async (req, res) => {
  try {
    const limit = Number((req.query.limit as string) ?? '10') || 10;
    const rows = await (Placement as any).findAll({
      limit,
      order: [['created_at', 'DESC']],
      include: [
        { model: Institution as any, as: 'institution', attributes: ['name'] },
        { model: User as any, as: 'studentUser', attributes: ['email', 'display_name'] },
      ],
    });

    const placements = rows.map((row: any) => {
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
  } catch (err) {
    console.error('GET /api/placements/recent error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;
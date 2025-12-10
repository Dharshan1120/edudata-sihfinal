// edudata-backend/src/routes/institutions.routes.ts (Sequelize version)
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { auth, requireRole } from '../middleware/auth';
import { Institution, User } from '../models';

const router = Router();

// List institutions (gov view)
router.get('/', auth, requireRole('government'), async (req, res) => {
  try {
    const where: any = {};
    const { aishe } = req.query as any;
    if (aishe) where.aishe_code = aishe;

    const rows = await (Institution as any).findAll({ where, raw: true });
    return res.json({ institutions: rows });
  } catch (err) {
    console.error('GET /api/institutions error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Government creates a new institution and auto-generates institution login credentials
router.post('/', auth, requireRole('government'), async (req, res) => {
  try {
    const payload = req.body || {};
    const {
      name,
      aisheCode,
      location,
      type,
      nirfRank,
      establishedYear,
      performanceScore,
      complianceScore,
      graduationRate,
      placementRate,
      email,
    } = payload as any;

    if (!name || !aisheCode) {
      return res.status(400).json({ message: 'name and aisheCode are required' });
    }

    const existingInst = await (Institution as any).findOne({ where: { aishe_code: aisheCode } });
    if (existingInst) {
      return res.status(400).json({ message: 'Institution already exists for this AISHE code' });
    }

    const existingUser = await (User as any).findOne({ where: { login_id: aisheCode } });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists for this AISHE code' });
    }

    const generatedLoginId = aisheCode;
    const generatedPassword = `${aisheCode}123`;
    const password_hash = await bcrypt.hash(generatedPassword, 10);

    const user = await (User as any).create({
      login_id: generatedLoginId,
      email: email || `${generatedLoginId}@institution.local`,
      display_name: name,
      role: 'institution',
      password_hash,
    });

    const inst = await (Institution as any).create({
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
  } catch (err) {
    console.error('POST /api/institutions error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;

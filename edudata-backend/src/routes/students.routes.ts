// edudata-backend/src/routes/students.routes.ts
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { auth, requireRole } from '../middleware/auth';
import { StudentProfile, User } from '../models';
import { Op } from 'sequelize';

const router = Router();

router.get('/', auth, requireRole('teacher'), async (req, res) => {
  try {
    const { q, year } = req.query as any;
    const where: any = {};
    if (year) where.year = year;
    if (q) where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }, { institution: { [Op.like]: `%${q}%` } }];

    const students = await StudentProfile.findAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['id', 'login_id', 'email', 'display_name', 'role'] }],
      order: [['updated_at', 'DESC']],
    });
    return res.json({ students });
  } catch (err) {
    console.error('GET /api/students error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Helper: generate a unique login_id like "rajesh", "rajesh1", ...
async function generateUniqueLoginId(base: string): Promise<string> {
  const cleanedBase = base.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
  let candidate = cleanedBase;
  let suffix = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const existing = await (User as any).findOne({ where: { login_id: candidate } });
    if (!existing) return candidate;
    candidate = `${cleanedBase}${suffix}`;
    suffix += 1;
  }
}

router.post('/', auth, requireRole('teacher'), async (req, res) => {
  try {
    const payload = req.body || {};
    let { user_id, name, email, loginId, pastSchool, academicHistory, ...rest } = payload as any;

    let generatedLoginId: string | undefined;
    let generatedPassword: string | undefined;

    // If no user_id is provided, create a new auth user with auto-generated credentials
    if (!user_id) {
      const base = loginId || name || 'student';
      generatedLoginId = await generateUniqueLoginId(base);

      // Simple demo password pattern similar to your example: "rajesh123"
      generatedPassword = `${generatedLoginId}123`;
      const password_hash = await bcrypt.hash(generatedPassword, 10);

      const user = await (User as any).create({
        login_id: generatedLoginId,
        email: email || `${generatedLoginId}@student.local`,
        display_name: name || generatedLoginId,
        role: 'student',
        password_hash,
      });

      user_id = user.id;
    }

    // Build StudentProfile payload
    const profilePayload: any = {
      ...rest,
      user_id,
      name,
    };

    // Attach additional info (pastSchool, academicHistory) into JSON other_fields, preserving existing fields
    let mergedOther: any | undefined;
    const existing = await (StudentProfile as any).findOne({ where: { user_id } });
    if (existing?.other_fields) {
      const rawOther = existing.other_fields as any;
      mergedOther = typeof rawOther === 'string' ? JSON.parse(rawOther) : rawOther;
    } else {
      mergedOther = {};
    }

    if (pastSchool) {
      mergedOther.pastSchool = pastSchool;
    }
    if (academicHistory) {
      mergedOther.academicHistory = academicHistory;
    }

    if (mergedOther && Object.keys(mergedOther).length > 0) {
      profilePayload.other_fields = mergedOther;
    }

    let profile = existing as any;
    if (profile) {
      await profile.update(profilePayload);
      profile = await (StudentProfile as any).findOne({ where: { user_id } });
    } else {
      profile = await (StudentProfile as any).create(profilePayload);
    }

    return res.json({
      ok: true,
      profile,
      // Only return credentials when we just created a new user
      credentials: generatedLoginId
        ? {
            loginId: generatedLoginId,
            password: generatedPassword,
          }
        : undefined,
    });
  } catch (err) {
    console.error('POST /api/students error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.get('/me', auth, async (req: any, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Not authenticated' });

    const raw = await (StudentProfile as any).findOne({
      where: { user_id: userId },
      include: [{ model: User as any, as: 'user', attributes: ['id', 'email', 'display_name', 'role'] }],
    });
    if (!raw) return res.status(404).json({ message: 'No profile found' });

    const row = raw.get({ plain: true });
    const rawOther = (row.other_fields || {}) as any;
    const other = typeof rawOther === 'string' ? JSON.parse(rawOther) : rawOther;

    const dto = {
      id: row.user_id ?? row.id,
      name: row.name || row.user?.display_name || 'Student',
      email: row.user?.email || '',
      aadhaarLast4: row.aadhaar_last4 || '',
      year: row.year,
      institution: row.institution || row.institutionRecord?.name,
      institutionId: row.institution_id || row.institutionRecord?.id,
      cgpa: row.cgpa,
      attendance: row.attendance,
      projects: row.projects ?? 0,
      placementStatus: row.placement_status || 'Not Placed',
      placementCompany: row.company || null,
      placementPackage: row.package_lpa ? Number(row.package_lpa) : null,
      scholarships: other.scholarships || [],
      internships: other.internships || [],
      eligibleSchemes: other.eligibleSchemes || [],
      academicHistory: other.academicHistory || [],
    };

    return res.json({ profile: dto });
  } catch (err) {
    console.error('GET /api/students/me error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:user_id', auth, requireRole('teacher'), async (req, res) => {
  try {
    const profile = await StudentProfile.findOne({
      where: { user_id: req.params.user_id },
      include: [{ model: User, as: 'user', attributes: ['id', 'login_id', 'email', 'display_name'] }],
    });
    if (!profile) return res.status(404).json({ message: 'No profile found' });
    return res.json({ profile });
  } catch (err) {
    console.error('GET /api/students/:user_id error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:user_id', auth, requireRole('teacher'), async (req, res) => {
  try {
    const updated = await StudentProfile.update(req.body, { where: { user_id: req.params.user_id } });
    if (!updated || (Array.isArray(updated) && updated[0] === 0)) return res.status(404).json({ message: 'Profile not found' });
    const profile = await StudentProfile.findOne({ where: { user_id: req.params.user_id } });
    return res.json({ ok: true, profile });
  } catch (err) {
    console.error('PUT /api/students/:user_id error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:user_id', auth, requireRole('teacher'), async (req, res) => {
  try {
    const deleted = await StudentProfile.destroy({ where: { user_id: req.params.user_id } });
    if (!deleted) return res.status(404).json({ message: 'Profile not found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/students/:user_id error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;

// edudata-backend/src/routes/teachers.routes.ts (Sequelize version)
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { auth, requireRole } from '../middleware/auth';
import { User, Teacher } from '../models';

const router = Router();

// List teachers (for now mainly for debugging/admin)
router.get('/', auth, requireRole('institution'), async (req, res) => {
  try {
    const teachers = await (Teacher as any).findAll({ raw: true });
    return res.json({ teachers });
  } catch (err) {
    console.error('GET /api/teachers error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Institution creates or updates a teacher and auto-generates login credentials (User)
router.post('/', auth, requireRole('institution'), async (req, res) => {
  try {
    const payload = req.body || {};
    let {
      user_id,
      name,
      email,
      aparId,
      designation,
      experience,
      research,
      publications,
      trainingPrograms,
      departmentId,
      institutionId,
    } = payload as any;

    if (!name || !email || !aparId || !designation) {
      return res.status(400).json({ message: 'name, email, aparId, designation are required' });
    }

    let generatedLoginId: string | undefined;
    let generatedPassword: string | undefined;

    // If no user_id, create a User row with role=teacher and login_id = aparId
    if (!user_id) {
      const existingUser = await (User as any).findOne({ where: { login_id: aparId } });
      if (existingUser) {
        return res.status(400).json({ message: 'A teacher account already exists for this APAR ID' });
      }

      generatedLoginId = aparId;
      generatedPassword = `${aparId}123`;
      const password_hash = await bcrypt.hash(generatedPassword, 10);

      const user = await (User as any).create({
        login_id: generatedLoginId,
        email,
        display_name: name,
        role: 'teacher',
        password_hash,
      });

      user_id = user.id;
    }

    // Map frontend fields -> Teacher table columns
    const teacherPayload: any = {
      user_id,
      institution_id: institutionId ?? null,
      department_id: departmentId ?? null,
      apar_id: aparId,
      designation,
      experience_years: experience ?? 0,
      research_projects: research ?? 0,
      publications: publications ?? 0,
      training_programs: trainingPrograms ?? 0,
    };

    // Upsert teacher by user_id or apar_id
    let teacher = await (Teacher as any).findOne({ where: { user_id } });
    if (teacher) {
      await teacher.update(teacherPayload);
      teacher = await (Teacher as any).findOne({ where: { user_id } });
    } else {
      teacher = await (Teacher as any).create(teacherPayload);
    }

    return res.json({
      ok: true,
      teacher,
      credentials: generatedLoginId
        ? {
            loginId: generatedLoginId,
            password: generatedPassword,
          }
        : undefined,
    });
  } catch (err) {
    console.error('POST /api/teachers error', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;

import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth, signSessionToken } from '../middleware/auth.js';

const router = express.Router();

const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(191),
  password: z.string().min(6).max(128),
  program: z.string().trim().max(64).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function setAuthCookie(res, token) {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    // Security invariant: public registration ALWAYS assigns role 'student'
    const result = await query(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, 'student')",
      [email, passwordHash, data.full_name]
    );
    const userId = result.insertId;

    await query(
      `INSERT INTO student_profiles (
        user_id, program, grading_scale, preferred_subjects_json,
        self_reported_skills_json, interests_json, abilities_json, career_goals_json,
        draft_step, is_profile_complete
      ) VALUES (?, ?, 'NOT_ASSESSED', '[]', '{}', '[]', '[]', '[]', 1, 0)`,
      [userId, data.program || null]
    );

    const user = { id: userId, email, full_name: data.full_name, role: 'student' };
    const token = signSessionToken(user);
    setAuthCookie(res, token);
    res.status(201).json({ user, token });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase();
    const rows = await query(
      'SELECT id, email, password_hash, full_name, role FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    if (!rows.length) {
      throw new HttpError(401, 'Invalid email or password.');
    }
    const userRow = rows[0];
    const ok = await bcrypt.compare(data.password, userRow.password_hash);
    if (!ok) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const user = {
      id: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      role: userRow.role,
    };
    const token = signSessionToken(user);
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

router.post('/logout', (req, res) => {
  res.clearCookie(env.cookieName, { path: '/' });
  res.json({ ok: true });
});

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [profile] = await query(
      'SELECT program, is_profile_complete, target_career_slug, draft_step FROM student_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );
    res.json({
      user: req.user,
      profile_summary: profile || null,
    });
  })
);

export default router;

import express from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { safeJsonParse } from '../services/scoring.service.js';

const router = express.Router();

const ALLOWED_PROJECTS = new Set([
  'college-enrollment-dashboard',
  'responsive-campus-page',
  'registration-test-plan',
]);

const checklistSchema = z.object({
  checked_items: z.array(z.string().trim().min(1).max(120)).max(20),
});

const samplePracticeSchema = z.object({
  practice_slug: z.string().trim().min(2).max(100).default('sql-joins-sample'),
});

router.get(
  '/state',
  requireAuth,
  asyncHandler(async (req, res) => {
    const checklistRows = await query(
      'SELECT project_slug, checked_items_json, updated_at FROM project_checklist_progress WHERE user_id = ?',
      [req.user.id]
    );
    const checklists = {};
    for (const r of checklistRows) {
      checklists[r.project_slug] = safeJsonParse(r.checked_items_json, []);
    }

    const sampleRows = await query(
      'SELECT practice_slug, completed_at FROM sample_practice_completions WHERE user_id = ?',
      [req.user.id]
    );
    const completed_samples = {};
    for (const r of sampleRows) {
      completed_samples[r.practice_slug] = r.completed_at;
    }

    const [prof] = await query(
      'SELECT guide_hidden FROM student_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );

    res.json({
      checklists,
      completed_samples,
      guide_hidden: Boolean(prof?.guide_hidden),
    });
  })
);

router.put(
  '/guide-preference',
  requireAuth,
  asyncHandler(async (req, res) => {
    const hidden = Boolean(req.body?.hidden);
    await query('UPDATE student_profiles SET guide_hidden = ? WHERE user_id = ?', [
      hidden ? 1 : 0,
      req.user.id,
    ]);
    res.json({ ok: true, guide_hidden: hidden });
  })
);

router.put(
  '/projects/:slug/checklist',
  requireAuth,
  asyncHandler(async (req, res) => {
    const slug = req.params.slug;
    if (!ALLOWED_PROJECTS.has(slug)) {
      throw new HttpError(404, `Unknown project studio brief '${slug}'.`);
    }
    const { checked_items } = checklistSchema.parse(req.body);
    const deduped = Array.from(new Set(checked_items));

    await query(
      `INSERT INTO project_checklist_progress (user_id, project_slug, checked_items_json)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE checked_items_json = VALUES(checked_items_json)`,
      [req.user.id, slug, JSON.stringify(deduped)]
    );

    res.json({
      ok: true,
      project_slug: slug,
      checked_items: deduped,
    });
  })
);

router.post(
  '/sample-complete',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { practice_slug } = samplePracticeSchema.parse(req.body || {});
    const ins = await query(
      `INSERT IGNORE INTO sample_practice_completions (user_id, practice_slug)
       VALUES (?, ?)`,
      [req.user.id, practice_slug]
    );
    const alreadyCompleted = ins.affectedRows === 0;
    const [row] = await query(
      'SELECT practice_slug, completed_at FROM sample_practice_completions WHERE user_id = ? AND practice_slug = ? LIMIT 1',
      [req.user.id, practice_slug]
    );

    res.json({
      completed: true,
      already_completed: alreadyCompleted,
      practice_slug,
      completed_at: row?.completed_at || new Date().toISOString(),
    });
  })
);

export default router;

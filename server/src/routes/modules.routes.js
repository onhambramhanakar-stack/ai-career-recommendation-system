import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXERCISES_DIR = path.resolve(__dirname, '../../../data/exercises');

const router = express.Router();

const projectToggleSchema = z.object({
  project_slug: z.enum([
    'college-enrollment-dashboard',
    'responsive-campus-page',
    'registration-test-plan',
  ]),
  item_id: z.string().trim().min(1).max(60),
  checked: z.boolean(),
});

const guidePrefSchema = z.object({
  guide_hidden: z.boolean(),
});

router.get(
  '/state',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [profile] = await query(
      'SELECT guide_hidden FROM student_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );
    const rows = await query(
      'SELECT module_key, completed_at FROM module_completions WHERE user_id = ?',
      [req.user.id]
    );

    let skillLabCompleted = false;
    let skillLabCompletedAt = null;
    const projectChecklist = {};

    for (const r of rows) {
      if (r.module_key === 'skill-lab:sql-joins-sample') {
        skillLabCompleted = true;
        skillLabCompletedAt = r.completed_at;
      } else if (r.module_key.startsWith('project:')) {
        projectChecklist[r.module_key] = true;
      }
    }

    res.json({
      guide_hidden: Boolean(profile?.guide_hidden),
      skill_lab_completed: skillLabCompleted,
      skill_lab_completed_at: skillLabCompletedAt,
      project_checklist: projectChecklist,
    });
  })
);

router.get(
  '/skill-lab/dataset',
  requireAuth,
  asyncHandler(async (req, res) => {
    const deptCsv = await fs.readFile(path.join(EXERCISES_DIR, 'departments.csv'), 'utf8');
    const stuCsv = await fs.readFile(path.join(EXERCISES_DIR, 'students.csv'), 'utf8');
    const departments = parse(deptCsv, { columns: true, skip_empty_lines: true });
    const students = parse(stuCsv, { columns: true, skip_empty_lines: true });

    const counts = new Map();
    for (const s of students) {
      counts.set(s.department_id, (counts.get(s.department_id) || 0) + 1);
    }

    const joined = departments.map((d) => ({
      department_id: d.department_id,
      department_name: d.department_name,
      degree_level: d.degree_level,
      enrolled_students: counts.get(d.department_id) || 0,
    }));

    res.json({
      departments,
      students,
      joined_result: joined,
      hint: 'Start FROM departments and LEFT JOIN students on department_id, then use COUNT(s.student_id) instead of COUNT(*) so BA Economics reports 0.',
      worked_sql:
        'SELECT d.department_id, d.department_name, COUNT(s.student_id) AS enrolled_students\nFROM departments d\nLEFT JOIN students s ON d.department_id = s.department_id\nGROUP BY d.department_id, d.department_name\nORDER BY d.department_id;',
    });
  })
);

router.post(
  '/skill-lab/complete',
  requireAuth,
  asyncHandler(async (req, res) => {
    const ins = await query(
      `INSERT IGNORE INTO module_completions (user_id, module_key, metadata_json)
       VALUES (?, 'skill-lab:sql-joins-sample', ?)`,
      [req.user.id, JSON.stringify({ exercise: 'sql-joins' })]
    );
    const alreadyCompleted = ins.affectedRows === 0;
    const [countRow] = await query(
      "SELECT COUNT(*) AS cnt FROM module_completions WHERE user_id = ? AND module_key = 'skill-lab:sql-joins-sample'",
      [req.user.id]
    );
    res.json({
      completed: true,
      already_completed: alreadyCompleted,
      completion_count: Number(countRow?.cnt || 1),
    });
  })
);

router.post(
  '/project-checklist',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { project_slug, item_id, checked } = projectToggleSchema.parse(req.body);
    const key = `project:${project_slug}:${item_id}`;
    if (checked) {
      await query(
        'INSERT IGNORE INTO module_completions (user_id, module_key) VALUES (?, ?)',
        [req.user.id, key]
      );
    } else {
      await query('DELETE FROM module_completions WHERE user_id = ? AND module_key = ?', [
        req.user.id,
        key,
      ]);
    }
    res.json({ ok: true, key, checked });
  })
);

router.put(
  '/guide-preference',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { guide_hidden } = guidePrefSchema.parse(req.body);
    await query('UPDATE student_profiles SET guide_hidden = ? WHERE user_id = ?', [
      guide_hidden ? 1 : 0,
      req.user.id,
    ]);
    res.json({ ok: true, guide_hidden });
  })
);

export default router;

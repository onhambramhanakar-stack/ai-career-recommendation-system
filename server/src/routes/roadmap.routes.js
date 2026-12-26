import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import {
  ensureRoadmapForCareer,
  getActiveRoadmap,
} from '../services/roadmap.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXERCISES_DIR = path.resolve(__dirname, '../../../data/exercises');

const router = express.Router();

const buildSchema = z.object({
  career_slug: z.string().trim().min(1).max(100),
});

const completeSchema = z.object({
  idempotency_key: z.string().trim().max(128).optional(),
  notes: z.string().trim().max(500).optional(),
});

const sqlVerifySchema = z.object({
  sql: z.string().trim().min(10).max(2000),
});

function loadExerciseCsv(filename) {
  if (!['students.csv', 'departments.csv', 'sql-joins-quick-guide.md'].includes(filename)) {
    throw new HttpError(404, 'Exercise file not found.');
  }
  return path.join(EXERCISES_DIR, filename);
}

router.get(
  '/active',
  requireAuth,
  asyncHandler(async (req, res) => {
    const active = await getActiveRoadmap(req.user.id);
    const allRoadmaps = await query(
      `SELECT r.id, r.career_slug, r.status, c.title AS career_title
       FROM roadmaps r
       JOIN careers c ON c.slug = r.career_slug
       WHERE r.user_id = ?
       ORDER BY r.id DESC`,
      [req.user.id]
    );
    res.json({ roadmap: active, roadmaps: allRoadmaps });
  })
);

router.post(
  '/build',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { career_slug } = buildSchema.parse(req.body);
    const roadmap = await ensureRoadmapForCareer(req.user.id, career_slug, {
      setAsTarget: true,
    });
    res.json({ roadmap });
  })
);

router.post(
  '/milestones/:milestoneId/complete',
  requireAuth,
  asyncHandler(async (req, res) => {
    const milestoneId = Number(req.params.milestoneId);
    const body = completeSchema.parse(req.body || {});

    const [milestone] = await query(
      `SELECT rm.*, r.user_id, r.id AS roadmap_id
       FROM roadmap_milestones rm
       JOIN roadmaps r ON r.id = rm.roadmap_id
       WHERE rm.id = ? LIMIT 1`,
      [milestoneId]
    );
    if (!milestone) {
      throw new HttpError(404, 'Roadmap task not found.');
    }
    if (milestone.user_id !== req.user.id) {
      throw new HttpError(403, 'You cannot complete another student’s roadmap task.');
    }

    // Idempotent insert guarded by UNIQUE KEY uq_milestone_user (milestone_id, user_id)
    const insertRes = await query(
      `INSERT IGNORE INTO milestone_completions (milestone_id, user_id, idempotency_key, notes)
       VALUES (?, ?, ?, ?)`,
      [milestoneId, req.user.id, body.idempotency_key || null, body.notes || null]
    );

    const alreadyCompleted = insertRes.affectedRows === 0;
    const roadmap = await getActiveRoadmap(req.user.id);

    res.json({
      completed: true,
      already_completed: alreadyCompleted,
      milestone_id: milestoneId,
      roadmap,
    });
  })
);

router.get(
  '/exercises/sql-joins/files/:filename',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filePath = loadExerciseCsv(req.params.filename);
    const content = await fs.readFile(filePath, 'utf8');
    if (req.query.preview === '1' && req.params.filename.endsWith('.csv')) {
      const records = parse(content, { columns: true, skip_empty_lines: true });
      return res.json({ filename: req.params.filename, rows: records });
    }
    const contentType = req.params.filename.endsWith('.md')
      ? 'text/markdown; charset=utf-8'
      : 'text/csv; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
    res.send(content);
  })
);

router.post(
  '/exercises/sql-joins/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { sql } = sqlVerifySchema.parse(req.body);
    const normalized = sql.replace(/\s+/g, ' ').trim().replace(/;\s*$/, '');
    const lower = normalized.toLowerCase();

    if (!lower.startsWith('select ') || /;|drop |delete |update |insert |alter /i.test(lower)) {
      throw new HttpError(400, 'Please enter a single read-only SELECT query.');
    }

    const deptCsv = await fs.readFile(path.join(EXERCISES_DIR, 'departments.csv'), 'utf8');
    const stuCsv = await fs.readFile(path.join(EXERCISES_DIR, 'students.csv'), 'utf8');
    const departments = parse(deptCsv, { columns: true, skip_empty_lines: true });
    const students = parse(stuCsv, { columns: true, skip_empty_lines: true });

    const usesLeftJoin = /\bleft\s+(outer\s+)?join\b/.test(lower);
    const usesInnerJoin = /\binner\s+join\b/.test(lower) || (!usesLeftJoin && /\bjoin\b/.test(lower));
    const fromDepartments = /\bfrom\s+departments\b/.test(lower);
    const usesGroupBy = /\bgroup\s+by\b/.test(lower);
    const usesCountStar = /\bcount\s*\(\s*\*\s*\)/.test(lower);
    const usesCountStudent = /\bcount\s*\(\s*(?:s\.)?student_id\s*\)/.test(lower);

    if (!lower.includes('departments') || !lower.includes('students')) {
      return res.json({
        passed: false,
        feedback: 'Your query should combine both the departments and students datasets.',
        rows: [],
      });
    }

    if (!usesGroupBy || (!usesCountStar && !usesCountStudent)) {
      return res.json({
        passed: false,
        feedback: 'Group rows by department and count enrollments using COUNT(s.student_id).',
        rows: [],
      });
    }

    const countByDept = new Map();
    for (const s of students) {
      countByDept.set(s.department_id, (countByDept.get(s.department_id) || 0) + 1);
    }

    if (usesInnerJoin && !usesLeftJoin) {
      const innerRows = departments
        .filter((d) => (countByDept.get(d.department_id) || 0) > 0)
        .map((d) => ({
          department_id: d.department_id,
          department_name: d.department_name,
          enrolled_students: countByDept.get(d.department_id) || 0,
        }));
      return res.json({
        passed: false,
        feedback:
          'INNER JOIN dropped BA Economics because it has 0 enrolled students. Use LEFT JOIN starting from departments.',
        rows: innerRows,
      });
    }

    if (usesLeftJoin && !fromDepartments) {
      const swappedRows = departments
        .filter((d) => (countByDept.get(d.department_id) || 0) > 0)
        .map((d) => ({
          department_id: d.department_id,
          department_name: d.department_name,
          enrolled_students: countByDept.get(d.department_id) || 0,
        }));
      return res.json({
        passed: false,
        feedback:
          'Starting from students with LEFT JOIN drops departments with zero enrollments. Start FROM departments LEFT JOIN students.',
        rows: swappedRows,
      });
    }

    if (usesCountStar && !usesCountStudent) {
      const wrongCountRows = departments.map((d) => ({
        department_id: d.department_id,
        department_name: d.department_name,
        enrolled_students: Math.max(1, countByDept.get(d.department_id) || 0),
      }));
      return res.json({
        passed: false,
        feedback:
          'COUNT(*) counts unmatched NULL rows as 1 instead of 0 for BA Economics. Use COUNT(s.student_id) so zero-enrollment departments report 0.',
        rows: wrongCountRows,
      });
    }

    const resultRows = departments.map((d) => ({
      department_id: d.department_id,
      department_name: d.department_name,
      enrolled_students: countByDept.get(d.department_id) || 0,
    }));

    res.json({
      passed: true,
      feedback:
        'Verified: 5 rows returned (one row per department), including BA Economics with 0 enrollments.',
      rows: resultRows,
    });
  })
);

export default router;

import express from 'express';
import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { query, pool } from '../config/db.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { getMlModelInfo } from '../services/mlClient.service.js';
import { loadCatalogAndConfig, safeJsonParse } from '../services/scoring.service.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

const updateCareerSchema = z.object({
  short_tagline: z.string().trim().min(5).max(255),
  description: z.string().trim().min(10).max(2000),
  skill_targets: z
    .array(
      z.object({
        skill_slug: z.string().trim().min(1),
        target_level: z.number().int().min(1).max(4),
        importance_weight: z.number().positive().max(10),
      })
    )
    .optional(),
});

const createQuestionSchema = z.object({
  assessment_slug: z.string().trim().min(1),
  domain_or_tag: z.string().trim().min(1).max(100),
  prompt: z.string().trim().min(5).max(1000),
  options: z.array(
    z.object({
      key: z.string().trim().min(1).max(64),
      label: z.string().trim().min(1).max(255),
      value: z.number().min(0).max(5).optional(),
    })
  ).min(2),
  correct_option_key: z.string().trim().max(64).nullable().optional(),
  weight: z.number().positive().max(10).default(1),
  target_skill_slug: z.string().trim().max(100).nullable().optional(),
  explanation: z.string().trim().max(500).nullable().optional(),
});

const resourceSchema = z.object({
  slug: z.string().trim().min(2).max(100),
  title: z.string().trim().min(3).max(180),
  resource_type: z.enum(['course', 'certification', 'project', 'practice']),
  skill_slug: z.string().trim().min(1).max(100),
  prerequisites: z.string().trim().min(1).max(500),
  effort_minutes: z.number().int().min(5).max(6000),
  completion_condition: z.string().trim().min(3).max(500),
  provider: z.string().trim().min(2).max(120),
  url_or_path: z.string().trim().min(1).max(255),
  is_offline_local: z.boolean().default(false),
  summary: z.string().trim().min(5).max(1000),
});

const scoringConfigSchema = z.object({
  active_method: z.enum(['catalog_baseline', 'learned_demo']),
  min_factors: z.number().int().min(1).max(4).default(3),
  min_coverage: z.number().min(0.1).max(1).default(0.7),
  weights: z.object({
    skills: z.number().min(0).max(1),
    aptitude: z.number().min(0).max(1),
    interests: z.number().min(0).max(1),
    subjects_goals: z.number().min(0).max(1),
  }),
});

const reviewLabelSchema = z.object({
  reviewed_label: z.union([z.literal(0), z.literal(1), z.null()]),
  reviewer_source: z.string().trim().min(2).max(100).default('counselor_admin'),
});

const csvImportSchema = z.object({
  csv_text: z.string().trim().min(20),
});

const DISALLOWED_PII = new Set(['name', 'full_name', 'email', 'caste', 'religion', 'gender', 'sex', 'phone']);
const REQUIRED_CSV_HEADERS = [
  'anonymous_student_id',
  'career_slug',
  'feature_snapshot_date',
  'skills_score',
  'aptitude_score',
  'interests_score',
  'subjects_goals_score',
  'evidence_coverage',
  'reviewed_label',
  'reviewer_source',
  'review_date',
];

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const { careers, scoring_config } = await loadCatalogAndConfig();
    const skills = await query('SELECT * FROM skills ORDER BY name ASC');
    const assessments = await query('SELECT * FROM assessments WHERE is_active = 1 ORDER BY id ASC');
    const questions = await query(
      `SELECT q.id, q.assessment_id, a.slug AS assessment_slug, q.sort_order, q.domain_or_tag,
              q.prompt, q.options_json, q.correct_option_key, q.weight, q.target_skill_slug
       FROM questions q
       JOIN assessments a ON a.id = q.assessment_id
       WHERE a.is_active = 1
       ORDER BY q.assessment_id ASC, q.sort_order ASC`
    );
    const resources = await query('SELECT * FROM learning_resources ORDER BY id ASC');
    const [reviewStats] = await query(
      `SELECT COUNT(*) AS total_rows,
              SUM(CASE WHEN reviewed_label IS NOT NULL THEN 1 ELSE 0 END) AS labeled_rows,
              SUM(CASE WHEN reviewed_label IS NULL THEN 1 ELSE 0 END) AS unlabeled_rows,
              COUNT(DISTINCT anonymous_student_id) AS distinct_students
       FROM counselor_reviews`
    );
    const [studentStats] = await query(
      `SELECT COUNT(*) AS total_students,
              (SELECT COUNT(*) FROM assessment_attempts WHERE status = 'submitted') AS submitted_attempts,
              (SELECT COUNT(*) FROM recommendation_runs) AS recommendation_runs
       FROM users WHERE role = 'student'`
    );
    const mlInfo = await getMlModelInfo();

    res.json({
      careers,
      skills,
      scoring_config,
      assessments,
      questions: questions.map((q) => ({
        ...q,
        options: safeJsonParse(q.options_json, []),
        weight: Number(q.weight),
      })),
      resources,
      review_stats: {
        total_rows: Number(reviewStats?.total_rows || 0),
        labeled_rows: Number(reviewStats?.labeled_rows || 0),
        unlabeled_rows: Number(reviewStats?.unlabeled_rows || 0),
        distinct_students: Number(reviewStats?.distinct_students || 0),
      },
      student_stats: {
        total_students: Number(studentStats?.total_students || 0),
        submitted_attempts: Number(studentStats?.submitted_attempts || 0),
        recommendation_runs: Number(studentStats?.recommendation_runs || 0),
      },
      ml_info: mlInfo,
    });
  })
);

router.put(
  '/careers/:slug',
  asyncHandler(async (req, res) => {
    const body = updateCareerSchema.parse(req.body);
    const [career] = await query('SELECT * FROM careers WHERE slug = ? LIMIT 1', [req.params.slug]);
    if (!career) throw new HttpError(404, 'Career not found.');

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        'UPDATE careers SET short_tagline = ?, description = ?, catalog_version = catalog_version + 1 WHERE id = ?',
        [body.short_tagline, body.description, career.id]
      );

      if (body.skill_targets?.length) {
        const [skills] = await conn.execute('SELECT id, slug FROM skills');
        const idBySlug = new Map(skills.map((s) => [s.slug, s.id]));
        for (const st of body.skill_targets) {
          const skillId = idBySlug.get(st.skill_slug);
          if (!skillId) continue;
          await conn.execute(
            `INSERT INTO career_skill_targets (career_id, skill_id, target_level, importance_weight)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               target_level = VALUES(target_level),
               importance_weight = VALUES(importance_weight)`,
            [career.id, skillId, st.target_level, st.importance_weight]
          );
        }
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ ok: true });
  })
);

router.post(
  '/questions',
  asyncHandler(async (req, res) => {
    const body = createQuestionSchema.parse(req.body);
    const [assessment] = await query('SELECT * FROM assessments WHERE slug = ? LIMIT 1', [
      body.assessment_slug,
    ]);
    if (!assessment) throw new HttpError(404, 'Assessment not found.');

    if (assessment.assessment_type !== 'interest' && !body.correct_option_key) {
      throw new HttpError(400, 'Aptitude and skill questions require a correct_option_key.');
    }

    const [maxOrd] = await query(
      'SELECT COALESCE(MAX(sort_order), 0) AS m FROM questions WHERE assessment_id = ?',
      [assessment.id]
    );
    const ins = await query(
      `INSERT INTO questions (
        assessment_id, sort_order, domain_or_tag, prompt, options_json,
        correct_option_key, weight, target_skill_slug, explanation
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        assessment.id,
        Number(maxOrd.m) + 1,
        body.domain_or_tag,
        body.prompt,
        JSON.stringify(body.options),
        assessment.assessment_type === 'interest' ? null : body.correct_option_key,
        body.weight,
        body.target_skill_slug || null,
        body.explanation || null,
      ]
    );

    res.status(201).json({ id: ins.insertId });
  })
);

router.delete(
  '/questions/:id',
  asyncHandler(async (req, res) => {
    await query('DELETE FROM questions WHERE id = ?', [Number(req.params.id)]);
    res.json({ ok: true });
  })
);

router.post(
  '/resources',
  asyncHandler(async (req, res) => {
    const body = resourceSchema.parse(req.body);
    await query(
      `INSERT INTO learning_resources (
        slug, title, resource_type, skill_slug, prerequisites,
        effort_minutes, completion_condition, provider, url_or_path, is_offline_local, summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        resource_type = VALUES(resource_type),
        skill_slug = VALUES(skill_slug),
        prerequisites = VALUES(prerequisites),
        effort_minutes = VALUES(effort_minutes),
        completion_condition = VALUES(completion_condition),
        provider = VALUES(provider),
        url_or_path = VALUES(url_or_path),
        is_offline_local = VALUES(is_offline_local),
        summary = VALUES(summary)`,
      [
        body.slug,
        body.title,
        body.resource_type,
        body.skill_slug,
        body.prerequisites,
        body.effort_minutes,
        body.completion_condition,
        body.provider,
        body.url_or_path,
        body.is_offline_local ? 1 : 0,
        body.summary,
      ]
    );
    res.status(201).json({ ok: true });
  })
);

router.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const rows = await query(
      `SELECT * FROM counselor_reviews ORDER BY (reviewed_label IS NULL) DESC, id DESC LIMIT ${limit}`
    );
    res.json({ reviews: rows });
  })
);

router.put(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    const body = reviewLabelSchema.parse(req.body);
    const reviewDate = body.reviewed_label === null ? null : new Date().toISOString().slice(0, 10);
    await query(
      'UPDATE counselor_reviews SET reviewed_label = ?, reviewer_source = ?, review_date = ? WHERE id = ?',
      [body.reviewed_label, body.reviewer_source, reviewDate, Number(req.params.id)]
    );
    res.json({ ok: true });
  })
);

router.post(
  '/reviews/import',
  asyncHandler(async (req, res) => {
    const { csv_text } = csvImportSchema.parse(req.body);
    const records = parse(csv_text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
    if (!records.length) {
      throw new HttpError(400, 'CSV file contains no rows.');
    }

    const headers = Object.keys(records[0]);
    const lowerHeaders = headers.map((h) => h.toLowerCase());
    const forbidden = lowerHeaders.filter((h) => DISALLOWED_PII.has(h));
    if (forbidden.length) {
      throw new HttpError(
        400,
        `Privacy error: CSV contains disallowed PII/demographic columns: ${forbidden.join(', ')}`
      );
    }
    const missing = REQUIRED_CSV_HEADERS.filter((h) => !headers.includes(h));
    if (missing.length) {
      throw new HttpError(400, `CSV missing required columns: ${missing.join(', ')}`);
    }

    const conn = await pool.getConnection();
    let labeled = 0;
    let unlabeled = 0;
    try {
      await conn.beginTransaction();
      for (const r of records) {
        const label = r.reviewed_label === '' || r.reviewed_label === null ? null : Number(r.reviewed_label);
        if (label !== null && label !== 0 && label !== 1) {
          throw new HttpError(400, `Invalid reviewed_label '${r.reviewed_label}' — use blank, 0 or 1.`);
        }
        if (label === null) unlabeled++;
        else labeled++;

        await conn.execute(
          `INSERT INTO counselor_reviews (
            anonymous_student_id, career_slug, feature_snapshot_date,
            skills_score, aptitude_score, interests_score, subjects_goals_score,
            evidence_coverage, reviewed_label, reviewer_source, review_date
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            skills_score = VALUES(skills_score),
            aptitude_score = VALUES(aptitude_score),
            interests_score = VALUES(interests_score),
            subjects_goals_score = VALUES(subjects_goals_score),
            evidence_coverage = VALUES(evidence_coverage),
            reviewed_label = VALUES(reviewed_label),
            reviewer_source = VALUES(reviewer_source),
            review_date = VALUES(review_date)`,
          [
            r.anonymous_student_id,
            r.career_slug,
            r.feature_snapshot_date,
            r.skills_score === '' ? null : Number(r.skills_score),
            r.aptitude_score === '' ? null : Number(r.aptitude_score),
            r.interests_score === '' ? null : Number(r.interests_score),
            r.subjects_goals_score === '' ? null : Number(r.subjects_goals_score),
            Number(r.evidence_coverage),
            label,
            r.reviewer_source || 'counselor_import',
            r.review_date === '' ? null : r.review_date,
          ]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json({
      imported_rows: records.length,
      labeled_rows: labeled,
      unlabeled_rows: unlabeled,
    });
  })
);

router.put(
  '/scoring-config',
  asyncHandler(async (req, res) => {
    const body = scoringConfigSchema.parse(req.body);
    const weightSum =
      body.weights.skills +
      body.weights.aptitude +
      body.weights.interests +
      body.weights.subjects_goals;
    if (weightSum <= 0) {
      throw new HttpError(400, 'At least one factor weight must be positive.');
    }

    const normalized = {
      skills: Math.round((body.weights.skills / weightSum) * 10000) / 10000,
      aptitude: Math.round((body.weights.aptitude / weightSum) * 10000) / 10000,
      interests: Math.round((body.weights.interests / weightSum) * 10000) / 10000,
      subjects_goals: Math.round((body.weights.subjects_goals / weightSum) * 10000) / 10000,
    };

    const [latest] = await query('SELECT COALESCE(MAX(version), 0) AS v FROM scoring_configs');
    const nextVersion = Number(latest.v) + 1;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE scoring_configs SET is_current = 0 WHERE is_current = 1');
      await conn.execute(
        `INSERT INTO scoring_configs (
          version, weights_json, min_factors, min_coverage, active_method, is_current, updated_by
        ) VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [
          nextVersion,
          JSON.stringify(normalized),
          body.min_factors,
          body.min_coverage,
          body.active_method,
          req.user.id,
        ]
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ ok: true, version: nextVersion, weights: normalized, active_method: body.active_method });
  })
);

export default router;

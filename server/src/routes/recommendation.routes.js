import express from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import {
  generateAndStoreRecommendationRun,
  getLatestOrFreshRecommendation,
} from '../services/recommendation.service.js';
import { ensureRoadmapForCareer, getActiveRoadmap } from '../services/roadmap.service.js';

const router = express.Router();

const slugSchema = z.object({
  career_slug: z.string().trim().min(1).max(100),
});

const skipSchema = z.object({
  candidate_id: z.string().trim().min(1).max(140),
});

const feedbackSchema = z.object({
  career_slug: z.string().trim().min(1).max(100),
  event_type: z.enum(['bookmark', 'click', 'helpful', 'not_helpful']),
});

router.get(
  '/home',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rec = await getLatestOrFreshRecommendation(req.user.id, {
      sessionId: req.sessionId,
    });
    const roadmap = await getActiveRoadmap(req.user.id);
    const [profile] = await query(
      'SELECT * FROM student_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );
    const profileAnswers = await query(
      'SELECT question_key FROM profile_answers WHERE user_id = ?',
      [req.user.id]
    );
    const inProgressAttempts = await query(
      `SELECT aa.id, a.slug, a.title, a.estimated_minutes,
              (SELECT COUNT(*) FROM questions q WHERE q.assessment_id = a.id) AS total_questions,
              (SELECT COUNT(*) FROM attempt_answers ans WHERE ans.attempt_id = aa.id AND (ans.selected_option_key IS NOT NULL OR ans.numeric_value IS NOT NULL)) AS answered_count
       FROM assessment_attempts aa
       JOIN assessments a ON a.id = aa.assessment_id
       WHERE aa.user_id = ? AND aa.status = 'in_progress'
       ORDER BY aa.id DESC LIMIT 1`,
      [req.user.id]
    );
    const [submittedCountRow] = await query(
      "SELECT COUNT(*) AS cnt FROM assessment_attempts WHERE user_id = ? AND status = 'submitted'",
      [req.user.id]
    );
    const hiddenRows = await query(
      `SELECT cf.career_slug, c.title
       FROM career_feedback cf
       JOIN careers c ON c.slug = cf.career_slug
       WHERE cf.user_id = ? AND cf.feedback_type = 'not_interested' AND cf.is_active = 1`,
      [req.user.id]
    );

    const hasAnyProgress =
      profileAnswers.length > 0 ||
      Number(submittedCountRow?.cnt || 0) > 0 ||
      inProgressAttempts.length > 0 ||
      Boolean(profile?.is_profile_complete);

    let homeState = 'new_student';
    if (roadmap) {
      homeState = 'active_plan';
    } else if (rec.status === 'ranked' && rec.ranked_matches?.length > 0) {
      homeState = rec.tie_info?.is_tied ? 'tied_careers' : 'suggested_career';
    } else if (hasAnyProgress) {
      homeState = 'unfinished_session';
    }

    res.json({
      home_state: homeState,
      roadmap,
      in_progress_assessment: inProgressAttempts[0] || null,
      profile_answers_count: profileAnswers.length,
      is_profile_complete: Boolean(profile?.is_profile_complete),
      top_suggestion: rec.ranked_matches?.[0] || null,
      tie_info: rec.tie_info || null,
      next_question: rec.next_question || null,
      recommended_action: rec.recommended_action || null,
      change_summary: rec.change_summary || null,
      hidden_careers: hiddenRows,
      active_method: rec.active_method,
      fallback_triggered: rec.fallback_triggered,
      fallback_reason: rec.fallback_reason,
    });
  })
);

router.get(
  '/current',
  requireAuth,
  asyncHandler(async (req, res) => {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const triggerReason = req.query.reason ? String(req.query.reason) : null;
    const data = await getLatestOrFreshRecommendation(req.user.id, {
      sessionId: req.sessionId,
      forceRefresh,
      triggerReason,
    });
    const [profile] = await query(
      'SELECT target_career_slug, is_profile_complete, program, grading_scale FROM student_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );
    const hiddenRows = await query(
      `SELECT cf.career_slug, c.title
       FROM career_feedback cf
       JOIN careers c ON c.slug = cf.career_slug
       WHERE cf.user_id = ? AND cf.feedback_type = 'not_interested' AND cf.is_active = 1`,
      [req.user.id]
    );
    res.json({
      ...data,
      hidden_careers: hiddenRows,
      target_career_slug: profile?.target_career_slug || null,
      is_profile_complete: Boolean(profile?.is_profile_complete),
    });
  })
);

router.post(
  '/run',
  requireAuth,
  asyncHandler(async (req, res) => {
    const triggerReason = req.body?.reason ? String(req.body.reason) : 'updating your answers';
    const data = await generateAndStoreRecommendationRun(req.user.id, {
      sessionId: req.sessionId,
      triggerReason,
    });
    res.json(data);
  })
);

router.post(
  '/skip-question',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { candidate_id } = skipSchema.parse(req.body);
    await query(
      `INSERT IGNORE INTO question_skips (user_id, session_id, candidate_id)
       VALUES (?, ?, ?)`,
      [req.user.id, req.sessionId || `user-${req.user.id}`, candidate_id]
    );
    const data = await getLatestOrFreshRecommendation(req.user.id, {
      sessionId: req.sessionId,
      forceRefresh: true,
    });
    res.json({ ok: true, skipped_candidate_id: candidate_id, next_question: data.next_question });
  })
);

router.post(
  '/not-interested',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { career_slug } = slugSchema.parse(req.body);
    const [career] = await query('SELECT slug, title FROM careers WHERE slug = ? LIMIT 1', [career_slug]);
    if (!career) throw new HttpError(404, `Career '${career_slug}' not found.`);

    await query(
      `INSERT INTO career_feedback (user_id, career_slug, feedback_type, is_active)
       VALUES (?, ?, 'not_interested', 1)
       ON DUPLICATE KEY UPDATE is_active = 1`,
      [req.user.id, career_slug]
    );

    const data = await generateAndStoreRecommendationRun(req.user.id, {
      sessionId: req.sessionId,
      triggerReason: `hiding ${career.title}`,
    });
    res.json({ ok: true, hidden_career: career, recommendations: data });
  })
);

router.post(
  '/undo-not-interested',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { career_slug } = slugSchema.parse(req.body);
    await query(
      `UPDATE career_feedback SET is_active = 0
       WHERE user_id = ? AND career_slug = ? AND feedback_type = 'not_interested'`,
      [req.user.id, career_slug]
    );

    const data = await generateAndStoreRecommendationRun(req.user.id, {
      sessionId: req.sessionId,
      triggerReason: 'restoring a hidden career',
    });
    res.json({ ok: true, restored_career_slug: career_slug, recommendations: data });
  })
);

router.get(
  '/history',
  requireAuth,
  asyncHandler(async (req, res) => {
    const runs = await query(
      `SELECT id, active_method, model_version, catalog_version, status, top_career_slug,
              model_ranking_json, displayed_ranking_json, change_summary_json, created_at
       FROM recommendation_runs
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 20`,
      [req.user.id]
    );
    res.json({ runs });
  })
);

router.get(
  '/careers/:slug',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await getLatestOrFreshRecommendation(req.user.id, {
      sessionId: req.sessionId,
    });
    const evaluation = (data.all_evaluations || []).find(
      (e) => e.career_slug === req.params.slug
    );
    if (!evaluation) {
      throw new HttpError(404, `Career '${req.params.slug}' not found in catalog.`);
    }

    const gapSlugs = (evaluation.gaps || []).map((g) => g.skill_slug);
    let resources = [];
    if (gapSlugs.length) {
      const placeholders = gapSlugs.map(() => '?').join(',');
      resources = await query(
        `SELECT * FROM learning_resources WHERE skill_slug IN (${placeholders}) ORDER BY is_offline_local DESC, effort_minutes ASC`,
        gapSlugs
      );
    }

    const [profile] = await query(
      'SELECT target_career_slug FROM student_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );
    const [existingRoadmap] = await query(
      'SELECT id, status FROM roadmaps WHERE user_id = ? AND career_slug = ? LIMIT 1',
      [req.user.id, req.params.slug]
    );

    res.json({
      active_method: data.active_method,
      model_version: data.model_version,
      catalog_version: data.catalog_version,
      fallback_triggered: data.fallback_triggered,
      fallback_reason: data.fallback_reason,
      evaluation,
      recommended_resources: resources,
      is_chosen_path: profile?.target_career_slug === req.params.slug,
      has_roadmap: Boolean(existingRoadmap),
    });
  })
);

router.post(
  '/choose',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { career_slug } = slugSchema.parse(req.body);
    const roadmap = await ensureRoadmapForCareer(req.user.id, career_slug, {
      setAsTarget: true,
    });
    res.json({ chosen_career_slug: career_slug, roadmap });
  })
);

router.post(
  '/feedback',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { career_slug, event_type } = feedbackSchema.parse(req.body);
    await query(
      'INSERT INTO feedback_events (user_id, career_slug, event_type) VALUES (?, ?, ?)',
      [req.user.id, career_slug, event_type]
    );
    res.status(201).json({ ok: true });
  })
);

export default router;

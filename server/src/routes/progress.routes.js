import express from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { safeJsonParse } from '../services/scoring.service.js';

const router = express.Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const completions = await query(
      `SELECT mc.milestone_id, mc.completed_at, mc.notes,
              rm.title AS milestone_title, rm.skill_slug, rm.effort_minutes,
              r.career_slug, c.title AS career_title
       FROM milestone_completions mc
       JOIN roadmap_milestones rm ON rm.id = mc.milestone_id
       JOIN roadmaps r ON r.id = rm.roadmap_id
       JOIN careers c ON c.slug = r.career_slug
       WHERE mc.user_id = ?
       ORDER BY mc.completed_at DESC`,
      [req.user.id]
    );

    const attempts = await query(
      `SELECT aa.id, aa.status, aa.score_percent, aa.domain_scores_json, aa.started_at, aa.submitted_at,
              a.slug AS assessment_slug, a.title AS assessment_title, a.assessment_type,
              a.target_skill_slug, a.is_reassessment
       FROM assessment_attempts aa
       JOIN assessments a ON a.id = aa.assessment_id
       WHERE aa.user_id = ? AND aa.status = 'submitted'
       ORDER BY aa.submitted_at ASC, aa.id ASC`,
      [req.user.id]
    );

    const parsedAttempts = attempts.map((att) => ({
      ...att,
      score_percent: att.score_percent !== null ? Number(att.score_percent) : null,
      domain_scores: safeJsonParse(att.domain_scores_json, {}),
    }));

    // Compute deltas between comparable assessments (same assessment_slug OR same target skill)
    const deltas = [];
    // 1. Same assessment retakes
    const bySlug = new Map();
    for (const att of parsedAttempts) {
      if (!bySlug.has(att.assessment_slug)) bySlug.set(att.assessment_slug, []);
      bySlug.get(att.assessment_slug).push(att);
    }
    for (const [slug, list] of bySlug.entries()) {
      if (list.length >= 2 && list[0].score_percent !== null) {
        const first = list[list.length - 2];
        const latest = list[list.length - 1];
        deltas.push({
          kind: 'assessment_retake',
          label: latest.assessment_title,
          metric: 'Score (%)',
          previous_value: first.score_percent,
          latest_value: latest.score_percent,
          delta: Math.round((latest.score_percent - first.score_percent) * 100) / 100,
          previous_date: first.submitted_at,
          latest_date: latest.submitted_at,
          slug,
        });
      }
    }

    // 2. Skill progression across comparable skill assessments (e.g. Technical skills -> SQL joins reassessment)
    const skillTimeline = new Map();
    for (const att of parsedAttempts) {
      if (att.assessment_type !== 'skill') continue;
      for (const [skillSlug, lvl] of Object.entries(att.domain_scores || {})) {
        if (typeof lvl !== 'number') continue;
        if (!skillTimeline.has(skillSlug)) skillTimeline.set(skillSlug, []);
        skillTimeline.get(skillSlug).push({
          level: lvl,
          assessment_title: att.assessment_title,
          submitted_at: att.submitted_at,
        });
      }
    }
    for (const [skillSlug, events] of skillTimeline.entries()) {
      if (events.length >= 2) {
        const prev = events[events.length - 2];
        const curr = events[events.length - 1];
        deltas.push({
          kind: 'skill_reassessment',
          label: skillSlug.replace(/-/g, ' '),
          metric: 'Skill level (0–4)',
          previous_value: prev.level,
          latest_value: curr.level,
          delta: curr.level - prev.level,
          previous_source: prev.assessment_title,
          latest_source: curr.assessment_title,
          previous_date: prev.submitted_at,
          latest_date: curr.submitted_at,
        });
      }
    }

    const skillsRows = await query(
      `SELECT s.slug, s.name, s.category, s.max_level,
              ss.self_reported_level, ss.demonstrated_level, ss.evidence_source, ss.last_assessed_at
       FROM skills s
       LEFT JOIN student_skills ss ON ss.skill_id = s.id AND ss.user_id = ?
       ORDER BY ss.demonstrated_level DESC, s.name ASC`,
      [req.user.id]
    );

    const skills = skillsRows.map((r) => ({
      slug: r.slug,
      name: r.name,
      category: r.category,
      max_level: Number(r.max_level),
      self_reported_level:
        r.self_reported_level !== null && r.self_reported_level !== undefined
          ? Number(r.self_reported_level)
          : null,
      demonstrated_level:
        r.demonstrated_level !== null && r.demonstrated_level !== undefined
          ? Number(r.demonstrated_level)
          : null,
      evidence_source: r.evidence_source || 'Not assessed',
      last_assessed_at: r.last_assessed_at || null,
    }));

    const recommendationRuns = await query(
      `SELECT id, active_method, model_version, status, top_career_slug, created_at
       FROM recommendation_runs
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 10`,
      [req.user.id]
    );

    res.json({
      completed_activities: completions,
      attempts: parsedAttempts.slice().reverse(),
      deltas,
      skills,
      newly_demonstrated_skills: skills.filter((s) => s.demonstrated_level !== null),
      recommendation_runs: recommendationRuns,
    });
  })
);

export default router;

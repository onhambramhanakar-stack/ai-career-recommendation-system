import express from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { normalizeAcademicScore, safeJsonParse } from '../services/scoring.service.js';

const router = express.Router();

const profileUpdateSchema = z.object({
  program: z.string().trim().max(64).nullable().optional(),
  institution_type: z.string().trim().max(80).nullable().optional(),
  current_semester: z.number().int().min(1).max(12).nullable().optional(),
  grading_scale: z
    .enum(['CGPA_10', 'CGPA_4', 'PERCENTAGE', 'LETTER_GRADE', 'NOT_ASSESSED'])
    .optional(),
  academic_score_raw: z.string().trim().max(32).nullable().optional(),
  preferred_subjects: z.array(z.string().trim().max(80)).optional(),
  self_reported_skills: z.record(z.number().int().min(0).max(4).nullable()).optional(),
  interests: z.array(z.string().trim().max(80)).optional(),
  abilities: z.array(z.string().trim().max(80)).optional(),
  achievements: z.string().trim().max(2000).nullable().optional(),
  career_goals: z.array(z.string().trim().max(80)).optional(),
  goal_statement: z.string().trim().max(1000).nullable().optional(),
  draft_step: z.number().int().min(1).max(6).optional(),
  is_profile_complete: z.boolean().optional(),
});

const singleAnswerSchema = z.object({
  question_key: z.string().trim().min(2).max(100),
  value: z.any(),
});

async function ensureProfileRow(userId) {
  let [profile] = await query('SELECT * FROM student_profiles WHERE user_id = ? LIMIT 1', [userId]);
  if (!profile) {
    await query(
      `INSERT INTO student_profiles (
        user_id, grading_scale, preferred_subjects_json, self_reported_skills_json,
        interests_json, abilities_json, career_goals_json, draft_step, is_profile_complete
      ) VALUES (?, 'NOT_ASSESSED', '[]', '{}', '[]', '[]', '[]', 1, 0)`,
      [userId]
    );
    [profile] = await query('SELECT * FROM student_profiles WHERE user_id = ? LIMIT 1', [userId]);
  }
  return profile;
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await ensureProfileRow(req.user.id);
    const answerRows = await query(
      'SELECT id, question_key, value_json, updated_at FROM profile_answers WHERE user_id = ?',
      [req.user.id]
    );
    const answersMap = {};
    for (const r of answerRows) {
      answersMap[r.question_key] = safeJsonParse(r.value_json, null);
    }

    const skillsCatalog = await query('SELECT * FROM skills ORDER BY category ASC, name ASC');
    const userSkillRows = await query(
      `SELECT s.slug, ss.self_reported_level, ss.demonstrated_level, ss.evidence_source, ss.last_assessed_at
       FROM student_skills ss
       JOIN skills s ON s.id = ss.skill_id
       WHERE ss.user_id = ?`,
      [req.user.id]
    );
    const skillMap = new Map(userSkillRows.map((r) => [r.slug, r]));

    const skills = skillsCatalog.map((sk) => {
      const rec = skillMap.get(sk.slug);
      return {
        slug: sk.slug,
        name: sk.name,
        short_label: sk.short_label || sk.name,
        category: sk.category,
        description: sk.description,
        max_level: Number(sk.max_level),
        self_reported_level:
          rec?.self_reported_level !== null && rec?.self_reported_level !== undefined
            ? Number(rec.self_reported_level)
            : null,
        demonstrated_level:
          rec?.demonstrated_level !== null && rec?.demonstrated_level !== undefined
            ? Number(rec.demonstrated_level)
            : null,
        evidence_source: rec?.evidence_source || 'Not assessed yet',
        last_assessed_at: rec?.last_assessed_at || null,
      };
    });

    const selfReportedDraft = {};
    for (const sk of skills) {
      selfReportedDraft[sk.slug] = sk.self_reported_level;
    }

    const norm = normalizeAcademicScore(profile.grading_scale, profile.academic_score_raw);

    res.json({
      profile: {
        user_id: profile.user_id,
        program: profile.program || '',
        institution_type: profile.institution_type || '',
        current_semester: profile.current_semester ? Number(profile.current_semester) : null,
        grading_scale: profile.grading_scale || 'NOT_ASSESSED',
        academic_score_raw: profile.academic_score_raw || '',
        academic_score_normalized:
          profile.academic_score_normalized !== null && profile.academic_score_normalized !== undefined
            ? Number(profile.academic_score_normalized)
            : norm.normalized,
        academic_conversion_note: norm.note,
        preferred_subjects: safeJsonParse(profile.preferred_subjects_json, []),
        self_reported_skills: selfReportedDraft,
        interests: safeJsonParse(profile.interests_json, []),
        abilities: safeJsonParse(profile.abilities_json, []),
        achievements: profile.achievements || '',
        career_goals: safeJsonParse(profile.career_goals_json, []),
        goal_statement: profile.goal_statement || '',
        target_career_slug: profile.target_career_slug || null,
        draft_step: Number(profile.draft_step || 1),
        is_profile_complete: Boolean(profile.is_profile_complete),
        updated_at: profile.updated_at,
      },
      answers: answersMap,
      skills_catalog: skills,
    });
  })
);

router.post(
  '/answer',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { question_key, value } = singleAnswerSchema.parse(req.body);
    const profile = await ensureProfileRow(req.user.id);

    // Explicit null/empty removes answer so unanswered remains unknown (not zero)
    const isCleared = value === null || value === undefined || value === '';
    if (isCleared) {
      await query('DELETE FROM profile_answers WHERE user_id = ? AND question_key = ?', [
        req.user.id,
        question_key,
      ]);
    } else {
      await query(
        `INSERT INTO profile_answers (user_id, question_key, value_json, session_id)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), session_id = VALUES(session_id)`,
        [req.user.id, question_key, JSON.stringify(value), req.sessionId || null]
      );
    }

    // Mirror structured answer into student_profiles / student_skills
    if (question_key === 'enjoy_activity' && value?.key) {
      const currentInterests = safeJsonParse(profile.interests_json, []);
      const merged = Array.from(new Set([value.key, ...currentInterests]));
      await query(
        'UPDATE student_profiles SET interests_json = ?, draft_step = GREATEST(draft_step, 2) WHERE user_id = ?',
        [JSON.stringify(merged), req.user.id]
      );
    } else if (question_key === 'known_subject_or_task') {
      const subjects = Array.isArray(value?.subjects)
        ? value.subjects
        : value?.subject
        ? [value.subject]
        : [];
      await query(
        'UPDATE student_profiles SET preferred_subjects_json = ?, draft_step = GREATEST(draft_step, 3) WHERE user_id = ?',
        [JSON.stringify(subjects), req.user.id]
      );
    } else if (question_key === 'want_to_try') {
      const goals = Array.isArray(value?.goals) ? value.goals : value?.goal ? [value.goal] : [];
      await query(
        'UPDATE student_profiles SET career_goals_json = ?, goal_statement = COALESCE(?, goal_statement), draft_step = GREATEST(draft_step, 4) WHERE user_id = ?',
        [JSON.stringify(goals), value?.goal_statement ?? null, req.user.id]
      );
    } else if (question_key === 'academics' && value) {
      const scale = value.grading_scale || 'NOT_ASSESSED';
      const norm = normalizeAcademicScore(scale, value.academic_score_raw ?? null);
      await query(
        `UPDATE student_profiles
         SET program = ?, institution_type = ?, current_semester = ?,
             grading_scale = ?, academic_score_raw = ?, academic_score_normalized = ?,
             draft_step = GREATEST(draft_step, 5)
         WHERE user_id = ?`,
        [
          value.program || profile.program || null,
          value.institution_type ?? profile.institution_type ?? null,
          value.current_semester ? Number(value.current_semester) : null,
          scale,
          norm.cleanRaw,
          norm.normalized,
          req.user.id,
        ]
      );
    } else if (question_key === 'self_skills' && value && typeof value === 'object') {
      await query(
        'UPDATE student_profiles SET self_reported_skills_json = ?, draft_step = GREATEST(draft_step, 6) WHERE user_id = ?',
        [JSON.stringify(value), req.user.id]
      );
      const catalogSkills = await query('SELECT id, slug FROM skills');
      const idBySlug = new Map(catalogSkills.map((s) => [s.slug, s.id]));
      for (const [slug, lvl] of Object.entries(value)) {
        const skillId = idBySlug.get(slug);
        if (!skillId) continue;
        const cleanLvl = lvl === null || lvl === undefined || lvl === '' ? null : Number(lvl);
        if (cleanLvl !== null && (!Number.isInteger(cleanLvl) || cleanLvl < 0 || cleanLvl > 4)) {
          throw new HttpError(400, `Skill level for ${slug} must be between 0 and 4 or unknown.`);
        }
        await query(
          `INSERT INTO student_skills (user_id, skill_id, self_reported_level)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE self_reported_level = VALUES(self_reported_level)`,
          [req.user.id, skillId, cleanLvl]
        );
      }
    } else if (question_key === 'achievements') {
      await query(
        'UPDATE student_profiles SET achievements = ?, abilities_json = COALESCE(?, abilities_json), is_profile_complete = 1 WHERE user_id = ?',
        [
          value?.text ?? null,
          Array.isArray(value?.abilities) ? JSON.stringify(value.abilities) : null,
          req.user.id,
        ]
      );
    }

    res.json({ ok: true, question_key });
  })
);

router.put(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = profileUpdateSchema.parse(req.body);
    const existing = await ensureProfileRow(req.user.id);

    const gradingScale = body.grading_scale ?? existing.grading_scale ?? 'NOT_ASSESSED';
    const rawScore =
      body.academic_score_raw !== undefined
        ? body.academic_score_raw
        : existing.academic_score_raw ?? null;

    const norm = normalizeAcademicScore(gradingScale, rawScore);

    const preferredSubjects =
      body.preferred_subjects ?? safeJsonParse(existing.preferred_subjects_json, []);
    const selfReported =
      body.self_reported_skills ?? safeJsonParse(existing.self_reported_skills_json, {});
    const interests = body.interests ?? safeJsonParse(existing.interests_json, []);
    const abilities = body.abilities ?? safeJsonParse(existing.abilities_json, []);
    const careerGoals = body.career_goals ?? safeJsonParse(existing.career_goals_json, []);

    const isComplete =
      body.is_profile_complete !== undefined
        ? body.is_profile_complete
          ? 1
          : 0
        : existing.is_profile_complete ?? 0;

    await query(
      `UPDATE student_profiles SET
        program = ?,
        institution_type = ?,
        current_semester = ?,
        grading_scale = ?,
        academic_score_raw = ?,
        academic_score_normalized = ?,
        preferred_subjects_json = ?,
        self_reported_skills_json = ?,
        interests_json = ?,
        abilities_json = ?,
        achievements = ?,
        career_goals_json = ?,
        goal_statement = ?,
        draft_step = ?,
        is_profile_complete = ?
      WHERE user_id = ?`,
      [
        body.program !== undefined ? body.program : existing.program ?? null,
        body.institution_type !== undefined
          ? body.institution_type
          : existing.institution_type ?? null,
        body.current_semester !== undefined
          ? body.current_semester
          : existing.current_semester ?? null,
        gradingScale,
        norm.cleanRaw,
        norm.normalized,
        JSON.stringify(preferredSubjects),
        JSON.stringify(selfReported),
        JSON.stringify(interests),
        JSON.stringify(abilities),
        body.achievements !== undefined ? body.achievements : existing.achievements ?? null,
        JSON.stringify(careerGoals),
        body.goal_statement !== undefined ? body.goal_statement : existing.goal_statement ?? null,
        body.draft_step ?? existing.draft_step ?? 1,
        isComplete,
        req.user.id,
      ]
    );

    // Sync key profile_answers rows for traceability
    if (body.preferred_subjects !== undefined) {
      await query(
        `INSERT INTO profile_answers (user_id, question_key, value_json, session_id)
         VALUES (?, 'known_subject_or_task', ?, ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
        [req.user.id, JSON.stringify({ subjects: preferredSubjects }), req.sessionId || null]
      );
    }
    if (body.career_goals !== undefined) {
      await query(
        `INSERT INTO profile_answers (user_id, question_key, value_json, session_id)
         VALUES (?, 'want_to_try', ?, ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
        [req.user.id, JSON.stringify({ goals: careerGoals }), req.sessionId || null]
      );
    }
    if (body.grading_scale !== undefined || body.academic_score_raw !== undefined) {
      await query(
        `INSERT INTO profile_answers (user_id, question_key, value_json, session_id)
         VALUES (?, 'academics', ?, ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
        [
          req.user.id,
          JSON.stringify({ program: body.program ?? existing.program, grading_scale: gradingScale, academic_score_raw: norm.cleanRaw }),
          req.sessionId || null,
        ]
      );
    }

    if (body.self_reported_skills) {
      await query(
        `INSERT INTO profile_answers (user_id, question_key, value_json, session_id)
         VALUES (?, 'self_skills', ?, ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
        [req.user.id, JSON.stringify(body.self_reported_skills), req.sessionId || null]
      );
      const catalogSkills = await query('SELECT id, slug FROM skills');
      const idBySlug = new Map(catalogSkills.map((s) => [s.slug, s.id]));
      for (const [slug, lvl] of Object.entries(body.self_reported_skills)) {
        const skillId = idBySlug.get(slug);
        if (!skillId) continue;
        await query(
          `INSERT INTO student_skills (user_id, skill_id, self_reported_level)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE self_reported_level = VALUES(self_reported_level)`,
          [req.user.id, skillId, lvl]
        );
      }
    }

    res.json({
      ok: true,
      academic_score_normalized: norm.normalized,
      academic_conversion_note: norm.note,
    });
  })
);

export default router;

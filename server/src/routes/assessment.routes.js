import express from 'express';
import { z } from 'zod';
import { query, pool } from '../config/db.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { safeJsonParse } from '../services/scoring.service.js';
import { generateAndStoreRecommendationRun } from '../services/recommendation.service.js';

const router = express.Router();

const saveAnswersSchema = z.object({
  answers: z.array(
    z.object({
      question_id: z.number().int().positive(),
      selected_option_key: z.string().max(64).nullable().optional(),
      numeric_value: z.number().min(0).max(5).nullable().optional(),
    })
  ),
});

const submitSchema = z.object({
  idempotency_key: z.string().trim().min(1).max(128).optional(),
  answers: z
    .array(
      z.object({
        question_id: z.number().int().positive(),
        selected_option_key: z.string().max(64).nullable().optional(),
        numeric_value: z.number().min(0).max(5).nullable().optional(),
      })
    )
    .optional(),
});

async function upsertAttemptAnswers(conn, attemptId, assessmentType, answers, questionById) {
  for (const ans of answers) {
    const q = questionById.get(ans.question_id);
    if (!q) continue;

    let numericVal = ans.numeric_value ?? null;
    if (assessmentType === 'interest' && ans.selected_option_key !== null && ans.selected_option_key !== undefined) {
      const opts = safeJsonParse(q.options_json, []);
      const found = opts.find((o) => o.key === ans.selected_option_key);
      if (found && found.value !== undefined) {
        numericVal = Number(found.value);
      }
    }

    await conn.execute(
      `INSERT INTO attempt_answers (attempt_id, question_id, selected_option_key, numeric_value)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         selected_option_key = VALUES(selected_option_key),
         numeric_value = VALUES(numeric_value)`,
      [attemptId, ans.question_id, ans.selected_option_key ?? null, numericVal]
    );
  }
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const assessments = await query(
      'SELECT * FROM assessments WHERE is_active = 1 ORDER BY is_reassessment ASC, id ASC'
    );
    const qCounts = await query(
      'SELECT assessment_id, COUNT(*) AS total FROM questions GROUP BY assessment_id'
    );
    const countMap = new Map(qCounts.map((r) => [r.assessment_id, Number(r.total)]));

    const attempts = await query(
      `SELECT aa.*,
              (SELECT COUNT(*) FROM attempt_answers ans WHERE ans.attempt_id = aa.id AND (ans.selected_option_key IS NOT NULL OR ans.numeric_value IS NOT NULL)) AS answered_count
       FROM assessment_attempts aa
       WHERE aa.user_id = ?
       ORDER BY aa.id DESC`,
      [req.user.id]
    );

    const items = assessments.map((a) => {
      const matching = attempts.filter((att) => att.assessment_id === a.id);
      const inProgress = matching.find((att) => att.status === 'in_progress') || null;
      const latestSubmitted = matching.find((att) => att.status === 'submitted') || null;
      return {
        id: a.id,
        slug: a.slug,
        title: a.title,
        assessment_type: a.assessment_type,
        description: a.description,
        estimated_minutes: Number(a.estimated_minutes),
        target_skill_slug: a.target_skill_slug,
        is_reassessment: Boolean(a.is_reassessment),
        question_count: countMap.get(a.id) || 0,
        status: inProgress ? 'in_progress' : latestSubmitted ? 'submitted' : 'not_started',
        in_progress_attempt_id: inProgress?.id || null,
        answered_count: inProgress
          ? Number(inProgress.answered_count)
          : latestSubmitted
          ? countMap.get(a.id) || 0
          : 0,
        latest_submitted_attempt: latestSubmitted
          ? {
              id: latestSubmitted.id,
              score_percent:
                latestSubmitted.score_percent !== null
                  ? Number(latestSubmitted.score_percent)
                  : null,
              domain_scores: safeJsonParse(latestSubmitted.domain_scores_json, {}),
              submitted_at: latestSubmitted.submitted_at,
            }
          : null,
      };
    });

    res.json({ assessments: items });
  })
);

router.post(
  '/:slug/start',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [assessment] = await query(
      'SELECT * FROM assessments WHERE slug = ? AND is_active = 1 LIMIT 1',
      [req.params.slug]
    );
    if (!assessment) {
      throw new HttpError(404, `Assessment '${req.params.slug}' not found.`);
    }

    const questions = await query(
      `SELECT id, sort_order, domain_or_tag, item_group, prompt, options_json, stimulus_json, weight, target_skill_slug
       FROM questions WHERE assessment_id = ? ORDER BY sort_order ASC, id ASC`,
      [assessment.id]
    );

    let [attempt] = await query(
      "SELECT * FROM assessment_attempts WHERE user_id = ? AND assessment_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1",
      [req.user.id, assessment.id]
    );

    if (!attempt) {
      const ins = await query(
        "INSERT INTO assessment_attempts (user_id, assessment_id, status) VALUES (?, ?, 'in_progress')",
        [req.user.id, assessment.id]
      );
      [attempt] = await query('SELECT * FROM assessment_attempts WHERE id = ? LIMIT 1', [
        ins.insertId,
      ]);
    }

    const savedAnswers = await query(
      'SELECT question_id, selected_option_key, numeric_value FROM attempt_answers WHERE attempt_id = ?',
      [attempt.id]
    );

    // Server-side answer key (correct_option_key) is never sent to the browser
    const safeQuestions = questions.map((q) => ({
      id: q.id,
      sort_order: q.sort_order,
      domain_or_tag: q.domain_or_tag,
      item_group: q.item_group || null,
      prompt: q.prompt,
      options: safeJsonParse(q.options_json, []),
      stimulus: safeJsonParse(q.stimulus_json, null),
      weight: Number(q.weight),
      target_skill_slug: q.target_skill_slug,
    }));

    res.json({
      assessment: {
        id: assessment.id,
        slug: assessment.slug,
        title: assessment.title,
        assessment_type: assessment.assessment_type,
        description: assessment.description,
        estimated_minutes: Number(assessment.estimated_minutes),
        is_reassessment: Boolean(assessment.is_reassessment),
      },
      attempt: {
        id: attempt.id,
        status: attempt.status,
        started_at: attempt.started_at,
      },
      questions: safeQuestions,
      saved_answers: savedAnswers,
    });
  })
);

router.put(
  '/attempts/:attemptId/answers',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const body = saveAnswersSchema.parse(req.body);

    const [attempt] = await query('SELECT * FROM assessment_attempts WHERE id = ? LIMIT 1', [
      attemptId,
    ]);
    if (!attempt) throw new HttpError(404, 'Attempt not found.');
    if (attempt.user_id !== req.user.id) {
      throw new HttpError(403, 'You cannot modify another student’s assessment attempt.');
    }
    if (attempt.status !== 'in_progress') {
      throw new HttpError(409, 'Submitted attempts are preserved and cannot be edited.');
    }

    const [assessment] = await query('SELECT * FROM assessments WHERE id = ? LIMIT 1', [
      attempt.assessment_id,
    ]);
    const questions = await query('SELECT * FROM questions WHERE assessment_id = ?', [
      attempt.assessment_id,
    ]);
    const questionById = new Map(questions.map((q) => [q.id, q]));

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await upsertAttemptAnswers(conn, attemptId, assessment.assessment_type, body.answers, questionById);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ ok: true, saved_count: body.answers.length });
  })
);

async function buildAnswerReview(assessmentId, assessmentType, attemptId) {
  if (assessmentType === 'interest') return [];
  const questions = await query(
    'SELECT id, sort_order, prompt, options_json, correct_option_key, explanation FROM questions WHERE assessment_id = ? ORDER BY sort_order ASC',
    [assessmentId]
  );
  const ansRows = await query(
    'SELECT question_id, selected_option_key, is_correct FROM attempt_answers WHERE attempt_id = ?',
    [attemptId]
  );
  const ansByQ = new Map(ansRows.map((a) => [a.question_id, a]));
  return questions.map((q) => {
    const opts = safeJsonParse(q.options_json, []);
    const ans = ansByQ.get(q.id);
    const chosenOpt = opts.find((o) => o.key === ans?.selected_option_key);
    const correctOpt = opts.find((o) => o.key === q.correct_option_key);
    return {
      question_id: q.id,
      sort_order: q.sort_order,
      prompt: q.prompt,
      selected_label: chosenOpt ? chosenOpt.label : 'Unanswered',
      correct_label: correctOpt ? correctOpt.label : null,
      is_correct: Boolean(ans?.is_correct),
      explanation: q.explanation || null,
    };
  });
}

router.get(
  '/attempts/:attemptId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const [attempt] = await query(
      `SELECT aa.*, a.slug, a.title, a.assessment_type
       FROM assessment_attempts aa
       JOIN assessments a ON a.id = aa.assessment_id
       WHERE aa.id = ? LIMIT 1`,
      [attemptId]
    );
    if (!attempt) throw new HttpError(404, 'Attempt not found.');
    if (attempt.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new HttpError(403, 'You cannot read another student’s attempt.');
    }
    const answers = await query(
      'SELECT id, question_id, selected_option_key, numeric_value, is_correct FROM attempt_answers WHERE attempt_id = ?',
      [attemptId]
    );
    const answer_review =
      attempt.status === 'submitted'
        ? await buildAnswerReview(attempt.assessment_id, attempt.assessment_type, attemptId)
        : [];
    res.json({
      attempt: {
        ...attempt,
        score_percent: attempt.score_percent !== null ? Number(attempt.score_percent) : null,
        domain_scores: safeJsonParse(attempt.domain_scores_json, {}),
      },
      answers,
      answer_review,
    });
  })
);

router.post(
  '/attempts/:attemptId/submit',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const body = submitSchema.parse(req.body || {});

    const [attempt] = await query('SELECT * FROM assessment_attempts WHERE id = ? LIMIT 1', [
      attemptId,
    ]);
    if (!attempt) throw new HttpError(404, 'Attempt not found.');
    if (attempt.user_id !== req.user.id) {
      throw new HttpError(403, 'You cannot submit another student’s assessment attempt.');
    }

    if (attempt.status === 'submitted') {
      return res.json({
        already_submitted: true,
        attempt: {
          id: attempt.id,
          status: attempt.status,
          score_percent: attempt.score_percent !== null ? Number(attempt.score_percent) : null,
          domain_scores: safeJsonParse(attempt.domain_scores_json, {}),
          submitted_at: attempt.submitted_at,
        },
      });
    }

    if (body.idempotency_key) {
      const [prior] = await query(
        "SELECT * FROM assessment_attempts WHERE user_id = ? AND idempotency_key = ? AND status = 'submitted' LIMIT 1",
        [req.user.id, body.idempotency_key]
      );
      if (prior) {
        return res.json({
          already_submitted: true,
          attempt: {
            id: prior.id,
            status: prior.status,
            score_percent: prior.score_percent !== null ? Number(prior.score_percent) : null,
            domain_scores: safeJsonParse(prior.domain_scores_json, {}),
            submitted_at: prior.submitted_at,
          },
        });
      }
    }

    const [assessment] = await query('SELECT * FROM assessments WHERE id = ? LIMIT 1', [
      attempt.assessment_id,
    ]);
    const questions = await query(
      'SELECT * FROM questions WHERE assessment_id = ? ORDER BY sort_order ASC',
      [attempt.assessment_id]
    );
    const questionById = new Map(questions.map((q) => [q.id, q]));

    const conn = await pool.getConnection();
    let scorePercent = null;
    const domainScores = {};
    const skillUpdates = [];

    try {
      await conn.beginTransaction();

      if (body.answers?.length) {
        await upsertAttemptAnswers(conn, attemptId, assessment.assessment_type, body.answers, questionById);
      }

      const [savedRows] = await conn.execute(
        'SELECT * FROM attempt_answers WHERE attempt_id = ?',
        [attemptId]
      );
      const ansByQ = new Map(savedRows.map((r) => [r.question_id, r]));

      if (assessment.assessment_type === 'interest') {
        for (const q of questions) {
          const ans = ansByQ.get(q.id);
          if (ans && ans.numeric_value !== null && ans.numeric_value !== undefined) {
            domainScores[q.domain_or_tag] = Number(ans.numeric_value);
          }
        }
      } else {
        let totalWeight = 0;
        let correctWeight = 0;
        let chartCorrect = 0;
        let chartTotal = 0;
        const domainAgg = new Map();
        const skillAgg = new Map();

        for (const q of questions) {
          const w = Number(q.weight || 1);
          const ans = ansByQ.get(q.id);
          const isCorrect =
            ans && ans.selected_option_key && ans.selected_option_key === q.correct_option_key
              ? 1
              : 0;

          await conn.execute(
            'UPDATE attempt_answers SET is_correct = ? WHERE attempt_id = ? AND question_id = ?',
            [isCorrect, attemptId, q.id]
          );

          totalWeight += w;
          if (isCorrect) correctWeight += w;

          if (q.item_group === 'chart') {
            chartTotal += 1;
            if (isCorrect) chartCorrect += 1;
          }

          if (!domainAgg.has(q.domain_or_tag)) {
            domainAgg.set(q.domain_or_tag, { correct: 0, total: 0 });
          }
          const d = domainAgg.get(q.domain_or_tag);
          d.total += w;
          if (isCorrect) d.correct += w;

          if (q.target_skill_slug) {
            if (!skillAgg.has(q.target_skill_slug)) {
              skillAgg.set(q.target_skill_slug, { correct: 0, total: 0 });
            }
            const sk = skillAgg.get(q.target_skill_slug);
            sk.total += w;
            if (isCorrect) sk.correct += w;
          }
        }

        scorePercent = totalWeight > 0 ? Math.round((correctWeight / totalWeight) * 10000) / 100 : 0;

        for (const [domain, agg] of domainAgg.entries()) {
          domainScores[domain] =
            agg.total > 0 ? Math.round((agg.correct / agg.total) * 10000) / 100 : 0;
        }
        if (chartTotal > 0) {
          domainScores.chart_correct = chartCorrect;
          domainScores.chart_total = chartTotal;
        }

        if (assessment.assessment_type === 'skill') {
          const [allSkills] = await conn.execute('SELECT id, slug FROM skills');
          const skillIdBySlug = new Map(allSkills.map((s) => [s.slug, s.id]));

          for (const [skillSlug, agg] of skillAgg.entries()) {
            const ratio = agg.total > 0 ? agg.correct / agg.total : 0;
            const awardedLevel = assessment.is_reassessment
              ? Math.round(ratio * 4)
              : Math.floor(ratio * 3);
            domainScores[skillSlug] = awardedLevel;

            const skillId = skillIdBySlug.get(skillSlug);
            if (skillId) {
              await conn.execute(
                `INSERT INTO student_skills (user_id, skill_id, demonstrated_level, evidence_source, source_attempt_id, last_assessed_at)
                 VALUES (?, ?, ?, ?, ?, NOW())
                 ON DUPLICATE KEY UPDATE
                   demonstrated_level = VALUES(demonstrated_level),
                   evidence_source = VALUES(evidence_source),
                   source_attempt_id = VALUES(source_attempt_id),
                   last_assessed_at = NOW()`,
                [req.user.id, skillId, awardedLevel, assessment.title, attemptId]
              );
              skillUpdates.push({
                skill_slug: skillSlug,
                demonstrated_level: awardedLevel,
                evidence_source: assessment.title,
                source_attempt_id: attemptId,
              });
            }
          }
        }
      }

      await conn.execute(
        `UPDATE assessment_attempts
         SET status = 'submitted',
             idempotency_key = ?,
             score_percent = ?,
             domain_scores_json = ?,
             submitted_at = NOW()
         WHERE id = ?`,
        [body.idempotency_key || null, scorePercent, JSON.stringify(domainScores), attemptId]
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    // Recalculate recommendations and explain any change after assessment/reassessment
    let changeSummary = null;
    try {
      const rec = await generateAndStoreRecommendationRun(req.user.id, {
        sessionId: req.sessionId,
        triggerReason: `completing ${assessment.title}`,
      });
      changeSummary = rec.change_summary || null;
    } catch {
      // Do not fail assessment submission if ML service is temporarily offline
    }

    const [updated] = await query('SELECT * FROM assessment_attempts WHERE id = ? LIMIT 1', [
      attemptId,
    ]);
    const answer_review = await buildAnswerReview(
      assessment.id,
      assessment.assessment_type,
      attemptId
    );

    res.json({
      already_submitted: false,
      attempt: {
        id: updated.id,
        assessment_slug: assessment.slug,
        assessment_title: assessment.title,
        assessment_type: assessment.assessment_type,
        status: updated.status,
        score_percent: updated.score_percent !== null ? Number(updated.score_percent) : null,
        domain_scores: domainScores,
        submitted_at: updated.submitted_at,
      },
      skill_updates: skillUpdates,
      change_summary: changeSummary,
      answer_review,
    });
  })
);

export default router;

import { query } from '../config/db.js';
import { HttpError } from '../middleware/errorHandler.js';

const LETTER_GRADE_MAP = {
  O: 95,
  'A+': 90,
  A: 80,
  'B+': 70,
  B: 60,
  C: 50,
  P: 40,
  F: 0,
};

export function safeJsonParse(val, fallback) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export function normalizeAcademicScore(gradingScale, rawScore) {
  if (!gradingScale || gradingScale === 'NOT_ASSESSED') {
    return { normalized: null, note: null, cleanRaw: null };
  }
  const trimmed = rawScore === null || rawScore === undefined ? '' : String(rawScore).trim();
  if (!trimmed) {
    return { normalized: null, note: null, cleanRaw: null };
  }

  if (gradingScale === 'CGPA_10') {
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 10) {
      throw new HttpError(400, 'Marks on a 10-point CGPA scale must be between 0 and 10.');
    }
    const norm = Math.round((num / 10) * 10000) / 100;
    return {
      normalized: norm,
      cleanRaw: String(num),
      note: `${num} / 10 CGPA converted linearly (${num} × 10 = ${norm}%)`,
    };
  }

  if (gradingScale === 'CGPA_4') {
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 4) {
      throw new HttpError(400, 'Marks on a 4-point GPA scale must be between 0 and 4.');
    }
    const norm = Math.round((num / 4) * 10000) / 100;
    return {
      normalized: norm,
      cleanRaw: String(num),
      note: `${num} / 4.0 GPA converted linearly (${num} × 25 = ${norm}%)`,
    };
  }

  if (gradingScale === 'PERCENTAGE') {
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      throw new HttpError(400, 'Percentage marks must be between 0 and 100.');
    }
    const norm = Math.round(num * 100) / 100;
    return {
      normalized: norm,
      cleanRaw: String(num),
      note: `Direct percentage (${norm}%) on 0–100 scale`,
    };
  }

  if (gradingScale === 'LETTER_GRADE') {
    const upper = trimmed.toUpperCase();
    if (!(upper in LETTER_GRADE_MAP)) {
      throw new HttpError(400, 'Letter grade must be one of O, A+, A, B+, B, C, P, F.');
    }
    const norm = LETTER_GRADE_MAP[upper];
    return {
      normalized: norm,
      cleanRaw: upper,
      note: `Letter grade ${upper} mapped via documented conversion (${norm}%)`,
    };
  }

  throw new HttpError(400, `Unsupported grading scale: ${gradingScale}`);
}

export async function buildStudentSnapshot(userId, sessionId = null) {
  const [profile] = await query('SELECT * FROM student_profiles WHERE user_id = ? LIMIT 1', [userId]);

  const profileAnswerRows = await query(
    'SELECT id, question_key, value_json FROM profile_answers WHERE user_id = ?',
    [userId]
  );
  const profileAnswerIds = {};
  const profileAnswerValues = {};
  for (const row of profileAnswerRows) {
    profileAnswerIds[row.question_key] = `profile_answer:${row.id}`;
    profileAnswerValues[row.question_key] = safeJsonParse(row.value_json, null);
  }

  const skillRows = await query(
    `SELECT ss.id, s.slug, ss.self_reported_level, ss.demonstrated_level, ss.evidence_source, ss.source_attempt_id
     FROM student_skills ss
     JOIN skills s ON s.id = ss.skill_id
     WHERE ss.user_id = ?`,
    [userId]
  );

  const demonstrated_skills = {};
  const self_reported_skills = {};
  for (const row of skillRows) {
    if (row.demonstrated_level !== null && row.demonstrated_level !== undefined) {
      demonstrated_skills[row.slug] = {
        level: Number(row.demonstrated_level),
        evidence_source: row.evidence_source || 'Technical skills check',
        record_id: `student_skill:${row.id}`,
        attempt_id: row.source_attempt_id ? `attempt:${row.source_attempt_id}` : null,
      };
    }
    if (row.self_reported_level !== null && row.self_reported_level !== undefined) {
      self_reported_skills[row.slug] = {
        level: Number(row.self_reported_level),
        record_id: profileAnswerIds.self_skills || `student_skill:${row.id}`,
      };
    }
  }

  const profileSelf = safeJsonParse(profile?.self_reported_skills_json, {});
  for (const [slug, val] of Object.entries(profileSelf || {})) {
    if (val !== null && val !== undefined && !(slug in self_reported_skills)) {
      self_reported_skills[slug] = {
        level: Number(val),
        record_id: profileAnswerIds.self_skills || `profile:self_skill:${slug}`,
      };
    }
  }

  // Latest submitted attempt per assessment (supports separate numerical-reasoning + logical-verbal-reasoning + interests)
  const submittedAttempts = await query(
    `SELECT aa.id, a.slug AS assessment_slug, a.assessment_type, aa.domain_scores_json, aa.submitted_at
     FROM assessment_attempts aa
     JOIN assessments a ON a.id = aa.assessment_id
     WHERE aa.user_id = ? AND aa.status = 'submitted'
     ORDER BY aa.submitted_at DESC, aa.id DESC`,
    [userId]
  );

  const latestByAssessmentSlug = new Map();
  for (const row of submittedAttempts) {
    if (!latestByAssessmentSlug.has(row.assessment_slug)) {
      latestByAssessmentSlug.set(row.assessment_slug, row);
    }
  }

  const aptitude_scores = {};
  let chart_observation = null;

  for (const row of latestByAssessmentSlug.values()) {
    if (row.assessment_type !== 'aptitude') continue;
    const domains = safeJsonParse(row.domain_scores_json, {});
    const ansRows = await query(
      `SELECT ans.id AS answer_id, q.domain_or_tag, q.item_group, ans.is_correct
       FROM attempt_answers ans
       JOIN questions q ON q.id = ans.question_id
       WHERE ans.attempt_id = ?`,
      [row.id]
    );

    const domainCounts = new Map();
    const chartAnswers = [];
    let chartCorrect = 0;

    for (const a of ansRows) {
      if (!domainCounts.has(a.domain_or_tag)) domainCounts.set(a.domain_or_tag, { correct: 0, total: 0 });
      const dc = domainCounts.get(a.domain_or_tag);
      dc.total += 1;
      if (a.is_correct) dc.correct += 1;

      if (a.item_group === 'chart') {
        chartAnswers.push(`answer:${a.answer_id}`);
        if (a.is_correct) chartCorrect += 1;
      }
    }

    if (chartAnswers.length > 0 && !chart_observation) {
      chart_observation = {
        correct_count: chartCorrect,
        total_count: chartAnswers.length,
        attempt_id: `attempt:${row.id}`,
        answer_ids: chartAnswers,
      };
    }

    for (const [dom, score] of Object.entries(domains)) {
      if (dom === 'chart_correct' || dom === 'chart_total') continue;
      if (typeof score !== 'number') continue;
      if (!(dom in aptitude_scores)) {
        const dc = domainCounts.get(dom);
        aptitude_scores[dom] = {
          score,
          attempt_id: `attempt:${row.id}`,
          correct_count: dc ? dc.correct : null,
          total_count: dc ? dc.total : null,
        };
      }
    }
  }

  // Interests from submitted interest check + any inline single interest profile_answers
  const interest_ratings = {};
  const intAttempt = latestByAssessmentSlug.get('interests');
  if (intAttempt) {
    const intAnsRows = await query(
      `SELECT ans.id AS answer_id, q.domain_or_tag, ans.numeric_value
       FROM attempt_answers ans
       JOIN questions q ON q.id = ans.question_id
       WHERE ans.attempt_id = ? AND ans.numeric_value IS NOT NULL`,
      [intAttempt.id]
    );
    for (const a of intAnsRows) {
      interest_ratings[a.domain_or_tag] = {
        rating: Number(a.numeric_value),
        record_id: `answer:${a.answer_id}`,
        source_label: 'Interest check',
      };
    }
  }

  // Merge single inline interest responses saved via "Ask the next useful question"
  for (const row of profileAnswerRows) {
    if (row.question_key.startsWith('interest:')) {
      const tag = row.question_key.slice('interest:'.length);
      const val = safeJsonParse(row.value_json, null);
      if (val !== null && val !== undefined && typeof val.rating === 'number' && !(tag in interest_ratings)) {
        interest_ratings[tag] = {
          rating: Number(val.rating),
          record_id: `profile_answer:${row.id}`,
          source_label: 'Quick interest answer',
        };
      }
    }
  }

  // Enjoy activity answer from onboarding ("What do you enjoy doing?")
  const enjoyVal = profileAnswerValues.enjoy_activity || null;
  const enjoy_activity_key = enjoyVal?.key || null;
  const enjoy_activity_label = enjoyVal?.label || null;
  if (enjoy_activity_key && !(enjoy_activity_key in interest_ratings)) {
    interest_ratings[enjoy_activity_key] = {
      rating: 5,
      record_id: profileAnswerIds.enjoy_activity,
      source_label: 'Profile answer',
    };
  }

  // Session-scoped skipped questions
  let skipped_candidate_ids = [];
  if (sessionId) {
    const skipRows = await query(
      'SELECT candidate_id FROM question_skips WHERE user_id = ? AND session_id = ?',
      [userId, sessionId]
    );
    skipped_candidate_ids = skipRows.map((r) => r.candidate_id);
  }

  // Active "Not interested" feedback
  const hiddenRows = await query(
    "SELECT career_slug FROM career_feedback WHERE user_id = ? AND feedback_type = 'not_interested' AND is_active = 1",
    [userId]
  );
  const hidden_career_slugs = hiddenRows.map((r) => r.career_slug);

  // Available skill reassessments
  const reassessRows = await query(
    'SELECT slug, target_skill_slug FROM assessments WHERE is_active = 1 AND target_skill_slug IS NOT NULL'
  );
  const available_reassessments = {};
  for (const r of reassessRows) {
    available_reassessments[r.target_skill_slug] = r.slug;
  }

  const academicScale = profile?.grading_scale || 'NOT_ASSESSED';
  const normInfo =
    academicScale !== 'NOT_ASSESSED' && profile?.academic_score_raw
      ? normalizeAcademicScore(academicScale, profile.academic_score_raw)
      : { normalized: null, note: null, cleanRaw: null };

  return {
    anonymous_student_id: `student-${userId}`,
    demonstrated_skills,
    self_reported_skills,
    aptitude_scores,
    chart_observation,
    interest_ratings,
    preferred_subjects: safeJsonParse(profile?.preferred_subjects_json, []),
    goal_tags: safeJsonParse(profile?.career_goals_json, []),
    academic_performance: {
      grading_scale: academicScale,
      raw_score: profile?.academic_score_raw || null,
      normalized_score:
        profile?.academic_score_normalized !== null && profile?.academic_score_normalized !== undefined
          ? Number(profile.academic_score_normalized)
          : normInfo.normalized,
      conversion_note: normInfo.note,
      record_id: profileAnswerIds.academics || null,
    },
    enjoy_activity_key,
    enjoy_activity_label,
    profile_answer_ids: profileAnswerIds,
    skipped_candidate_ids,
    hidden_career_slugs,
    available_reassessments,
  };
}

export async function loadCatalogAndConfig() {
  const careersRows = await query('SELECT * FROM careers WHERE is_active = 1 ORDER BY id ASC');
  const targetsRows = await query(
    `SELECT cst.career_id, s.slug AS skill_slug, s.name AS skill_name, cst.target_level, cst.importance_weight
     FROM career_skill_targets cst
     JOIN skills s ON s.id = cst.skill_id
     ORDER BY cst.importance_weight DESC, s.slug ASC`
  );
  const resourcesRows = await query(
    'SELECT * FROM learning_resources ORDER BY is_offline_local DESC, effort_minutes ASC, id ASC'
  );
  const reassessRows = await query(
    'SELECT slug, target_skill_slug FROM assessments WHERE is_active = 1 AND target_skill_slug IS NOT NULL'
  );
  const reassessBySkill = new Map(reassessRows.map((r) => [r.target_skill_slug, r.slug]));

  const resourceBySkill = new Map();
  for (const r of resourcesRows) {
    if (!resourceBySkill.has(r.skill_slug)) {
      resourceBySkill.set(r.skill_slug, {
        id: Number(r.id),
        slug: r.slug,
        title: r.title,
        effort_minutes: Number(r.effort_minutes),
        resource_type: r.resource_type,
        reassessment_slug: reassessBySkill.get(r.skill_slug) || null,
        is_offline_local: Boolean(r.is_offline_local),
      });
    }
  }

  const targetsByCareer = new Map();
  for (const t of targetsRows) {
    if (!targetsByCareer.has(t.career_id)) targetsByCareer.set(t.career_id, []);
    targetsByCareer.get(t.career_id).push({
      skill_slug: t.skill_slug,
      skill_name: t.skill_name,
      target_level: Number(t.target_level),
      importance_weight: Number(t.importance_weight),
    });
  }

  const careers = careersRows.map((c) => {
    const reqSkills = targetsByCareer.get(c.id) || [];
    const suggested_activities = {};
    for (const sk of reqSkills) {
      const act = resourceBySkill.get(sk.skill_slug);
      if (act) suggested_activities[sk.skill_slug] = act;
    }
    return {
      id: Number(c.id),
      slug: c.slug,
      title: c.title,
      short_tagline: c.short_tagline,
      description: c.description,
      everyday_work: safeJsonParse(c.everyday_work_json, []),
      preference_phrase: c.preference_phrase || null,
      strongest_signal_copy: c.strongest_signal_copy,
      required_skills: reqSkills,
      aptitude_weights: safeJsonParse(c.aptitude_weights_json, {}),
      interest_tags: safeJsonParse(c.interest_tags_json, []),
      preferred_subjects: safeJsonParse(c.preferred_subjects_json, []),
      goal_tags: safeJsonParse(c.goal_tags_json, []),
      suggested_activities,
      catalog_version: Number(c.catalog_version || 1),
    };
  });

  const [cfg] = await query(
    'SELECT * FROM scoring_configs WHERE is_current = 1 ORDER BY id DESC LIMIT 1'
  );

  const scoring_config = cfg
    ? {
        version: Number(cfg.version || 1),
        weights: safeJsonParse(cfg.weights_json, {
          skills: 0.4,
          aptitude: 0.25,
          interests: 0.2,
          subjects_goals: 0.15,
        }),
        min_factors: Number(cfg.min_factors || 3),
        min_coverage: Number(cfg.min_coverage || 0.7),
        requested_method: cfg.active_method || 'catalog_baseline',
        catalog_version: Math.max(...careers.map((c) => c.catalog_version), 1),
      }
    : {
        version: 1,
        weights: { skills: 0.4, aptitude: 0.25, interests: 0.2, subjects_goals: 0.15 },
        min_factors: 3,
        min_coverage: 0.7,
        requested_method: 'catalog_baseline',
        catalog_version: 1,
      };

  return { careers, scoring_config };
}

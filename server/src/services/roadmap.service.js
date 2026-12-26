import { query, pool } from '../config/db.js';
import { getLatestOrFreshRecommendation } from './recommendation.service.js';
import { HttpError } from '../middleware/errorHandler.js';

export async function ensureRoadmapForCareer(userId, careerSlug, { setAsTarget = true } = {}) {
  const [career] = await query('SELECT * FROM careers WHERE slug = ? AND is_active = 1 LIMIT 1', [careerSlug]);
  if (!career) {
    throw new HttpError(404, `Career '${careerSlug}' not found.`);
  }

  if (setAsTarget) {
    await query('UPDATE student_profiles SET target_career_slug = ? WHERE user_id = ?', [careerSlug, userId]);
  }

  const [existing] = await query(
    'SELECT * FROM roadmaps WHERE user_id = ? AND career_slug = ? LIMIT 1',
    [userId, careerSlug]
  );

  if (existing) {
    if (setAsTarget) {
      await query("UPDATE roadmaps SET status = 'archived' WHERE user_id = ? AND id <> ?", [userId, existing.id]);
      await query("UPDATE roadmaps SET status = 'active' WHERE id = ?", [existing.id]);
    }
    return getRoadmapById(userId, existing.id);
  }

  // Compute current gaps for this career
  const rec = await getLatestOrFreshRecommendation(userId);
  const careerEval = (rec.all_evaluations || []).find((e) => e.career_slug === careerSlug);
  const gaps = careerEval?.gaps || [];

  // Fallback to all career skill targets if gaps empty
  let skillsToInclude = gaps;
  if (!skillsToInclude.length) {
    const targets = await query(
      `SELECT s.slug AS skill_slug, s.name AS skill_name, cst.target_level
       FROM career_skill_targets cst
       JOIN skills s ON s.id = cst.skill_id
       WHERE cst.career_id = ?
       ORDER BY cst.importance_weight DESC`,
      [career.id]
    );
    skillsToInclude = targets.map((t) => ({
      skill_slug: t.skill_slug,
      skill_name: t.skill_name,
      target_level: Number(t.target_level),
      demonstrated_level: null,
    }));
  }

  const resources = await query('SELECT * FROM learning_resources ORDER BY id ASC');
  const assessments = await query('SELECT slug, target_skill_slug, is_reassessment FROM assessments WHERE is_active = 1');

  const resourceBySkill = new Map();
  for (const r of resources) {
    if (!resourceBySkill.has(r.skill_slug)) resourceBySkill.set(r.skill_slug, r);
  }

  const reassessmentBySkill = new Map();
  for (const a of assessments) {
    if (a.target_skill_slug && (a.is_reassessment || !reassessmentBySkill.has(a.target_skill_slug))) {
      reassessmentBySkill.set(a.target_skill_slug, a.slug);
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (setAsTarget) {
      await conn.execute("UPDATE roadmaps SET status = 'archived' WHERE user_id = ?", [userId]);
    }
    const [rmRes] = await conn.execute(
      "INSERT INTO roadmaps (user_id, career_slug, status) VALUES (?, ?, ?)",
      [userId, careerSlug, setAsTarget ? 'active' : 'archived']
    );
    const roadmapId = rmRes.insertId;

    let order = 1;
    for (const gap of skillsToInclude) {
      const res = resourceBySkill.get(gap.skill_slug) || null;
      const reassessSlug = reassessmentBySkill.get(gap.skill_slug) || null;
      const isSqlJoins = gap.skill_slug === 'sql-joins';

      await conn.execute(
        `INSERT INTO roadmap_milestones (
          roadmap_id, sort_order, skill_slug, resource_id, reassessment_slug,
          title, instructions, prerequisites, effort_minutes, completion_condition,
          exercise_slug, current_level_at_creation, target_level
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          roadmapId,
          order++,
          gap.skill_slug,
          res ? res.id : null,
          reassessSlug,
          res ? res.title : `Build ${gap.skill_name} evidence`,
          res
            ? res.summary
            : `Practice ${gap.skill_name} and verify your skill up to level ${gap.target_level} / 4.`,
          res ? res.prerequisites : 'Basic familiarity with course fundamentals',
          res ? Number(res.effort_minutes) : 30,
          res ? res.completion_condition : `Reach level ${gap.target_level} / 4 in ${gap.skill_name}.`,
          isSqlJoins ? 'sql-joins' : null,
          gap.demonstrated_level ?? null,
          Number(gap.target_level || 3),
        ]
      );
    }

    await conn.commit();
    return getRoadmapById(userId, roadmapId);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function getRoadmapById(userId, roadmapId) {
  const [roadmap] = await query(
    `SELECT r.*, c.title AS career_title, c.short_tagline
     FROM roadmaps r
     JOIN careers c ON c.slug = r.career_slug
     WHERE r.id = ? AND r.user_id = ? LIMIT 1`,
    [roadmapId, userId]
  );
  if (!roadmap) return null;

  const milestones = await query(
    `SELECT rm.*, s.name AS skill_name,
            lr.resource_type, lr.provider, lr.url_or_path, lr.is_offline_local,
            ss.demonstrated_level AS live_demonstrated_level,
            ss.self_reported_level AS live_self_reported_level,
            mc.completed_at, mc.notes AS completion_notes
     FROM roadmap_milestones rm
     LEFT JOIN skills s ON s.slug = rm.skill_slug
     LEFT JOIN learning_resources lr ON lr.id = rm.resource_id
     LEFT JOIN student_skills ss ON ss.user_id = ? AND ss.skill_id = s.id
     LEFT JOIN milestone_completions mc ON mc.milestone_id = rm.id AND mc.user_id = ?
     WHERE rm.roadmap_id = ?
     ORDER BY rm.sort_order ASC`,
    [userId, userId, roadmap.id]
  );

  const formatted = milestones.map((m) => ({
    id: m.id,
    roadmap_id: m.roadmap_id,
    sort_order: m.sort_order,
    skill_slug: m.skill_slug,
    skill_name: m.skill_name || m.skill_slug,
    title: m.title,
    instructions: m.instructions,
    prerequisites: m.prerequisites,
    effort_minutes: Number(m.effort_minutes),
    completion_condition: m.completion_condition,
    exercise_slug: m.exercise_slug,
    reassessment_slug: m.reassessment_slug,
    resource_type: m.resource_type || 'practice',
    provider: m.provider || 'Career Atlas Workspace',
    url_or_path: m.url_or_path || null,
    is_offline_local: Boolean(m.is_offline_local),
    current_level: m.live_demonstrated_level !== null && m.live_demonstrated_level !== undefined
      ? Number(m.live_demonstrated_level)
      : null,
    self_reported_level: m.live_self_reported_level !== null && m.live_self_reported_level !== undefined
      ? Number(m.live_self_reported_level)
      : null,
    target_level: Number(m.target_level),
    is_completed: Boolean(m.completed_at),
    completed_at: m.completed_at || null,
    completion_notes: m.completion_notes || null,
  }));

  const completedCount = formatted.filter((m) => m.is_completed).length;
  const totalCount = formatted.length;
  const nextIncomplete = formatted.find((m) => !m.is_completed) || null;

  return {
    id: roadmap.id,
    career_slug: roadmap.career_slug,
    career_title: roadmap.career_title,
    short_tagline: roadmap.short_tagline,
    status: roadmap.status,
    created_at: roadmap.created_at,
    completed_count: completedCount,
    total_count: totalCount,
    progress_percent: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
    next_task: nextIncomplete,
    milestones: formatted,
  };
}

export async function getActiveRoadmap(userId) {
  const [active] = await query(
    "SELECT id FROM roadmaps WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1",
    [userId]
  );
  if (active) return getRoadmapById(userId, active.id);

  const [anyRm] = await query(
    'SELECT id FROM roadmaps WHERE user_id = ? ORDER BY id DESC LIMIT 1',
    [userId]
  );
  if (anyRm) return getRoadmapById(userId, anyRm.id);
  return null;
}

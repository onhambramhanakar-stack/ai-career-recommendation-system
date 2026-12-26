import crypto from 'node:crypto';
import { query, pool } from '../config/db.js';
import { buildStudentSnapshot, loadCatalogAndConfig, safeJsonParse } from './scoring.service.js';
import { callMlRecommend } from './mlClient.service.js';

function computeSnapshotHash(snapshot, scoringConfig, careers) {
  const hashInput = JSON.stringify({
    snapshot,
    scoringConfig,
    careerVersions: careers.map((c) => [c.slug, c.catalog_version]),
  });
  return crypto.createHash('sha256').update(hashInput).digest('hex');
}

function buildChangeSummary(prevRun, newResult, triggerReason) {
  if (!prevRun) return null;
  const prevDisplayed = safeJsonParse(prevRun.displayed_ranking_json, []);
  const prevTopSlug = prevDisplayed[0] || prevRun.top_career_slug || null;
  const newTopSlug = newResult.top_career_slug || null;

  const prevResponse = safeJsonParse(prevRun.response_json, null);
  const prevTopEval = prevResponse?.all_evaluations?.find((e) => e.career_slug === prevTopSlug);
  const newTopEval = newResult.all_evaluations?.find((e) => e.career_slug === newTopSlug);

  if (!prevTopSlug && newTopSlug && newTopEval) {
    return {
      changed: true,
      kind: 'newly_ranked',
      previous_top_slug: null,
      new_top_slug: newTopSlug,
      message: `With your latest evidence, ${newTopEval.title} is now your leading suggestion (${newTopEval.display_fit_score} out of 100).`,
    };
  }

  if (prevTopSlug && newTopSlug && prevTopSlug !== newTopSlug && newTopEval) {
    const oldTitle = prevTopEval?.title || prevTopSlug;
    return {
      changed: true,
      kind: 'leader_changed',
      previous_top_slug: prevTopSlug,
      new_top_slug: newTopSlug,
      message: `Your leading suggestion changed from ${oldTitle} to ${newTopEval.title}${triggerReason ? ` after ${triggerReason}` : ''}.`,
    };
  }

  if (prevTopSlug && newTopSlug && prevTopSlug === newTopSlug && prevTopEval && newTopEval) {
    const oldScore = prevTopEval.display_fit_score;
    const newScore = newTopEval.display_fit_score;
    if (oldScore !== newScore) {
      return {
        changed: true,
        kind: 'score_updated',
        previous_top_slug: prevTopSlug,
        new_top_slug: newTopSlug,
        previous_score: oldScore,
        new_score: newScore,
        message: `${newTopEval.title} stayed your leading suggestion and moved from ${oldScore} to ${newScore} out of 100${triggerReason ? ` after ${triggerReason}` : ''}.`,
      };
    }
    if (triggerReason) {
      return {
        changed: false,
        kind: 'unchanged',
        previous_top_slug: prevTopSlug,
        new_top_slug: newTopSlug,
        message: `${newTopEval.title} stayed your leading suggestion (${newScore} out of 100) after ${triggerReason}.`,
      };
    }
  }
  return null;
}

export async function generateAndStoreRecommendationRun(userId, { sessionId = null, triggerReason = null } = {}) {
  const snapshot = await buildStudentSnapshot(userId, sessionId);
  const { careers, scoring_config } = await loadCatalogAndConfig();
  const snapshotHash = computeSnapshotHash(snapshot, scoring_config, careers);

  const [prevRun] = await query(
    'SELECT * FROM recommendation_runs WHERE user_id = ? ORDER BY id DESC LIMIT 1',
    [userId]
  );

  const mlResult = await callMlRecommend({
    student_snapshot: snapshot,
    careers,
    scoring_config,
  });

  const changeSummary = buildChangeSummary(prevRun, mlResult, triggerReason);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [runRes] = await conn.execute(
      `INSERT INTO recommendation_runs (
        user_id, active_method, model_version, catalog_version, config_version,
        status, top_career_slug, snapshot_hash, recommended_action_json,
        input_snapshot_json, response_json, model_ranking_json,
        displayed_ranking_json, hidden_careers_json, tie_json, change_summary_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        mlResult.active_method,
        mlResult.model_version,
        mlResult.catalog_version,
        scoring_config.version || 1,
        mlResult.status,
        mlResult.top_career_slug || null,
        snapshotHash,
        JSON.stringify(mlResult.recommended_action || null),
        JSON.stringify(snapshot),
        JSON.stringify(mlResult),
        JSON.stringify(mlResult.model_ranking || []),
        JSON.stringify(mlResult.displayed_ranking || []),
        JSON.stringify(mlResult.hidden_career_slugs || []),
        JSON.stringify(mlResult.tie_info || null),
        JSON.stringify(changeSummary),
      ]
    );

    const runId = runRes.insertId;
    for (const item of mlResult.all_evaluations || []) {
      await conn.execute(
        `INSERT INTO recommendation_results (
          run_id, career_id, career_slug, rank_position, model_rank_position,
          hidden_by_feedback, fit_score, evidence_coverage, is_provisional,
          eligible_for_ranking, explanation_summary, factors_json, gaps_json,
          reasons_json, evidence_ids_json, suggested_activity_id, details_json, raw_evidence_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          runId,
          item.career_id ?? null,
          item.career_slug,
          item.rank_position ?? null,
          item.model_rank_position ?? null,
          item.hidden_by_feedback ? 1 : 0,
          item.fit_score ?? null,
          item.evidence_coverage ?? 0,
          item.is_provisional ? 1 : 0,
          item.eligible_for_ranking ? 1 : 0,
          item.explanation_summary || '',
          JSON.stringify(item.factors || []),
          JSON.stringify(item.gaps || []),
          JSON.stringify(item.reasons || []),
          JSON.stringify(item.evidence_record_ids || []),
          item.suggested_activity_id ?? null,
          JSON.stringify({
            what_to_practice: item.what_to_practice || [],
            quick_checks: item.quick_checks || [],
            missing_evidence: item.missing_evidence || [],
            contradictions: item.contradictions || [],
            suggested_activity: item.suggested_activity || null,
            everyday_work: item.everyday_work || [],
            preference_phrase: item.preference_phrase || null,
            observed_values: item.observed_values || {},
          }),
          JSON.stringify({
            ...(item.raw_evidence || {}),
            reason_line: item.reason_line,
            strongest_signal_copy: item.strongest_signal_copy,
            explanation_mode: item.explanation_mode,
            model_intercept: item.model_intercept ?? null,
            short_tagline: item.short_tagline,
            description: item.description,
            title: item.title,
            available_factor_count: item.available_factor_count,
          }),
        ]
      );
    }
    await conn.commit();
    return {
      run_id: runId,
      created_at: new Date().toISOString(),
      change_summary: changeSummary,
      ...mlResult,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function getLatestOrFreshRecommendation(
  userId,
  { sessionId = null, forceRefresh = false, triggerReason = null } = {}
) {
  if (!forceRefresh) {
    const snapshot = await buildStudentSnapshot(userId, sessionId);
    const { careers, scoring_config } = await loadCatalogAndConfig();
    const currentHash = computeSnapshotHash(snapshot, scoring_config, careers);

    const [latestRun] = await query(
      'SELECT * FROM recommendation_runs WHERE user_id = ? ORDER BY id DESC LIMIT 1',
      [userId]
    );

    if (
      latestRun &&
      latestRun.snapshot_hash === currentHash &&
      latestRun.response_json &&
      scoring_config.requested_method === latestRun.active_method
    ) {
      const parsed = safeJsonParse(latestRun.response_json, null);
      if (parsed) {
        return {
          run_id: latestRun.id,
          created_at: latestRun.created_at,
          change_summary: safeJsonParse(latestRun.change_summary_json, null),
          ...parsed,
        };
      }
    }
  }

  return generateAndStoreRecommendationRun(userId, { sessionId, triggerReason });
}

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import request from 'supertest';

import app from '../src/app.js';
import { pool, query } from '../src/config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ML_DIR = path.resolve(__dirname, '../../ml-service');
const PYTHON_BIN = path.join(
  ML_DIR,
  process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
);

let mlProc = null;
let startedMlHere = false;

async function waitForMlReady(url = 'http://127.0.0.1:8000/health', timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

describe('Career Atlas Full-Stack Guided Journey, Explainability & Security Tests', () => {
  before(async () => {
    const alreadyUp = await waitForMlReady('http://127.0.0.1:8000/health', 1000);
    if (!alreadyUp) {
      startedMlHere = true;
      mlProc = spawn(
        PYTHON_BIN,
        ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000'],
        { cwd: ML_DIR, stdio: 'ignore' }
      );
      const ok = await waitForMlReady('http://127.0.0.1:8000/health', 15000);
      assert.equal(ok, true, 'FastAPI ML service failed to start for integration tests');
    }
  });

  after(async () => {
    await query("DELETE FROM users WHERE email LIKE 'test-%@careeratlas.edu'");
    await query(
      "UPDATE career_feedback SET is_active = 0 WHERE user_id = (SELECT id FROM users WHERE email = 'aditi@careeratlas.edu' LIMIT 1)"
    );
    if (startedMlHere && mlProc) {
      mlProc.kill();
    }
    await pool.end();
  });

  it('1. Fresh student registers, sees new_student Home, saves partial profile, resumes numerical check, skips question', async () => {
    const uniqueEmail = `test-${Date.now()}@careeratlas.edu`;
    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        full_name: 'Test Fresh Student',
        email: uniqueEmail,
        password: 'Password@123',
        program: 'BSc Computer Science',
      });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.role, 'student');
    const token = reg.body.token;

    // Fresh Home state
    const home1 = await request(app)
      .get('/api/recommendations/home')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(home1.status, 200);
    assert.equal(home1.body.home_state, 'new_student');

    // Answer step 1 via one-question endpoint
    const ans1 = await request(app)
      .post('/api/profile/answer')
      .set('Authorization', `Bearer ${token}`)
      .send({
        question_key: 'enjoy_activity',
        value: { key: 'finding-patterns', label: 'Finding patterns in numbers' },
      });
    assert.equal(ans1.status, 200);

    // Save partial profile with explicit NOT_ASSESSED grading scale
    const profRes = await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        program: 'BSc Computer Science',
        grading_scale: 'NOT_ASSESSED',
        preferred_subjects: ['Database Management', 'Statistics'],
        draft_step: 2,
        is_profile_complete: false,
      });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.academic_score_normalized, null);

    // Start numerical-reasoning assessment (5 chart questions + 5 separate items; no answer key exposed)
    const start1 = await request(app)
      .post('/api/assessments/numerical-reasoning/start')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(start1.status, 200);
    assert.equal(start1.body.questions.length, 10);
    assert.equal(start1.body.questions.filter((q) => q.item_group === 'chart').length, 5);
    assert.ok(start1.body.questions[0].stimulus?.bars?.length > 0);
    assert.equal(start1.body.questions[0].correct_option_key, undefined);

    const firstQ = start1.body.questions[0];
    await request(app)
      .put(`/api/assessments/attempts/${start1.body.attempt.id}/answers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ answers: [{ question_id: firstQ.id, selected_option_key: 'b' }] });

    // Resume assessment and confirm saved draft persists
    const resume = await request(app)
      .post('/api/assessments/numerical-reasoning/start')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(resume.body.attempt.id, start1.body.attempt.id);
    assert.equal(resume.body.saved_answers.length, 1);

    // Unfinished session Home state + skip next question for this session
    const home2 = await request(app)
      .get('/api/recommendations/home')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(home2.body.home_state, 'unfinished_session');
    assert.equal(home2.body.in_progress_assessment.slug, 'numerical-reasoning');

    const firstCandidateId = home2.body.next_question?.candidate_id;
    assert.ok(firstCandidateId);
    const skipRes = await request(app)
      .post('/api/recommendations/skip-question')
      .set('Authorization', `Bearer ${token}`)
      .send({ candidate_id: firstCandidateId });
    assert.equal(skipRes.status, 200);
    assert.notEqual(skipRes.body.next_question?.candidate_id, firstCandidateId);
  });

  it('2. Aditi K. gets 82/100 Data Analyst, traceable 4-of-5 chart reason, contradiction, and Not interested + Undo', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aditi@careeratlas.edu', password: 'Student@123' });
    assert.equal(login.status, 200);
    const token = login.body.token;

    // Home state for matched student without saved plan -> suggested_career
    const home = await request(app)
      .get('/api/recommendations/home')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(home.status, 200);
    assert.equal(home.body.home_state, 'suggested_career');
    assert.equal(home.body.top_suggestion.title, 'Data Analyst');
    assert.equal(
      home.body.top_suggestion.short_tagline,
      'Find patterns in data and explain what they mean.'
    );
    assert.equal(
      home.body.top_suggestion.reason_line,
      'You said you like finding patterns. You also answered 4 of 5 chart questions correctly.'
    );

    const rec = await request(app)
      .get('/api/recommendations/current?refresh=1')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(rec.status, 200);
    assert.equal(rec.body.active_method, 'catalog_baseline');
    const [first, second, third] = rec.body.ranked_matches;
    assert.equal(first.career_slug, 'data-analyst');
    assert.equal(first.display_fit_score, 82);
    assert.equal(second.career_slug, 'business-analyst');
    assert.equal(second.display_fit_score, 77);
    assert.equal(third.career_slug, 'frontend-developer');
    assert.equal(third.display_fit_score, 74);

    // Traceability: every explanation sentence links back to real DB records
    assert.ok(first.career_id > 0);
    assert.ok(first.suggested_activity_id > 0);
    assert.equal(first.suggested_activity.title, 'Join two college datasets');
    assert.equal(first.suggested_activity.effort_minutes, 25);
    assert.ok(first.reasons[0].evidence_ids.some((id) => id.startsWith('answer:')));
    assert.ok(first.reasons[1].evidence_ids.some((id) => id.startsWith('attempt:')));

    // Contradiction detection: self-reported 2/4 vs measured 1/4 on SQL joins
    assert.equal(first.contradictions.length, 1);
    assert.equal(first.contradictions[0].skill_slug, 'sql-joins');
    assert.equal(first.contradictions[0].self_reported_level, 2);
    assert.equal(first.contradictions[0].demonstrated_level, 1);

    // Separate What to practice vs Try a quick check
    assert.deepEqual(first.what_to_practice.map((g) => g.skill_slug), ['sql-joins']);
    assert.deepEqual(first.quick_checks.map((g) => g.skill_slug), ['data-storytelling']);

    // "Not interested" updates displayed ranking immediately while preserving model_ranking
    const hideRes = await request(app)
      .post('/api/recommendations/not-interested')
      .set('Authorization', `Bearer ${token}`)
      .send({ career_slug: 'data-analyst' });
    assert.equal(hideRes.status, 200);
    assert.equal(hideRes.body.recommendations.model_ranking[0], 'data-analyst');
    assert.equal(hideRes.body.recommendations.displayed_ranking[0], 'business-analyst');

    // Undo restores Data Analyst immediately
    const undoRes = await request(app)
      .post('/api/recommendations/undo-not-interested')
      .set('Authorization', `Bearer ${token}`)
      .send({ career_slug: 'data-analyst' });
    assert.equal(undoRes.status, 200);
    assert.equal(undoRes.body.recommendations.displayed_ranking[0], 'data-analyst');
  });

  it('3. Returning student Kavya M. sees active_plan Home; journey student verifies SQL check, idempotency, zero vs missing & reassessment', async () => {
    const kavyaLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'kavya@careeratlas.edu', password: 'Student@123' });
    const kavyaHome = await request(app)
      .get('/api/recommendations/home')
      .set('Authorization', `Bearer ${kavyaLogin.body.token}`);
    assert.equal(kavyaHome.status, 200);
    assert.equal(kavyaHome.body.home_state, 'active_plan');
    assert.equal(kavyaHome.body.roadmap.next_task.title, 'Join two college datasets');

    // Register isolated journey student
    const email = `test-journey-${Date.now()}@careeratlas.edu`;
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Journey Tester', email, password: 'Password@123', program: 'MCA' });
    const token = reg.body.token;

    // Choose #2 alternative directly, then switch to Data Analyst
    const chooseBa = await request(app)
      .post('/api/recommendations/choose')
      .set('Authorization', `Bearer ${token}`)
      .send({ career_slug: 'business-analyst' });
    assert.equal(chooseBa.body.roadmap.career_slug, 'business-analyst');

    const chooseDa = await request(app)
      .post('/api/recommendations/choose')
      .set('Authorization', `Bearer ${token}`)
      .send({ career_slug: 'data-analyst' });
    const firstMilestone = chooseDa.body.roadmap.milestones[0];

    // Offline CSV download + SQL check
    const csvDept = await request(app)
      .get('/api/roadmaps/exercises/sql-joins/files/departments.csv')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(csvDept.status, 200);
    assert.match(csvDept.text, /BA Economics/);

    const goodSql = await request(app)
      .post('/api/roadmaps/exercises/sql-joins/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sql: 'SELECT d.department_id, d.department_name, COUNT(s.student_id) AS enrolled FROM departments d LEFT JOIN students s ON d.department_id = s.department_id GROUP BY d.department_id, d.department_name',
      });
    assert.equal(goodSql.body.passed, true);
    assert.equal(goodSql.body.rows.length, 5);
    assert.equal(goodSql.body.rows.find((r) => r.department_name === 'BA Economics').enrolled_students, 0);

    // Idempotent completion (twice -> completed_count stays 1)
    const c1 = await request(app)
      .post(`/api/roadmaps/milestones/${firstMilestone.id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotency_key: 'idem-1' });
    assert.equal(c1.body.already_completed, false);
    assert.equal(c1.body.roadmap.completed_count, 1);

    const c2 = await request(app)
      .post(`/api/roadmaps/milestones/${firstMilestone.id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotency_key: 'idem-1' });
    assert.equal(c2.body.already_completed, true);
    assert.equal(c2.body.roadmap.completed_count, 1);

    // Explicit zero vs missing interest evidence
    await request(app)
      .post('/api/profile/answer')
      .set('Authorization', `Bearer ${token}`)
      .send({ question_key: 'interest:finding-patterns', value: { rating: 0 } });
    const zeroRec = await request(app)
      .get('/api/recommendations/current?refresh=1')
      .set('Authorization', `Bearer ${token}`);
    const daEval = zeroRec.body.all_evaluations.find((e) => e.career_slug === 'data-analyst');
    const intFactor = daEval.factors.find((f) => f.key === 'interests');
    assert.equal(intFactor.observed, true);
    assert.equal(intFactor.score, 0);

    // Technical skills followed by SQL joins reassessment updates demonstrated level and records delta
    const techStart = await request(app)
      .post('/api/assessments/technical-skills/start')
      .set('Authorization', `Bearer ${token}`);
    const techAns = techStart.body.questions.map((q) => ({
      question_id: q.id,
      selected_option_key: q.sort_order === 7 || q.sort_order === 8 ? 'a' : 'b',
    }));
    await request(app)
      .post(`/api/assessments/attempts/${techStart.body.attempt.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotency_key: 'tech-1', answers: techAns });

    const reStart = await request(app)
      .post('/api/assessments/sql-joins-reassessment/start')
      .set('Authorization', `Bearer ${token}`);
    const keyByOrder = { 1: 'b', 2: 'c', 3: 'a', 4: 'b' };
    const sub1 = await request(app)
      .post(`/api/assessments/attempts/${reStart.body.attempt.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotency_key: 're-1',
        answers: reStart.body.questions.map((q) => ({
          question_id: q.id,
          selected_option_key: keyByOrder[q.sort_order],
        })),
      });
    assert.equal(sub1.body.already_submitted, false);
    assert.equal(sub1.body.skill_updates[0].demonstrated_level, 4);

    // Duplicate submission is idempotent
    const sub2 = await request(app)
      .post(`/api/assessments/attempts/${reStart.body.attempt.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotency_key: 're-1' });
    assert.equal(sub2.body.already_submitted, true);

    const prog = await request(app)
      .get('/api/progress')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(prog.body.completed_activities.length, 1);
    const sqlDelta = prog.body.deltas.find((d) => d.label === 'sql joins');
    assert.ok(sqlDelta && sqlDelta.delta > 0);
  });

  it('4. Student isolation, admin role protection, learned mode and artifact-removal fallback', async () => {
    const rohanLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rohan@careeratlas.edu', password: 'Student@123' });
    const rohanToken = rohanLogin.body.token;

    const aditiAttempts = await query(
      "SELECT aa.id FROM assessment_attempts aa JOIN users u ON u.id = aa.user_id WHERE u.email = 'aditi@careeratlas.edu' LIMIT 1"
    );
    const snoop = await request(app)
      .get(`/api/assessments/attempts/${aditiAttempts[0].id}`)
      .set('Authorization', `Bearer ${rohanToken}`);
    assert.equal(snoop.status, 403);

    const adminDenied = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${rohanToken}`);
    assert.equal(adminDenied.status, 403);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@careeratlas.edu', password: 'Admin@123' });
    const adminToken = adminLogin.body.token;

    await request(app)
      .put('/api/admin/scoring-config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        active_method: 'learned_demo',
        min_factors: 3,
        min_coverage: 0.7,
        weights: { skills: 0.4, aptitude: 0.25, interests: 0.2, subjects_goals: 0.15 },
      });

    const aditiLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aditi@careeratlas.edu', password: 'Student@123' });
    const aditiToken = aditiLogin.body.token;

    const learnedRec = await request(app)
      .get('/api/recommendations/current?refresh=1')
      .set('Authorization', `Bearer ${aditiToken}`);
    assert.equal(learnedRec.body.active_method, 'learned_demo');
    assert.ok('log_odds_contribution' in learnedRec.body.ranked_matches[0].factors[0]);

    const artifactFile = path.join(ML_DIR, 'artifacts/model_artifact.joblib');
    const backupFile = path.join(ML_DIR, 'artifacts/model_artifact.joblib.bak');
    await fs.rename(artifactFile, backupFile);
    try {
      const fallbackRec = await request(app)
        .get('/api/recommendations/current?refresh=1')
        .set('Authorization', `Bearer ${aditiToken}`);
      assert.equal(fallbackRec.body.active_method, 'catalog_baseline');
      assert.equal(fallbackRec.body.fallback_triggered, true);
      assert.equal(fallbackRec.body.ranked_matches[0].display_fit_score, 82);
    } finally {
      await fs.rename(backupFile, artifactFile);
      await request(app)
        .put('/api/admin/scoring-config')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          active_method: 'catalog_baseline',
          min_factors: 3,
          min_coverage: 0.7,
          weights: { skills: 0.4, aptitude: 0.25, interests: 0.2, subjects_goals: 0.15 },
        });
    }
  });

  it('5. Practice studio checklists, idempotent sample completion, Student Guide toggle, quick guide download, and graded explanations', async () => {
    const email = `test-studio-${Date.now()}@careeratlas.edu`;
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Studio Student', email, password: 'Password@123', program: 'BCA' });
    assert.equal(reg.status, 201);
    const token = reg.body.token;

    // Project checklist saves and persists
    const saveChk = await request(app)
      .put('/api/practice/projects/college-enrollment-dashboard/checklist')
      .set('Authorization', `Bearer ${token}`)
      .send({ checked_items: ['ced-1', 'ced-2', 'ced-1'] });
    assert.equal(saveChk.status, 200);
    assert.deepEqual(saveChk.body.checked_items, ['ced-1', 'ced-2']);

    // Sample practice completion is idempotent
    const sp1 = await request(app)
      .post('/api/practice/sample-complete')
      .set('Authorization', `Bearer ${token}`)
      .send({ practice_slug: 'sql-joins-sample' });
    assert.equal(sp1.status, 200);
    assert.equal(sp1.body.already_completed, false);

    const sp2 = await request(app)
      .post('/api/practice/sample-complete')
      .set('Authorization', `Bearer ${token}`)
      .send({ practice_slug: 'sql-joins-sample' });
    assert.equal(sp2.status, 200);
    assert.equal(sp2.body.already_completed, true);

    // Student Guide hide/show preference persists
    const hideG = await request(app)
      .put('/api/practice/guide-preference')
      .set('Authorization', `Bearer ${token}`)
      .send({ hidden: true });
    assert.equal(hideG.status, 200);
    assert.equal(hideG.body.guide_hidden, true);

    const st = await request(app)
      .get('/api/practice/state')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(st.status, 200);
    assert.deepEqual(st.body.checklists['college-enrollment-dashboard'], ['ced-1', 'ced-2']);
    assert.ok(st.body.completed_samples['sql-joins-sample']);
    assert.equal(st.body.guide_hidden, true);

    // Offline SQL Joins quick guide download works
    const guideRes = await request(app)
      .get('/api/roadmaps/exercises/sql-joins/files/sql-joins-quick-guide.md')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(guideRes.status, 200);
    assert.match(guideRes.text, /LEFT JOIN/i);

    // Graded assessment returns plain-English answer_review on submit AND when reviewing attempt later
    const startSql = await request(app)
      .post('/api/assessments/sql-joins-reassessment/start')
      .set('Authorization', `Bearer ${token}`);
    const subSql = await request(app)
      .post(`/api/assessments/attempts/${startSql.body.attempt.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotency_key: 'studio-sql-1',
        answers: startSql.body.questions.map((q) => ({
          question_id: q.id,
          selected_option_key: 'b',
        })),
      });
    assert.equal(subSql.status, 200);
    assert.ok(Array.isArray(subSql.body.answer_review) && subSql.body.answer_review.length === 4);
    assert.ok(subSql.body.answer_review[0].explanation);

    const reviewGet = await request(app)
      .get(`/api/assessments/attempts/${startSql.body.attempt.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(reviewGet.status, 200);
    assert.equal(reviewGet.body.answer_review.length, 4);
  });
});

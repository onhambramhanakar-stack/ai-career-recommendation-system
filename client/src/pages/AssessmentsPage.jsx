import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

function BarChartStimulus({ stimulus }) {
  if (!stimulus || stimulus.type !== 'bar' || !stimulus.bars?.length) return null;
  const maxVal = Math.max(...stimulus.bars.map((b) => Number(b.value) || 0), 1);
  return (
    <figure className="chart-figure" aria-label={stimulus.title}>
      <figcaption className="chart-title">{stimulus.title}</figcaption>
      {stimulus.bars.map((b) => {
        const pct = Math.round(((Number(b.value) || 0) / maxVal) * 100);
        return (
          <div className="chart-bar-row" key={b.label}>
            <span>{b.label}</span>
            <div className="chart-track" aria-hidden="true">
              <div className="chart-fill" style={{ width: `${pct}%` }} />
            </div>
            <strong>
              {b.value} {stimulus.unit || ''}
            </strong>
          </div>
        );
      })}
    </figure>
  );
}

export default function AssessmentsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const headingRef = useRef(null);

  const [listLoading, setListLoading] = useState(true);
  const [assessments, setAssessments] = useState([]);
  const [pastAttempts, setPastAttempts] = useState([]);
  const [expandedAttemptId, setExpandedAttemptId] = useState(null);
  const [expandedAttemptData, setExpandedAttemptData] = useState(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const [error, setError] = useState('');

  const [runnerLoading, setRunnerLoading] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [inReview, setInReview] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);

  const loadList = async () => {
    setListLoading(true);
    setError('');
    try {
      const [data, prog] = await Promise.all([
        apiFetch('/api/assessments'),
        apiFetch('/api/progress').catch(() => ({ attempts: [] })),
      ]);
      setAssessments(data.assessments || []);
      setPastAttempts(prog?.attempts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setListLoading(false);
    }
  };

  const handleToggleAttemptReview = async (attemptId) => {
    if (expandedAttemptId === attemptId) {
      setExpandedAttemptId(null);
      setExpandedAttemptData(null);
      return;
    }
    setExpandedAttemptId(attemptId);
    setExpandedAttemptData(null);
    try {
      const detail = await apiFetch(`/api/assessments/attempts/${attemptId}`);
      setExpandedAttemptData(detail);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!slug) {
      setActiveAssessment(null);
      setSubmitResult(null);
      setInReview(false);
      return;
    }
    let cancelled = false;
    async function startOrResume() {
      setRunnerLoading(true);
      setError('');
      setSubmitResult(null);
      setInReview(false);
      setCurrentIdx(0);
      try {
        const data = await apiFetch(`/api/assessments/${slug}/start`, { method: 'POST' });
        if (cancelled) return;
        setActiveAssessment(data.assessment);
        setAttempt(data.attempt);
        setQuestions(data.questions || []);
        const map = {};
        for (const sa of data.saved_answers || []) {
          if (sa.selected_option_key !== null && sa.selected_option_key !== undefined) {
            map[sa.question_id] = sa.selected_option_key;
          }
        }
        setAnswers(map);
        setDraftSaved(Object.keys(map).length > 0);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setRunnerLoading(false);
      }
    }
    startOrResume();
    return () => {
      cancelled = true;
    };
  }, [slug, retryCounter]);

  // Move keyboard focus to new question / review / result heading on transition
  useEffect(() => {
    if (!runnerLoading && !listLoading && headingRef.current) {
      headingRef.current.focus();
    }
  }, [runnerLoading, listLoading, slug, currentIdx, inReview, submitResult]);

  const persistAnswer = async (questionId, optionKey) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
    setDraftSaved(false);
    if (!attempt) return;
    try {
      const q = questions.find((item) => item.id === questionId);
      const opt = q?.options?.find((o) => o.key === optionKey);
      await apiFetch(`/api/assessments/attempts/${attempt.id}/answers`, {
        method: 'PUT',
        body: JSON.stringify({
          answers: [
            {
              question_id: questionId,
              selected_option_key: optionKey,
              numeric_value: opt?.value !== undefined ? Number(opt.value) : null,
            },
          ],
        }),
      });
      setDraftSaved(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async () => {
    if (!attempt) return;
    setSubmitting(true);
    setError('');
    try {
      const formatted = Object.entries(answers).map(([qid, key]) => {
        const q = questions.find((item) => item.id === Number(qid));
        const opt = q?.options?.find((o) => o.key === key);
        return {
          question_id: Number(qid),
          selected_option_key: key,
          numeric_value: opt?.value !== undefined ? Number(opt.value) : null,
        };
      });
      const res = await apiFetch(`/api/assessments/attempts/${attempt.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          idempotency_key: `attempt-${attempt.id}-submit`,
          answers: formatted,
        }),
      });
      setSubmitResult(res);
      await loadList();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (slug) {
    const currentQ = questions[currentIdx];
    const totalQ = questions.length;
    const answeredCount = Object.keys(answers).length;

    return (
      <AppShell>
        <div style={{ marginBottom: 12 }}>
          <Link to="/assessments" className="text-link-action">
            ← All checks
          </Link>
        </div>

        {error && (
          <div className="notice notice-danger" role="alert">
            {error}
          </div>
        )}

        {runnerLoading ? (
          <div className="surface" role="status" aria-live="polite">
            Loading questions...
          </div>
        ) : submitResult ? (
          <section className="surface" aria-labelledby="submit-heading">
            <StatusBadge tone="mint">Submitted and saved</StatusBadge>
            <h1 id="submit-heading" ref={headingRef} tabIndex={-1} className="page-heading" style={{ marginTop: 10 }}>
              {activeAssessment?.title} complete
            </h1>

            {activeAssessment?.assessment_type === 'interest' ? (
              <p className="lead-text">
                Your preferences were saved. Interest questions express what you enjoy and have no right or wrong answer.
              </p>
            ) : (
              <div className="notice notice-mint">
                <strong>Score:</strong> {Math.round(submitResult.attempt.score_percent ?? 0)}%
                {submitResult.attempt.domain_scores?.chart_total
                  ? ` · Chart questions: ${submitResult.attempt.domain_scores.chart_correct} of ${submitResult.attempt.domain_scores.chart_total} correct`
                  : ''}
              </div>
            )}

            {submitResult.change_summary?.message && (
              <div className="notice notice-mint">
                {submitResult.change_summary.message}
              </div>
            )}

            {submitResult.skill_updates?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <h2 className="section-heading">Skills updated from this check</h2>
                <ul className="bullet-list">
                  {submitResult.skill_updates.map((su) => (
                    <li key={su.skill_slug}>
                      {su.skill_slug.replace(/-/g, ' ')}: demonstrated level {su.demonstrated_level} of 4
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {submitResult.answer_review?.length > 0 && activeAssessment?.assessment_type !== 'interest' && (
              <div style={{ marginBottom: 18 }}>
                <h2 className="section-heading">Answer explanations</h2>
                <ul className="plain-list">
                  {submitResult.answer_review.map((item, idx) => (
                    <li key={item.question_id} className="plain-list-item">
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                        <strong>
                          {idx + 1}. {item.prompt}
                        </strong>
                        <StatusBadge tone={item.is_correct ? 'mint' : 'amber'}>
                          {item.is_correct ? 'Correct' : 'Review'}
                        </StatusBadge>
                      </div>
                      <div className="muted-text" style={{ marginTop: 4 }}>
                        Your answer: {item.selected_option_label || 'Skipped'}
                        {!item.is_correct && item.correct_option_label
                          ? ` · Correct answer: ${item.correct_option_label}`
                          : ''}
                      </div>
                      {item.explanation && (
                        <p style={{ margin: '6px 0 0', fontSize: '0.94rem' }}>{item.explanation}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/explore')}
              >
                See updated career matches
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setRetryCounter((c) => c + 1)}
              >
                Retry this check
              </button>
              <Link to="/plan?view=progress" className="btn btn-outline">
                View progress in My plan
              </Link>
            </div>
          </section>
        ) : inReview ? (
          <section className="surface" aria-labelledby="review-heading">
            <h1 id="review-heading" ref={headingRef} tabIndex={-1} className="page-heading">
              Review your answers before submitting
            </h1>
            <p className="lead-text">
              {activeAssessment?.title} · Answered {answeredCount} of {totalQ} questions.
            </p>

            {activeAssessment?.assessment_type === 'interest' && (
              <div className="notice notice-mint">
                Interest responses record your preferences and have no right or wrong answer.
              </div>
            )}

            <ul className="plain-list" style={{ marginBottom: 20 }}>
              {questions.map((q, idx) => {
                const chosenKey = answers[q.id];
                const chosenOpt = q.options.find((o) => o.key === chosenKey);
                return (
                  <li key={q.id} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <strong>
                          Question {idx + 1}: {q.prompt}
                        </strong>
                        <div className="muted-text" style={{ marginTop: 4 }}>
                          {chosenOpt ? `Your answer: ${chosenOpt.label}` : 'Unanswered'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          setCurrentIdx(idx);
                          setInReview(false);
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="action-row" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setInReview(false)}
              >
                Back to questions
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Submitting...' : 'Submit answers'}
              </button>
            </div>
          </section>
        ) : currentQ ? (
          <section className="surface" aria-labelledby="question-heading">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="muted-text">
                {activeAssessment?.title} · Question {currentIdx + 1} of {totalQ}
              </span>
              <span className="muted-text" role="status">
                {draftSaved ? 'Draft saved' : 'Answers auto-save'}
              </span>
            </div>

            {currentQ.stimulus && <BarChartStimulus stimulus={currentQ.stimulus} />}

            <h1 id="question-heading" ref={headingRef} tabIndex={-1} className="page-heading" style={{ fontSize: '1.35rem' }}>
              {currentQ.prompt}
            </h1>

            <div className="choice-list" role="radiogroup" aria-label={currentQ.prompt}>
              {currentQ.options.map((opt) => {
                const selected = answers[currentQ.id] === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`choice-btn${selected ? ' selected' : ''}`}
                    onClick={() => persistAnswer(currentQ.id, opt.key)}
                  >
                    <span className="choice-dot" aria-hidden="true">
                      {selected && <span className="choice-dot-inner" />}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="action-row" style={{ justifyContent: 'space-between', marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                Previous
              </button>

              {currentIdx < totalQ - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCurrentIdx((i) => Math.min(totalQ - 1, i + 1))}
                >
                  Next question
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setInReview(true)}
                >
                  Review answers ({answeredCount} of {totalQ})
                </button>
              )}
            </div>
          </section>
        ) : null}
      </AppShell>
    );
  }

  const core = assessments.filter((a) => !a.is_reassessment);
  const quickChecks = assessments.filter((a) => a.is_reassessment);

  return (
    <AppShell>
      <h1 ref={headingRef} tabIndex={-1} className="page-heading">
        Aptitude, skills and interest checks
      </h1>
      <p className="lead-text">
        Answers save automatically as drafts so you can stop and resume later. Knowledge and aptitude items are scored on the server; interest items have no right or wrong answer.
      </p>

      {error && (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      )}

      {listLoading ? (
        <div className="surface">Loading available checks...</div>
      ) : (
        <>
          <section className="surface" aria-labelledby="core-checks-heading">
            <h2 id="core-checks-heading" className="section-heading">
              Core checks
            </h2>
            <ul className="plain-list">
              {core.map((a, idx) => (
                <li key={a.slug} className="plain-list-item">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{a.title}</strong>
                    <StatusBadge
                      tone={
                        a.status === 'submitted'
                          ? 'mint'
                          : a.status === 'in_progress'
                          ? 'amber'
                          : 'neutral'
                      }
                    >
                      {a.status === 'submitted'
                        ? 'Completed'
                        : a.status === 'in_progress'
                        ? `In progress (${a.answered_count} of ${a.question_count})`
                        : 'Not started'}
                    </StatusBadge>
                  </div>
                  <p className="muted-text" style={{ margin: '4px 0 8px' }}>
                    {a.description} · {a.question_count} questions · {a.estimated_minutes} min
                  </p>
                  <Link
                    to={`/assessments/${a.slug}`}
                    className={idx === 0 && a.status !== 'submitted' ? 'btn btn-primary' : 'btn btn-outline'}
                  >
                    {a.status === 'in_progress'
                      ? 'Continue check'
                      : a.status === 'submitted'
                      ? 'Take again'
                      : 'Start check'}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface" aria-labelledby="skill-rechecks-heading">
            <h2 id="skill-rechecks-heading" className="section-heading">
              Focused skill checks and reassessments
            </h2>
            <p className="muted-text" style={{ marginTop: 0 }}>
              Use these short checks to assess an unknown skill or verify progress after practicing a roadmap task.
            </p>
            <ul className="plain-list">
              {quickChecks.map((a) => (
                <li key={a.slug} className="plain-list-item">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <strong>{a.title}</strong>
                      <div className="muted-text">
                        {a.description} · {a.question_count} questions · {a.estimated_minutes} min
                      </div>
                    </div>
                    <Link to={`/assessments/${a.slug}`} className="btn btn-outline">
                      {a.status === 'submitted' ? 'Retake check' : 'Try a quick check'}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {pastAttempts.length > 0 && (
            <section className="surface" aria-labelledby="past-attempts-heading">
              <h2 id="past-attempts-heading" className="section-heading">
                Previous submitted attempts ({pastAttempts.length})
              </h2>
              <p className="muted-text" style={{ marginTop: 0 }}>
                Review your earlier responses and plain-English grading explanations anytime.
              </p>
              <ul className="plain-list">
                {pastAttempts.slice(0, 8).map((att) => (
                  <li key={att.id} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <strong>{att.assessment_title}</strong>
                        <div className="muted-text">
                          {att.score_percent !== null ? `Score: ${Math.round(att.score_percent)}%` : 'Preferences recorded'} ·{' '}
                          {att.submitted_at ? new Date(att.submitted_at).toLocaleString() : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => handleToggleAttemptReview(att.id)}
                      >
                        {expandedAttemptId === att.id ? 'Hide explanations' : 'Review answers'}
                      </button>
                    </div>
                    {expandedAttemptId === att.id && (
                      <div className="surface-subtle" style={{ marginTop: 10, marginBottom: 0 }}>
                        {!expandedAttemptData ? (
                          <p className="muted-text" style={{ margin: 0 }}>Loading attempt review...</p>
                        ) : expandedAttemptData.answer_review?.length ? (
                          <ul className="bullet-list" style={{ marginBottom: 0 }}>
                            {expandedAttemptData.answer_review.map((item) => (
                              <li key={item.question_id}>
                                <strong>{item.prompt}</strong>
                                <div className="muted-text">
                                  Your answer: {item.selected_option_label || 'Skipped'}
                                  {item.correct_option_label
                                    ? ` · ${item.is_correct ? 'Correct' : `Expected: ${item.correct_option_label}`}`
                                    : ''}
                                </div>
                                {item.explanation && <div>{item.explanation}</div>}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="muted-text" style={{ margin: 0 }}>Attempt recorded.</p>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}

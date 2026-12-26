import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import CareerCompassModule from '../components/modules/CareerCompassModule.jsx';

const STARTER_ACTIVITIES = [
  { key: 'finding-patterns', label: 'Finding patterns in numbers' },
  { key: 'building-interfaces', label: 'Building websites' },
  { key: 'analytical-problem-solving', label: 'Helping people solve problems' },
  { key: 'user-research', label: 'Designing clear screens' },
  { key: 'quality-verification', label: 'Testing software for bugs' },
  { key: 'marketing-campaigns', label: 'Planning and measuring campaigns' },
];

export default function HomePage() {
  const navigate = useNavigate();
  const headingRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [selectedChoice, setSelectedChoice] = useState('');
  const [busy, setBusy] = useState(false);

  const loadHome = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/recommendations/home');
      setData(res);
      setSelectedChoice('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHome();
  }, []);

  useEffect(() => {
    if (!loading && headingRef.current) {
      headingRef.current.focus();
    }
  }, [loading, data?.home_state, data?.next_question?.candidate_id]);

  const handleSaveStarter = async () => {
    if (!selectedChoice) return;
    const item = STARTER_ACTIVITIES.find((a) => a.key === selectedChoice);
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/profile/answer', {
        method: 'POST',
        body: JSON.stringify({
          question_key: 'enjoy_activity',
          value: item || { key: selectedChoice, label: selectedChoice },
        }),
      });
      navigate('/profile?step=2');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSkipQuestion = async (candidateId) => {
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/recommendations/skip-question', {
        method: 'POST',
        body: JSON.stringify({ candidate_id: candidateId }),
      });
      await loadHome();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleInlineNextQuestionAnswer = async () => {
    const q = data?.next_question;
    if (!q || !selectedChoice) return;
    setBusy(true);
    setError('');
    try {
      if (q.kind === 'profile_question') {
        const opt = q.options.find((o) => o.key === selectedChoice);
        let value = opt;
        if (q.question_key === 'known_subject_or_task') value = { subjects: [selectedChoice] };
        if (q.question_key === 'want_to_try') value = { goals: [selectedChoice] };
        await apiFetch('/api/profile/answer', {
          method: 'POST',
          body: JSON.stringify({ question_key: q.question_key, value }),
        });
      } else if (q.kind === 'interest_question') {
        await apiFetch('/api/profile/answer', {
          method: 'POST',
          body: JSON.stringify({
            question_key: `interest:${q.interest_tag}`,
            value: { rating: Number(selectedChoice) },
          }),
        });
      }
      await loadHome();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUndoHidden = async (careerSlug) => {
    setBusy(true);
    try {
      await apiFetch('/api/recommendations/undo-not-interested', {
        method: 'POST',
        body: JSON.stringify({ career_slug: careerSlug }),
      });
      await loadHome();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const state = data?.home_state;
  const top = data?.top_suggestion;
  const roadmap = data?.roadmap;
  const nextTask = roadmap?.next_task;
  const inProgress = data?.in_progress_assessment;
  const nextQ = data?.next_question;
  const tie = data?.tie_info;

  return (
    <AppShell>
      <CareerCompassModule
        heroMode
        initialSlug={top?.career_slug || roadmap?.career_slug || 'data-analyst'}
      />

      {error && (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      )}

      {data?.fallback_triggered && (
        <div className="notice notice-amber" role="status">
          {data.fallback_reason}
        </div>
      )}

      {data?.change_summary?.message && state !== 'new_student' && (
        <div className="notice notice-mint" role="status">
          {data.change_summary.message}
        </div>
      )}

      {loading ? (
        <div className="surface" role="status" aria-live="polite">
          Loading your career guide...
        </div>
      ) : state === 'new_student' ? (
        /* STATE 1: Brand new student — "What do you enjoy doing?" */
        <section className="surface" aria-labelledby="home-heading">
          <h1 id="home-heading" ref={headingRef} tabIndex={-1} className="page-heading">
            What do you enjoy doing?
          </h1>
          <p className="lead-text">
            Choose one activity to begin. We will ask one short question at a time and save your answers automatically.
          </p>

          <div className="choice-list" role="radiogroup" aria-label="Activities you enjoy">
            {STARTER_ACTIVITIES.map((opt) => {
              const selected = selectedChoice === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`choice-btn${selected ? ' selected' : ''}`}
                  onClick={() => setSelectedChoice(opt.key)}
                >
                  <span className="choice-dot" aria-hidden="true">
                    {selected && <span className="choice-dot-inner" />}
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="action-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!selectedChoice || busy}
              onClick={handleSaveStarter}
            >
              {busy ? 'Saving...' : 'Save and continue'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => navigate('/profile?step=2')}
            >
              Skip for now
            </button>
          </div>

          <div style={{ marginTop: 12 }}>
            <Link to="/explore" className="text-link-action">
              Explore other careers
            </Link>
          </div>
        </section>
      ) : state === 'active_plan' && roadmap ? (
        /* STATE 4: Student saved a plan — next unfinished task first with "Continue practice" */
        <section className="surface" aria-labelledby="home-heading">
          {nextTask ? (
            <>
              <p className="muted-text" style={{ margin: '0 0 6px' }}>
                Next step in your {roadmap.career_title} plan · {nextTask.effort_minutes} min
              </p>
              <h1 id="home-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                {nextTask.title}
              </h1>
              <p className="lead-text">{nextTask.instructions}</p>

              <div className="surface-subtle">
                <strong>Completion check:</strong> {nextTask.completion_condition}
              </div>

              <div className="action-row">
                <Link to="/plan" className="btn btn-primary">
                  Continue practice
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="muted-text" style={{ margin: '0 0 6px' }}>
                {roadmap.career_title} plan
              </p>
              <h1 id="home-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                All tasks in your current plan are complete
              </h1>
              <p className="lead-text">
                Review your progress or complete a short reassessment to update your demonstrated skill levels.
              </p>
              <div className="action-row">
                <Link to="/plan?view=progress" className="btn btn-primary">
                  Review my progress
                </Link>
              </div>
            </>
          )}

          <div style={{ marginTop: 12 }}>
            <Link to="/explore" className="text-link-action">
              Explore other careers
            </Link>
          </div>
        </section>
      ) : state === 'tied_careers' && tie ? (
        /* TIED CAREERS STATE: Offer both and ask concrete preference without inventing a tie-break reason */
        <section className="surface" aria-labelledby="home-heading">
          <h1 id="home-heading" ref={headingRef} tabIndex={-1} className="page-heading">
            Two careers fit your answers equally well
          </h1>
          <p className="lead-text">{tie.explanation}</p>
          <p style={{ fontWeight: 600, marginBottom: 12 }}>{tie.preference_question}</p>

          <ul className="plain-list" style={{ marginBottom: 16 }}>
            {tie.careers.map((c) => (
              <li key={c.career_slug} className="plain-list-item">
                <div style={{ fontWeight: 700 }}>{c.title}</div>
                <p style={{ margin: '4px 0 8px' }}>{c.short_tagline}</p>
                <p className="muted-text" style={{ margin: '0 0 8px' }}>{c.reason_line}</p>
                <Link to={`/careers/${c.career_slug}`} className="text-link-action">
                  See why {c.title} fits
                </Link>
              </li>
            ))}
          </ul>

          <div className="action-row">
            <Link to={`/careers/${tie.careers[0].career_slug}`} className="btn btn-primary">
              Compare {tie.careers[0].title}
            </Link>
            <Link to="/explore" className="text-link-action">
              Explore other careers
            </Link>
          </div>
        </section>
      ) : state === 'suggested_career' && top ? (
        /* STATE 3: Enough evidence, no saved plan yet — one suggested career + "See why this fits" */
        <section className="surface" aria-labelledby="home-heading">
          <p className="muted-text" style={{ margin: '0 0 6px' }}>
            Suggested career based on your answers
          </p>
          <h1 id="home-heading" ref={headingRef} tabIndex={-1} className="page-heading">
            {top.title}
          </h1>
          <p className="lead-text">{top.short_tagline}</p>
          <p style={{ margin: '0 0 20px' }}>{top.reason_line}</p>

          <div className="action-row">
            <Link to={`/careers/${top.career_slug}`} className="btn btn-primary">
              See why this fits
            </Link>
          </div>

          <div style={{ marginTop: 12 }}>
            <Link to="/explore" className="text-link-action">
              Explore other careers
            </Link>
          </div>
        </section>
      ) : (
        /* STATE 2: Unfinished session — "Continue where you left off" */
        <section className="surface" aria-labelledby="home-heading">
          <h1 id="home-heading" ref={headingRef} tabIndex={-1} className="page-heading">
            Continue where you left off
          </h1>

          {inProgress ? (
            <>
              <p className="lead-text">
                You started {inProgress.title} ({inProgress.answered_count} of {inProgress.total_questions} questions saved).
              </p>
              <p className="muted-text" style={{ marginBottom: 16 }}>
                Finishing this check adds real measured evidence toward your career matches.
              </p>
              <div className="action-row">
                <Link to={`/assessments/${inProgress.slug}`} className="btn btn-primary">
                  Continue {inProgress.title.toLowerCase()}
                </Link>
                <Link to="/profile" className="btn btn-outline">
                  Update My profile
                </Link>
              </div>
            </>
          ) : nextQ ? (
            <>
              <p className="lead-text">{nextQ.title}</p>
              <p className="muted-text" style={{ marginBottom: 16 }}>
                {nextQ.why_it_helps}
              </p>

              {nextQ.options?.length > 0 ? (
                <>
                  <div className="choice-list" role="radiogroup" aria-label={nextQ.title}>
                    {nextQ.options.map((opt) => {
                      const selected = selectedChoice === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`choice-btn${selected ? ' selected' : ''}`}
                          onClick={() => setSelectedChoice(opt.key)}
                        >
                          <span className="choice-dot" aria-hidden="true">
                            {selected && <span className="choice-dot-inner" />}
                          </span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="action-row">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!selectedChoice || busy}
                      onClick={handleInlineNextQuestionAnswer}
                    >
                      {busy ? 'Saving...' : 'Save answer'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={busy}
                      onClick={() => handleSkipQuestion(nextQ.candidate_id)}
                    >
                      Skip for now
                    </button>
                  </div>
                </>
              ) : (
                <div className="action-row">
                  <Link to={nextQ.route} className="btn btn-primary">
                    {nextQ.title}
                  </Link>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={busy}
                    onClick={() => handleSkipQuestion(nextQ.candidate_id)}
                  >
                    Skip for now
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="lead-text">
                Answer a few profile questions or complete a short check so we have enough evidence to suggest careers.
              </p>
              <div className="action-row">
                <Link to="/assessments" className="btn btn-primary">
                  Choose a quick check
                </Link>
              </div>
            </>
          )}

          <div style={{ marginTop: 12 }}>
            <Link to="/explore" className="text-link-action">
              Explore other careers
            </Link>
          </div>
        </section>
      )}

      {data?.hidden_careers?.length > 0 && (
        <div className="surface-subtle">
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Hidden from your suggestions</div>
          <ul className="plain-list">
            {data.hidden_careers.map((hc) => (
              <li
                key={hc.career_slug}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
              >
                <span>{hc.title}</span>
                <button
                  type="button"
                  className="text-link-action"
                  disabled={busy}
                  onClick={() => handleUndoHidden(hc.career_slug)}
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AppShell>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import SkillBridgeModule, { SKILL_ASSESSMENT_MAP } from '../components/modules/SkillBridgeModule.jsx';
import { useStudentGuide } from '../context/StudentGuideContext.jsx';

export default function CareerDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const headingRef = useRef(null);
  const guide = useStudentGuide();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/recommendations/careers/${slug}`);
      setDetail(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [slug]);

  useEffect(() => {
    if (!loading && headingRef.current) {
      headingRef.current.focus();
    }
  }, [loading, slug]);

  const handleBuildOrOpenPlan = async () => {
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/recommendations/choose', {
        method: 'POST',
        body: JSON.stringify({ career_slug: slug }),
      });
      guide?.triggerPlanSavedNod(detail?.evaluation?.title || '');
      navigate('/plan');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleNotInterested = async () => {
    setBusy(true);
    setError('');
    try {
      if (detail?.evaluation?.hidden_by_feedback) {
        await apiFetch('/api/recommendations/undo-not-interested', {
          method: 'POST',
          body: JSON.stringify({ career_slug: slug }),
        });
      } else {
        await apiFetch('/api/recommendations/not-interested', {
          method: 'POST',
          body: JSON.stringify({ career_slug: slug }),
        });
      }
      await loadDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const ev = detail?.evaluation;
  const isLearnedMode = ev?.explanation_mode === 'learned_demo';
  const methodLabel = isLearnedMode
    ? `Learned logistic regression (demo · ${detail?.model_version})`
    : `Catalog matcher (${detail?.model_version})`;
  const whatToPractice = ev?.what_to_practice || [];
  const quickChecks = ev?.quick_checks || [];
  const contradictions = ev?.contradictions || [];
  const suggestedActivity = ev?.suggested_activity;
  const subjectsComponents = ev?.raw_evidence?.subjects_goals?.components || [];
  const bridgeSkills = (() => {
    const rawSkillItems = Array.isArray(ev?.raw_evidence?.skills?.skills)
      ? ev.raw_evidence.skills.skills
      : [];
    const merged = [
      ...whatToPractice,
      ...quickChecks,
      ...rawSkillItems,
    ];
    const seen = new Set();
    const out = [];
    for (const sk of merged) {
      if (!sk?.skill_slug || seen.has(sk.skill_slug)) continue;
      seen.add(sk.skill_slug);
      out.push({
        skill_slug: sk.skill_slug,
        skill_name: sk.skill_name,
        demonstrated_level: sk.demonstrated_level ?? null,
        self_reported_level: sk.self_reported_level ?? null,
        target_level: sk.target_level ?? 3,
        reassessment_slug:
          sk.recheck_assessment_slug ||
          SKILL_ASSESSMENT_MAP[sk.skill_slug] ||
          'technical-skills',
        practice_title:
          sk.skill_slug === 'sql-joins'
            ? 'Join two college datasets (25 min)'
            : `Practice ${sk.skill_name}`,
        practice_path: '/practice#module-skill-lab',
      });
    }
    return out;
  })();

  return (
    <AppShell>
      <div style={{ marginBottom: 12 }}>
        <Link to="/explore" className="text-link-action">
          ← Explore other careers
        </Link>
      </div>

      {error && (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface" role="status" aria-live="polite">
          Loading career guide...
        </div>
      ) : ev ? (
        <>
          <section className="surface" aria-labelledby="career-heading">
            <h1 id="career-heading" ref={headingRef} tabIndex={-1} className="page-heading">
              {ev.title}
            </h1>
            <p className="lead-text">{ev.short_tagline}</p>

            {/* Everyday work */}
            {ev.everyday_work?.length > 0 && (
              <>
                <h2 className="section-heading">What people do day to day</h2>
                <ul className="bullet-list">
                  {ev.everyday_work.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </>
            )}

            {/* Evidence-backed plain English reasons */}
            <h2 className="section-heading">Why this fits your answers</h2>
            {ev.reasons?.length > 0 ? (
              <ul className="bullet-list">
                {ev.reasons.slice(0, 3).map((r, i) => (
                  <li key={i}>{r.text}</li>
                ))}
              </ul>
            ) : (
              <p className="muted-text">{ev.reason_line}</p>
            )}

            {/* Contradictions between self-report and quiz results */}
            {contradictions.length > 0 && (
              <div className="notice notice-amber" role="status">
                <strong>Your profile and skills check disagree:</strong>
                <ul className="bullet-list" style={{ marginTop: 6, marginBottom: 6 }}>
                  {contradictions.map((c) => (
                    <li key={c.skill_slug}>
                      {c.message}{' '}
                      <Link to={`/assessments/${c.recheck_assessment_slug}`}>
                        Recheck {c.skill_name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Try this next — accessible directly without opening score explanation */}
            {suggestedActivity && (
              <div className="surface-subtle">
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Try this next</div>
                <div>
                  {suggestedActivity.title} · {suggestedActivity.effort_minutes} min
                </div>
              </div>
            )}

            {/* ONE filled primary action */}
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={handleBuildOrOpenPlan}
              >
                {detail.is_chosen_path
                  ? 'Open My plan'
                  : busy
                  ? 'Building My plan...'
                  : 'Save to My plan'}
              </button>

              <button
                type="button"
                className="btn btn-outline"
                disabled={busy}
                onClick={handleToggleNotInterested}
              >
                {ev.hidden_by_feedback ? 'Undo not interested' : 'Not interested'}
              </button>
            </div>
          </section>

          {bridgeSkills.length > 0 && (
            <SkillBridgeModule careerTitle={ev.title} skills={bridgeSkills} />
          )}

          {/* What to practice (known gaps) */}
          <section className="surface" aria-labelledby="practice-heading">
            <h2 id="practice-heading" className="section-heading">
              What to practice
            </h2>
            {whatToPractice.length > 0 ? (
              <ul className="plain-list">
                {whatToPractice.map((gap) => (
                  <li key={gap.skill_slug} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>{gap.skill_name}</strong>
                      <StatusBadge tone="amber">
                        Skills check: {gap.demonstrated_level} of 4 · Target {gap.target_level} of 4
                      </StatusBadge>
                    </div>
                    {gap.self_reported_level !== null && gap.self_reported_level !== undefined && (
                      <div className="muted-text" style={{ marginTop: 4 }}>
                        You said: {gap.self_reported_level} of 4 (self-reported)
                      </div>
                    )}
                    {gap.recheck_assessment_slug && (
                      <div style={{ marginTop: 6 }}>
                        <Link to={`/assessments/${gap.recheck_assessment_slug}`} className="text-link-action">
                          Take {gap.skill_name} reassessment
                        </Link>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-text" style={{ margin: 0 }}>
                No assessed skill gaps right now for {ev.title}.
              </p>
            )}
          </section>

          {/* Try a quick check (skills with no assessment yet) */}
          {quickChecks.length > 0 && (
            <section className="surface" aria-labelledby="quick-check-heading">
              <h2 id="quick-check-heading" className="section-heading">
                Try a quick check
              </h2>
              <p className="muted-text" style={{ marginTop: 0 }}>
                These required skills have no assessment yet. Checking them replaces missing evidence with real results.
              </p>
              <ul className="plain-list">
                {quickChecks.map((sk) => (
                  <li key={sk.skill_slug} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <strong>{sk.skill_name}</strong>
                        <div className="muted-text">
                          No assessment yet · Target {sk.target_level} of 4
                          {sk.self_reported_level !== null && sk.self_reported_level !== undefined
                            ? ` · You said ${sk.self_reported_level} of 4`
                            : ''}
                        </div>
                      </div>
                      <Link
                        to={`/assessments/${sk.recheck_assessment_slug || 'technical-skills'}`}
                        className="btn btn-outline"
                      >
                        Try a quick check
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Expandable technical explanation: How we chose this */}
          <details className="disclosure">
            <summary>How we chose this</summary>
            <div className="disclosure-body">
              <p style={{ marginTop: 14 }}>
                <strong>Profile fit:</strong>{' '}
                {ev.display_fit_score !== null ? `${ev.display_fit_score} out of 100` : 'Not ranked yet'}{' '}
                {ev.is_provisional ? '(provisional)' : '(complete evidence)'}
              </p>
              <p className="muted-text" style={{ marginTop: 0 }}>
                {ev.explanation_summary}
              </p>
              <p style={{ marginTop: 0 }}>
                <strong>Evidence coverage:</strong> {ev.evidence_coverage_percent}% of expected evidence observed ·{' '}
                <strong>Method:</strong> {methodLabel}
              </p>

              {isLearnedMode ? (
                <table className="guide-table">
                  <thead>
                    <tr>
                      <th>Feature</th>
                      <th>Observed input</th>
                      <th>Direction</th>
                      <th>Model contribution</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ev.factors.map((f) => (
                      <tr key={f.key}>
                        <td data-label="Feature">
                          <strong>{f.label}</strong>
                          <div className="muted-text">{f.source_label}</div>
                        </td>
                        <td data-label="Observed input">
                          {f.observed ? `${f.display_score} / 100` : 'Imputed (missing)'}
                        </td>
                        <td data-label="Direction">
                          <StatusBadge tone={f.direction === 'supports' ? 'mint' : 'amber'}>
                            {f.direction === 'supports' ? 'Supports match' : 'Lowers match'}
                          </StatusBadge>
                        </td>
                        <td data-label="Contribution">
                          {f.log_odds_contribution >= 0
                            ? `+${f.log_odds_contribution}`
                            : f.log_odds_contribution}{' '}
                          log-odds
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="guide-table">
                  <thead>
                    <tr>
                      <th>Factor and source</th>
                      <th>Factor score</th>
                      <th>Weight applied</th>
                      <th>Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ev.factors.map((f) => (
                      <tr key={f.key}>
                        <td data-label="Factor">
                          <strong>{f.label}</strong>
                          <div className="muted-text">{f.source_label}</div>
                        </td>
                        <td data-label="Factor score">
                          {f.observed ? `${f.display_score} / 100` : 'Not assessed yet'}
                        </td>
                        <td data-label="Weight">
                          {f.observed ? `${Math.round(f.effective_weight * 100)}%` : '0%'}
                        </td>
                        <td data-label="Points">
                          <strong>{f.observed ? `+${f.display_points}` : '—'}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {subjectsComponents.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>Subjects and goals components</div>
                  <ul className="bullet-list" style={{ marginBottom: 8 }}>
                    {subjectsComponents.map((comp) => (
                      <li key={comp.name}>
                        <strong>{comp.name}:</strong>{' '}
                        {comp.observed ? `${Math.round(comp.score)} / 100` : 'Not assessed'} — {comp.detail}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {ev.evidence_record_ids?.length > 0 && (
                <div className="muted-text" style={{ marginTop: 12, fontSize: '0.85rem' }}>
                  <strong>Evidence records:</strong> {ev.evidence_record_ids.join(', ')}
                </div>
              )}
            </div>
          </details>
        </>
      ) : null}
    </AppShell>
  );
}

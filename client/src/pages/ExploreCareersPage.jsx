import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import CareerCompassModule from '../components/modules/CareerCompassModule.jsx';
import InterestLensModule from '../components/modules/InterestLensModule.jsx';

export default function ExploreCareersPage() {
  const headingRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [busySlug, setBusySlug] = useState('');

  const load = async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/recommendations/current${refresh ? '?refresh=1' : ''}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(false);
  }, []);

  useEffect(() => {
    if (!loading && headingRef.current) {
      headingRef.current.focus();
    }
  }, [loading]);

  const handleNotInterested = async (slug) => {
    setBusySlug(slug);
    setError('');
    try {
      await apiFetch('/api/recommendations/not-interested', {
        method: 'POST',
        body: JSON.stringify({ career_slug: slug }),
      });
      await load(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusySlug('');
    }
  };

  const handleUndoHidden = async (slug) => {
    setBusySlug(slug);
    setError('');
    try {
      await apiFetch('/api/recommendations/undo-not-interested', {
        method: 'POST',
        body: JSON.stringify({ career_slug: slug }),
      });
      await load(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusySlug('');
    }
  };

  const handleSkipNextQuestion = async (candidateId) => {
    try {
      await apiFetch('/api/recommendations/skip-question', {
        method: 'POST',
        body: JSON.stringify({ candidate_id: candidateId }),
      });
      await load(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const ranked = data?.ranked_matches || [];
  const rankedSlugs = new Set(ranked.map((r) => r.career_slug));
  const otherRoles = (data?.all_evaluations || []).filter(
    (e) => !rankedSlugs.has(e.career_slug) && !e.hidden_by_feedback
  );
  const tie = data?.tie_info;
  const nextQ = data?.next_question;

  return (
    <AppShell>
      <h1 ref={headingRef} tabIndex={-1} className="page-heading">
        Explore careers
      </h1>
      <p className="lead-text">
        Compare up to three suggested roles, see why each fits your profile, or open any role in the catalog while gathering evidence.
      </p>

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

      {data?.change_summary?.message && (
        <div className="notice notice-mint" role="status">
          {data.change_summary.message}
        </div>
      )}

      {loading ? (
        <div className="surface" role="status" aria-live="polite">
          Checking career suggestions...
        </div>
      ) : (
        <>
          <CareerCompassModule
            careers={(data?.all_evaluations || []).map((e) => ({
              slug: e.career_slug,
              title: e.title,
              short_tagline: e.short_tagline,
            }))}
            initialSlug={ranked[0]?.career_slug || 'data-analyst'}
          />

          {/* Tied careers notice (when top 2 visible roles are within 3 points) */}
          {tie?.is_tied && (
            <section className="surface" aria-label="Tied suggestions">
              <h2 className="section-heading">Two careers are similarly supported</h2>
              <p style={{ marginTop: 0 }}>{tie.explanation}</p>
              <p style={{ fontWeight: 600, marginBottom: 12 }}>{tie.preference_question}</p>
              <div className="action-row">
                {tie.options.map((opt) => (
                  <Link
                    key={opt.career_slug}
                    to={`/careers/${opt.career_slug}`}
                    className="btn btn-outline"
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Ranked matches (up to 3) OR insufficient evidence guidance */}
          {ranked.length > 0 ? (
            <section className="surface" aria-labelledby="ranked-heading">
              <h2 id="ranked-heading" className="section-heading">
                Suggested careers for your profile
              </h2>
              <p className="muted-text" style={{ marginTop: 0 }}>
                You can choose any career to build My plan, even if it ranks second or third.
              </p>

              <ul className="plain-list">
                {ranked.map((role, idx) => (
                  <li key={role.career_slug} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: '1.15rem' }}>{role.title}</h3>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {data?.target_career_slug === role.career_slug && (
                          <StatusBadge tone="mint">In My plan</StatusBadge>
                        )}
                        <StatusBadge tone={role.is_provisional ? 'amber' : 'mint'}>
                          {role.is_provisional
                            ? `Provisional (${role.evidence_coverage_percent}% evidence)`
                            : 'Complete evidence'}
                        </StatusBadge>
                      </div>
                    </div>

                    <p style={{ margin: '6px 0 6px' }}>{role.short_tagline}</p>
                    <p className="muted-text" style={{ margin: '0 0 10px' }}>
                      {role.reason_line}
                    </p>

                    <div className="action-row" style={{ marginTop: 8 }}>
                      <Link
                        to={`/careers/${role.career_slug}`}
                        className={idx === 0 ? 'btn btn-primary' : 'btn btn-outline'}
                      >
                        See why this fits
                      </Link>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={busySlug === role.career_slug}
                        onClick={() => handleNotInterested(role.career_slug)}
                      >
                        Not interested
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section className="surface" aria-labelledby="need-evidence-heading">
              <h2 id="need-evidence-heading" className="section-heading">
                More evidence needed before ranking
              </h2>
              <p style={{ marginTop: 0 }}>
                Roles enter your ranked suggestions once at least three factors and 70% of expected evidence are recorded.
              </p>
              {nextQ ? (
                <>
                  <p className="muted-text">{nextQ.why_it_helps}</p>
                  <div className="action-row">
                    <Link to={nextQ.route} className="btn btn-primary">
                      {nextQ.title}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => handleSkipNextQuestion(nextQ.candidate_id)}
                    >
                      Skip for now
                    </button>
                  </div>
                </>
              ) : (
                <div className="action-row">
                  <Link to="/assessments" className="btn btn-primary">
                    Take a short check
                  </Link>
                </div>
              )}
            </section>
          )}

          {/* Undo banner for careers hidden via "Not interested" */}
          {data?.hidden_careers?.length > 0 && (
            <section className="surface-subtle" aria-label="Hidden careers">
              <div style={{ fontWeight: 600, marginBottom: 6 }}>
                Marked as not interested (you can undo anytime)
              </div>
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
                      disabled={busySlug === hc.career_slug}
                      onClick={() => handleUndoHidden(hc.career_slug)}
                    >
                      Undo
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* All other catalog careers — always explorable while gathering evidence */}
          {otherRoles.length > 0 && (
            <section className="surface" aria-labelledby="catalog-heading">
              <h2 id="catalog-heading" className="section-heading">
                More careers in the catalog
              </h2>
              <p className="muted-text" style={{ marginTop: 0 }}>
                Explore everyday work and skill checks for any role, even before all evidence is complete.
              </p>

              <ul className="plain-list">
                {otherRoles.map((role) => (
                  <li key={role.career_slug} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>{role.title}</strong>
                      <StatusBadge tone="neutral">
                        {role.eligible_for_ranking
                          ? `Outside top 3 (${role.evidence_coverage_percent}% evidence)`
                          : `Needs more evidence (${role.evidence_coverage_percent}% covered)`}
                      </StatusBadge>
                    </div>
                    <p style={{ margin: '4px 0 8px' }}>{role.short_tagline}</p>
                    <Link to={`/careers/${role.career_slug}`} className="text-link-action">
                      Read career details
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <InterestLensModule onInterestSaved={() => load(true)} />

          <div style={{ marginTop: 8 }}>
            <Link to="/assessments" className="text-link-action">
              Open aptitude, skills and interest checks
            </Link>
          </div>
        </>
      )}
    </AppShell>
  );
}

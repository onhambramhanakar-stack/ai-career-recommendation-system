import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch, getApiDownloadUrl } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import LearningTrailModule from '../components/modules/LearningTrailModule.jsx';
import ProgressJournalModule from '../components/modules/ProgressJournalModule.jsx';

export default function MyPlanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = searchParams.get('view') === 'progress' ? 'progress' : 'tasks';
  const [view, setView] = useState(initialView);
  const headingRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [roadmap, setRoadmap] = useState(null);
  const [roadmaps, setRoadmaps] = useState([]);
  const [progress, setProgress] = useState(null);
  const [completingId, setCompletingId] = useState(null);

  // Offline SQL join exercise state
  const [showPreview, setShowPreview] = useState(false);
  const [studentsRows, setStudentsRows] = useState([]);
  const [departmentsRows, setDepartmentsRows] = useState([]);
  const [sqlText, setSqlText] = useState(
    'SELECT d.department_id, d.department_name, COUNT(s.student_id) AS enrolled_students\nFROM departments d\nLEFT JOIN students s ON d.department_id = s.department_id\nGROUP BY d.department_id, d.department_name\nORDER BY d.department_id;'
  );
  const [sqlResult, setSqlResult] = useState(null);
  const [verifyingSql, setVerifyingSql] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [rmRes, progRes] = await Promise.all([
        apiFetch('/api/roadmaps/active'),
        apiFetch('/api/progress'),
      ]);
      setRoadmap(rmRes.roadmap);
      setRoadmaps(rmRes.roadmaps || []);
      setProgress(progRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const paramView = searchParams.get('view');
    if (paramView === 'progress') setView('progress');
    else if (paramView === 'tasks') setView('tasks');
  }, [searchParams]);

  useEffect(() => {
    if (!loading && headingRef.current) {
      headingRef.current.focus();
    }
  }, [loading, view]);

  const switchView = (next) => {
    setView(next);
    setSearchParams(next === 'progress' ? { view: 'progress' } : {});
  };

  const handleMarkComplete = async (milestoneId) => {
    setCompletingId(milestoneId);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch(`/api/roadmaps/milestones/${milestoneId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ idempotency_key: `milestone-${milestoneId}-complete` }),
      });
      setRoadmap(res.roadmap);
      const progRes = await apiFetch('/api/progress');
      setProgress(progRes);
      setNotice(
        res.already_completed
          ? 'This task was already marked complete. Your progress count stayed the same.'
          : 'Task marked complete. Take the short reassessment to update your demonstrated skill level.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setCompletingId(null);
    }
  };

  const handleTogglePreview = async () => {
    if (showPreview) {
      setShowPreview(false);
      return;
    }
    try {
      const [stu, dept] = await Promise.all([
        apiFetch('/api/roadmaps/exercises/sql-joins/files/students.csv?preview=1'),
        apiFetch('/api/roadmaps/exercises/sql-joins/files/departments.csv?preview=1'),
      ]);
      setStudentsRows(stu.rows || []);
      setDepartmentsRows(dept.rows || []);
      setShowPreview(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerifySql = async (e) => {
    e.preventDefault();
    setVerifyingSql(true);
    setError('');
    try {
      const res = await apiFetch('/api/roadmaps/exercises/sql-joins/verify', {
        method: 'POST',
        body: JSON.stringify({ sql: sqlText }),
      });
      setSqlResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifyingSql(false);
    }
  };

  const handleSwitchRoadmap = async (careerSlug) => {
    try {
      const res = await apiFetch('/api/roadmaps/build', {
        method: 'POST',
        body: JSON.stringify({ career_slug: careerSlug }),
      });
      setRoadmap(res.roadmap);
      setNotice(`Switched active plan to ${res.roadmap.career_title}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const nextTask = roadmap?.next_task;

  return (
    <AppShell>
      <h1 ref={headingRef} tabIndex={-1} className="page-heading">
        {roadmap ? `${roadmap.career_title} plan` : 'My plan'}
      </h1>
      <p className="lead-text">
        Follow one ordered step at a time, open each task’s resources, and track verified progress here.
      </p>

      {/* Tasks & Progress tabs inside My plan */}
      <div className="tab-bar" role="tablist" aria-label="Plan sections">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'tasks'}
          className={`tab-btn${view === 'tasks' ? ' active' : ''}`}
          onClick={() => switchView('tasks')}
        >
          Practice tasks
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'progress'}
          className={`tab-btn${view === 'progress' ? ' active' : ''}`}
          onClick={() => switchView('progress')}
        >
          Progress and history
        </button>
      </div>

      {error && (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="notice notice-mint" role="status">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="surface" role="status" aria-live="polite">
          Loading your plan...
        </div>
      ) : view === 'tasks' ? (
        !roadmap ? (
          <section className="surface">
            <h2 className="section-heading">You have not saved a plan yet</h2>
            <p className="muted-text">
              Explore suggested careers and choose any role to build an ordered sequence of practice tasks.
            </p>
            <div className="action-row">
              <Link to="/explore" className="btn btn-primary">
                Explore careers
              </Link>
            </div>
          </section>
        ) : (
          <>
            {roadmaps.length > 1 && (
              <div className="field-group">
                <label className="field-label" htmlFor="plan-switcher">
                  Active saved plan
                </label>
                <select
                  id="plan-switcher"
                  className="select"
                  value={roadmap.career_slug}
                  onChange={(e) => handleSwitchRoadmap(e.target.value)}
                >
                  {roadmaps.map((rm) => (
                    <option key={rm.id} value={rm.career_slug}>
                      {rm.career_title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* 3D Learning Trail synchronized with active plan */}
            <LearningTrailModule
              roadmap={roadmap}
              onRoadmapUpdated={async (nextRm) => {
                setRoadmap(nextRm);
                const progRes = await apiFetch('/api/progress').catch(() => null);
                if (progRes) setProgress(progRes);
              }}
            />

            {/* Next incomplete task first */}
            {nextTask ? (
              <section className="surface" aria-labelledby="next-task-heading">
                <p className="muted-text" style={{ margin: '0 0 4px' }}>
                  Step {nextTask.sort_order} of {roadmap.total_count} · {nextTask.effort_minutes} min · {nextTask.skill_name}
                </p>
                <h2 id="next-task-heading" className="section-heading" style={{ fontSize: '1.4rem' }}>
                  {nextTask.title}
                </h2>
                <p>{nextTask.instructions}</p>

                <p className="muted-text">
                  <strong>Prerequisites:</strong> {nextTask.prerequisites}
                </p>

                {nextTask.exercise_slug === 'sql-joins' && (
                  <div className="surface-subtle">
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>
                      Local college datasets (works offline)
                    </div>
                    <div className="action-row" style={{ marginTop: 0, marginBottom: 12 }}>
                      <a
                        href={getApiDownloadUrl('/api/roadmaps/exercises/sql-joins/files/students.csv')}
                        className="btn btn-outline"
                        download="students.csv"
                      >
                        Download students.csv
                      </a>
                      <a
                        href={getApiDownloadUrl('/api/roadmaps/exercises/sql-joins/files/departments.csv')}
                        className="btn btn-outline"
                        download="departments.csv"
                      >
                        Download departments.csv
                      </a>
                      <a
                        href={getApiDownloadUrl('/api/roadmaps/exercises/sql-joins/files/sql-joins-quick-guide.md')}
                        className="btn btn-outline"
                        download="sql-joins-quick-guide.md"
                      >
                        Download SQL joins guide
                      </a>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={handleTogglePreview}
                      >
                        {showPreview ? 'Hide rows' : 'Preview CSV rows'}
                      </button>
                    </div>

                    {showPreview && (
                      <div className="stack-sm" style={{ marginBottom: 12 }}>
                        <div className="surface" style={{ padding: 12, marginBottom: 8 }}>
                          <strong>departments.csv ({departmentsRows.length} rows)</strong>
                          <ul className="plain-list" style={{ marginTop: 6, fontSize: '0.9rem' }}>
                            {departmentsRows.map((d) => (
                              <li key={d.department_id}>
                                {d.department_id} — {d.department_name} ({d.degree_level})
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="surface" style={{ padding: 12, marginBottom: 0 }}>
                          <strong>students.csv ({studentsRows.length} rows)</strong>
                          <ul className="plain-list" style={{ marginTop: 6, fontSize: '0.9rem' }}>
                            {studentsRows.slice(0, 6).map((s) => (
                              <li key={s.student_id}>
                                {s.student_id} — {s.student_name} (Department {s.department_id})
                              </li>
                            ))}
                            {studentsRows.length > 6 && (
                              <li className="muted-text">Plus {studentsRows.length - 6} more students</li>
                            )}
                          </ul>
                        </div>
                      </div>
                    )}

                    <form onSubmit={handleVerifySql}>
                      <div className="field-group" style={{ marginBottom: 10 }}>
                        <label className="field-label" htmlFor="sql-query-box">
                          Check your SQL query offline
                        </label>
                        <textarea
                          id="sql-query-box"
                          className="textarea"
                          style={{ fontFamily: 'monospace', fontSize: '0.9rem' }}
                          value={sqlText}
                          onChange={(e) => setSqlText(e.target.value)}
                        />
                      </div>
                      <button type="submit" className="btn btn-outline" disabled={verifyingSql}>
                        {verifyingSql ? 'Checking...' : 'Check query output'}
                      </button>
                    </form>

                    {sqlResult && (
                      <div
                        className={`notice ${sqlResult.passed ? 'notice-mint' : 'notice-amber'}`}
                        style={{ marginTop: 12, marginBottom: 0 }}
                        role="status"
                      >
                        <div>
                          <strong>{sqlResult.feedback}</strong>
                        </div>
                        {sqlResult.rows?.length > 0 && (
                          <ul className="plain-list" style={{ marginTop: 8, fontSize: '0.9rem' }}>
                            {sqlResult.rows.map((r) => (
                              <li key={r.department_id}>
                                {r.department_id} · {r.department_name}: <strong>{r.enrolled_students}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="surface-subtle">
                  <strong>Completion check:</strong> {nextTask.completion_condition}
                </div>

                {/* ONE filled primary button */}
                <div className="action-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={completingId === nextTask.id}
                    onClick={() => handleMarkComplete(nextTask.id)}
                  >
                    {completingId === nextTask.id ? 'Saving...' : 'Mark complete'}
                  </button>

                  {nextTask.reassessment_slug && (
                    <Link
                      to={`/assessments/${nextTask.reassessment_slug}`}
                      className="btn btn-outline"
                    >
                      Take {nextTask.skill_name} reassessment
                    </Link>
                  )}
                </div>
              </section>
            ) : (
              <section className="surface">
                <h2 className="section-heading">All steps in this plan are done</h2>
                <p className="muted-text">
                  You completed {roadmap.completed_count} of {roadmap.total_count} milestones. Take a reassessment to update your demonstrated skill levels.
                </p>
                <div className="action-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => switchView('progress')}
                  >
                    View progress and changes
                  </button>
                </div>
              </section>
            )}

            {/* Full ordered roadmap sequence */}
            <section className="surface" aria-labelledby="ordered-steps-heading">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <h2 id="ordered-steps-heading" className="section-heading" style={{ margin: 0 }}>
                  Ordered plan steps
                </h2>
                <StatusBadge tone={roadmap.progress_percent === 100 ? 'mint' : 'neutral'}>
                  {roadmap.completed_count} of {roadmap.total_count} complete ({roadmap.progress_percent}%)
                </StatusBadge>
              </div>

              <ul className="plain-list">
                {roadmap.milestones.map((m) => (
                  <li key={m.id} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>
                        {m.sort_order}. {m.title}
                      </strong>
                      <StatusBadge tone={m.is_completed ? 'mint' : 'amber'}>
                        {m.is_completed ? 'Completed' : 'Pending'}
                      </StatusBadge>
                    </div>
                    <p className="muted-text" style={{ margin: '4px 0 8px' }}>
                      {m.skill_name} · {m.effort_minutes} min · Prerequisites: {m.prerequisites}
                    </p>
                    <p style={{ margin: '0 0 8px', fontSize: '0.94rem' }}>
                      Completion check: {m.completion_condition}
                    </p>
                    <div className="action-row" style={{ marginTop: 4 }}>
                      {!m.is_completed && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={completingId === m.id}
                          onClick={() => handleMarkComplete(m.id)}
                        >
                          Mark complete
                        </button>
                      )}
                      {m.reassessment_slug && (
                        <Link to={`/assessments/${m.reassessment_slug}`} className="text-link-action">
                          Take {m.skill_name} reassessment
                        </Link>
                      )}
                      {m.url_or_path && !m.url_or_path.startsWith('/') && (
                        <a
                          href={m.url_or_path}
                          target="_blank"
                          rel="noreferrer"
                          className="text-link-action"
                        >
                          Open resource ({m.provider})
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              <div style={{ marginTop: 14 }}>
                <Link to="/resources" className="text-link-action">
                  Browse all learning resources
                </Link>
              </div>
            </section>
          </>
        )
      ) : (
        /* Progress view inside My plan */
        <div className="stack-md">
          <ProgressJournalModule progress={progress} />

          <section className="surface" aria-labelledby="prog-deltas-heading">
            <h2 id="prog-deltas-heading" className="section-heading">
              Changes between comparable assessments
            </h2>
            {progress?.deltas?.length > 0 ? (
              <ul className="plain-list">
                {progress.deltas.map((d, idx) => (
                  <li key={idx} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ textTransform: 'capitalize' }}>{d.label}</strong>
                      <StatusBadge tone={d.delta > 0 ? 'mint' : d.delta < 0 ? 'amber' : 'neutral'}>
                        {d.previous_value} → {d.latest_value} ({d.delta > 0 ? `+${d.delta}` : d.delta})
                      </StatusBadge>
                    </div>
                    <div className="muted-text" style={{ marginTop: 4 }}>
                      {d.metric}
                      {d.latest_source ? ` · ${d.previous_source} → ${d.latest_source}` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-text" style={{ margin: 0 }}>
                Completing a reading or practice task updates task progress. Finishing a reassessment provides new measured evidence of your skill level and appears here.
              </p>
            )}
          </section>

          <section className="surface" aria-labelledby="prog-activities-heading">
            <h2 id="prog-activities-heading" className="section-heading">
              Completed activities ({progress?.completed_activities?.length || 0})
            </h2>
            {progress?.completed_activities?.length > 0 ? (
              <ul className="plain-list">
                {progress.completed_activities.map((c) => (
                  <li key={c.milestone_id} className="plain-list-item">
                    <strong>{c.milestone_title}</strong>
                    <div className="muted-text">
                      {c.career_title} · {c.effort_minutes} min · Completed{' '}
                      {new Date(c.completed_at).toLocaleDateString()}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-text" style={{ margin: 0 }}>
                No completed roadmap activities yet.
              </p>
            )}
          </section>

          <section className="surface" aria-labelledby="prog-skills-heading">
            <h2 id="prog-skills-heading" className="section-heading">
              Skills evidence (measured vs self-reported)
            </h2>
            <table className="guide-table">
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>Skills check</th>
                  <th>You said</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {(progress?.skills || []).map((sk) => (
                  <tr key={sk.slug}>
                    <td data-label="Skill">
                      <strong>{sk.name}</strong>
                    </td>
                    <td data-label="Skills check">
                      {sk.demonstrated_level !== null ? (
                        <StatusBadge tone="mint">
                          {sk.demonstrated_level} of {sk.max_level}
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral">Not assessed yet</StatusBadge>
                      )}
                    </td>
                    <td data-label="You said">
                      {sk.self_reported_level !== null
                        ? `${sk.self_reported_level} of ${sk.max_level}`
                        : 'Unknown'}
                    </td>
                    <td data-label="Source">{sk.evidence_source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="surface" aria-labelledby="prog-attempts-heading">
            <h2 id="prog-attempts-heading" className="section-heading">
              Submitted assessment attempts ({progress?.attempts?.length || 0})
            </h2>
            {progress?.attempts?.length > 0 ? (
              <ul className="plain-list">
                {progress.attempts.map((att) => (
                  <li key={att.id} className="plain-list-item">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{att.assessment_title}</strong>
                      {att.score_percent !== null ? (
                        <StatusBadge tone="mint">{Math.round(att.score_percent)}%</StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral">Preferences saved</StatusBadge>
                      )}
                    </div>
                    <div className="muted-text" style={{ marginTop: 4 }}>
                      {att.assessment_type} · Submitted{' '}
                      {att.submitted_at ? new Date(att.submitted_at).toLocaleString() : '—'}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-text" style={{ margin: 0 }}>
                No submitted attempts yet.
              </p>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

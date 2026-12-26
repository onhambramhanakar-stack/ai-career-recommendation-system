import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function AdminPage() {
  const { user } = useAuth();
  const headingRef = useRef(null);
  const [tab, setTab] = useState('model');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [activeMethod, setActiveMethod] = useState('catalog_baseline');
  const [weights, setWeights] = useState({ skills: 0.4, aptitude: 0.25, interests: 0.2, subjects_goals: 0.15 });

  const [selectedCareerSlug, setSelectedCareerSlug] = useState('data-analyst');
  const [careerTagline, setCareerTagline] = useState('');
  const [careerDesc, setCareerDesc] = useState('');
  const [careerTargets, setCareerTargets] = useState([]);

  const [qForm, setQForm] = useState({
    assessment_slug: 'numerical-reasoning',
    domain_or_tag: 'numerical',
    prompt: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correct: 'a',
  });

  const [rForm, setRForm] = useState({
    slug: '',
    title: '',
    resource_type: 'practice',
    skill_slug: 'sql-joins',
    prerequisites: 'Basic SQL',
    effort_minutes: 30,
    completion_condition: '',
    provider: 'Career Atlas local practice',
    url_or_path: '/resources',
    is_offline_local: true,
    summary: '',
  });

  const [csvText, setCsvText] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, rev] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch('/api/admin/reviews?limit=30'),
      ]);
      setOverview(ov);
      setReviews(rev.reviews || []);
      setActiveMethod(ov.scoring_config.active_method);
      setWeights(ov.scoring_config.weights);
      const firstCareer = ov.careers.find((c) => c.slug === selectedCareerSlug) || ov.careers[0];
      if (firstCareer) {
        setSelectedCareerSlug(firstCareer.slug);
        setCareerTagline(firstCareer.short_tagline);
        setCareerDesc(firstCareer.description);
        setCareerTargets(firstCareer.required_skills || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') loadAll();
    else setLoading(false);
  }, [user?.role]);

  useEffect(() => {
    if (!loading && headingRef.current) headingRef.current.focus();
  }, [loading]);

  if (user?.role !== 'admin') {
    return (
      <AppShell>
        <h1 ref={headingRef} tabIndex={-1} className="page-heading">
          Administration
        </h1>
        <div className="notice notice-danger" role="alert">
          Administrator role required. Student accounts cannot read other students’ records or open administration controls.
        </div>
      </AppShell>
    );
  }

  const handleSaveScoring = async (e) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const res = await apiFetch('/api/admin/scoring-config', {
        method: 'PUT',
        body: JSON.stringify({
          active_method: activeMethod,
          min_factors: 3,
          min_coverage: 0.7,
          weights: {
            skills: Number(weights.skills),
            aptitude: Number(weights.aptitude),
            interests: Number(weights.interests),
            subjects_goals: Number(weights.subjects_goals),
          },
        }),
      });
      setNotice(`Saved scoring config version ${res.version} (active method: ${res.active_method}).`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const selectCareerForEdit = (slug) => {
    setSelectedCareerSlug(slug);
    const c = overview?.careers?.find((item) => item.slug === slug);
    if (c) {
      setCareerTagline(c.short_tagline);
      setCareerDesc(c.description);
      setCareerTargets(c.required_skills || []);
    }
  };

  const handleSaveCareer = async (e) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      await apiFetch(`/api/admin/careers/${selectedCareerSlug}`, {
        method: 'PUT',
        body: JSON.stringify({
          short_tagline: careerTagline,
          description: careerDesc,
          skill_targets: careerTargets.map((t) => ({
            skill_slug: t.skill_slug,
            target_level: Number(t.target_level),
            importance_weight: Number(t.importance_weight),
          })),
        }),
      });
      setNotice(`Updated ${selectedCareerSlug} catalog targets and incremented catalog version.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/admin/questions', {
        method: 'POST',
        body: JSON.stringify({
          assessment_slug: qForm.assessment_slug,
          domain_or_tag: qForm.domain_or_tag,
          prompt: qForm.prompt,
          options: [
            { key: 'a', label: qForm.optA },
            { key: 'b', label: qForm.optB },
            { key: 'c', label: qForm.optC },
            { key: 'd', label: qForm.optD },
          ],
          correct_option_key: qForm.assessment_slug === 'interests' ? null : qForm.correct,
          weight: 1,
        }),
      });
      setQForm({ ...qForm, prompt: '', optA: '', optB: '', optC: '', optD: '' });
      setNotice('Question added to the bank.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/admin/resources', {
        method: 'POST',
        body: JSON.stringify({
          ...rForm,
          effort_minutes: Number(rForm.effort_minutes),
        }),
      });
      setNotice(`Saved resource "${rForm.title}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateReviewLabel = async (id, label) => {
    setNotice('');
    try {
      await apiFetch(`/api/admin/reviews/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ reviewed_label: label, reviewer_source: 'counselor_admin' }),
      });
      setNotice('Updated counselor review label.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleImportCsv = async (e) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const res = await apiFetch('/api/admin/reviews/import', {
        method: 'POST',
        body: JSON.stringify({ csv_text: csvText }),
      });
      setNotice(
        `Imported ${res.imported_rows} rows (${res.labeled_rows} labeled, ${res.unlabeled_rows} unlabeled).`
      );
      setCsvText('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const mlMeta = overview?.ml_info?.metadata;

  return (
    <AppShell wide>
      <h1 ref={headingRef} tabIndex={-1} className="page-heading">
        Administration
      </h1>
      <p className="lead-text">
        Manage career targets, question banks, learning resources, counselor training labels and active recommendation method.
      </p>

      <div className="tab-bar" role="tablist" aria-label="Administration sections">
        {[
          ['model', 'Model and scoring'],
          ['careers', 'Careers and targets'],
          ['questions', 'Questions'],
          ['resources', 'Resources'],
          ['reviews', 'Reviewed labels'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tab-btn${tab === id ? ' active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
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
        <div className="surface">Loading administration data...</div>
      ) : overview ? (
        <>
          {tab === 'model' && (
            <>
              <section className="surface">
                <h2 className="section-heading">Active recommendation method and weights</h2>
                <form onSubmit={handleSaveScoring}>
                  <div className="field-group">
                    <label className="field-label" htmlFor="adm-method">
                      Active recommendation method
                    </label>
                    <select
                      id="adm-method"
                      className="select"
                      value={activeMethod}
                      onChange={(e) => setActiveMethod(e.target.value)}
                    >
                      <option value="catalog_baseline">
                        Catalog matcher (default explainable baseline)
                      </option>
                      <option value="learned_demo">
                        Learned logistic regression (demonstration mode)
                      </option>
                    </select>
                    <span className="field-hint">
                      If the trained artifact is missing or fails validation, the system safely falls back to the catalog matcher.
                    </span>
                  </div>

                  {['skills', 'aptitude', 'interests', 'subjects_goals'].map((k) => (
                    <div className="field-group" key={k}>
                      <label className="field-label" htmlFor={`w-${k}`}>
                        {k.replace('_', ' and ')} weight
                      </label>
                      <input
                        id={`w-${k}`}
                        className="input"
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        value={weights[k]}
                        onChange={(e) => setWeights({ ...weights, [k]: e.target.value })}
                      />
                    </div>
                  ))}

                  <button type="submit" className="btn btn-primary">
                    Save scoring configuration
                  </button>
                </form>
              </section>

              <section className="surface">
                <h2 className="section-heading">Model version, data source and held-out evaluation</h2>
                {mlMeta ? (
                  <>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      <StatusBadge tone="mint">Version: {mlMeta.model_version}</StatusBadge>
                      <StatusBadge tone="amber">
                        {mlMeta.data_provenance.is_synthetic_fixture
                          ? 'Synthetic local fixture'
                          : 'Counselor reviewed dataset'}
                      </StatusBadge>
                    </div>
                    <p className="muted-text">{mlMeta.data_provenance.disclosure}</p>
                    {mlMeta.evaluation_summary.comparison_note && (
                      <div className="notice notice-amber">
                        {mlMeta.evaluation_summary.comparison_note}
                      </div>
                    )}

                    <table className="guide-table">
                      <thead>
                        <tr>
                          <th>Held-out method (disjoint test students)</th>
                          <th>Precision@3</th>
                          <th>NDCG@3</th>
                          <th>ROC-AUC</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td data-label="Method">
                            <strong>Learned logistic regression</strong>
                          </td>
                          <td data-label="Precision@3">{mlMeta.evaluation_summary.held_out_learned.precision_at_3}</td>
                          <td data-label="NDCG@3">{mlMeta.evaluation_summary.held_out_learned.ndcg_at_3}</td>
                          <td data-label="ROC-AUC">{mlMeta.evaluation_summary.held_out_learned.roc_auc}</td>
                        </tr>
                        <tr>
                          <td data-label="Method">
                            <strong>Catalog baseline</strong>
                          </td>
                          <td data-label="Precision@3">{mlMeta.evaluation_summary.held_out_catalog_baseline.precision_at_3}</td>
                          <td data-label="NDCG@3">{mlMeta.evaluation_summary.held_out_catalog_baseline.ndcg_at_3}</td>
                          <td data-label="ROC-AUC">{mlMeta.evaluation_summary.held_out_catalog_baseline.roc_auc}</td>
                        </tr>
                      </tbody>
                    </table>

                    <ul className="bullet-list" style={{ marginTop: 14 }}>
                      <li>
                        Disjoint student splits: {mlMeta.split_summary.train_students} train,{' '}
                        {mlMeta.split_summary.validation_students} validation,{' '}
                        {mlMeta.split_summary.test_students} held-out test students.
                      </li>
                      <li>
                        Candidate coverage: mean{' '}
                        {mlMeta.evaluation_summary.held_out_learned.candidate_coverage.mean_candidates_per_student}{' '}
                        reviewed roles per test student ({mlMeta.evaluation_summary.held_out_learned.students_without_positives} test student with zero positive reviewed roles).
                      </li>
                      <li>
                        Training pool in database: {overview.review_stats.labeled_rows} labeled and{' '}
                        {overview.review_stats.unlabeled_rows} unlabeled pairs across {overview.student_stats.total_students} registered student accounts.
                      </li>
                    </ul>
                  </>
                ) : (
                  <div className="notice notice-amber" style={{ marginBottom: 0 }}>
                    No trained artifact is loaded in the Python service. Catalog matcher remains active. Run `python -m app.cli train` inside `ml-service/` to build the demo artifact.
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'careers' && (
            <section className="surface">
              <div className="field-group">
                <label className="field-label" htmlFor="adm-career-select">
                  Choose career profile
                </label>
                <select
                  id="adm-career-select"
                  className="select"
                  value={selectedCareerSlug}
                  onChange={(e) => selectCareerForEdit(e.target.value)}
                >
                  {overview.careers.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title} (catalog version {c.catalog_version})
                    </option>
                  ))}
                </select>
              </div>

              <form onSubmit={handleSaveCareer}>
                <div className="field-group">
                  <label className="field-label" htmlFor="adm-c-tag">
                    One-sentence description
                  </label>
                  <input
                    id="adm-c-tag"
                    className="input"
                    value={careerTagline}
                    onChange={(e) => setCareerTagline(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="adm-c-desc">
                    Detailed summary
                  </label>
                  <textarea
                    id="adm-c-desc"
                    className="textarea"
                    value={careerDesc}
                    onChange={(e) => setCareerDesc(e.target.value)}
                  />
                </div>

                <h2 className="section-heading">Skill targets</h2>
                <table className="guide-table" style={{ marginBottom: 16 }}>
                  <thead>
                    <tr>
                      <th>Skill</th>
                      <th>Target level (1–4)</th>
                      <th>Importance weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {careerTargets.map((t, idx) => (
                      <tr key={t.skill_slug}>
                        <td data-label="Skill">
                          <strong>{t.skill_name}</strong>
                        </td>
                        <td data-label="Target">
                          <input
                            className="input"
                            type="number"
                            min={1}
                            max={4}
                            aria-label={`Target level for ${t.skill_name}`}
                            value={t.target_level}
                            onChange={(e) => {
                              const next = [...careerTargets];
                              next[idx] = { ...t, target_level: Number(e.target.value) };
                              setCareerTargets(next);
                            }}
                          />
                        </td>
                        <td data-label="Weight">
                          <input
                            className="input"
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="10"
                            aria-label={`Importance weight for ${t.skill_name}`}
                            value={t.importance_weight}
                            onChange={(e) => {
                              const next = [...careerTargets];
                              next[idx] = { ...t, importance_weight: Number(e.target.value) };
                              setCareerTargets(next);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <button type="submit" className="btn btn-primary">
                  Save career profile
                </button>
              </form>
            </section>
          )}

          {tab === 'questions' && (
            <>
              <section className="surface">
                <h2 className="section-heading">Add a question</h2>
                <form onSubmit={handleAddQuestion}>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-assess">Assessment</label>
                    <select
                      id="q-assess"
                      className="select"
                      value={qForm.assessment_slug}
                      onChange={(e) => setQForm({ ...qForm, assessment_slug: e.target.value })}
                    >
                      {overview.assessments.map((a) => (
                        <option key={a.slug} value={a.slug}>{a.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-dom">Domain or tag</label>
                    <input id="q-dom" className="input" required value={qForm.domain_or_tag} onChange={(e) => setQForm({ ...qForm, domain_or_tag: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-prompt">Question prompt</label>
                    <textarea id="q-prompt" className="textarea" required value={qForm.prompt} onChange={(e) => setQForm({ ...qForm, prompt: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-oa">Option A</label>
                    <input id="q-oa" className="input" required value={qForm.optA} onChange={(e) => setQForm({ ...qForm, optA: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-ob">Option B</label>
                    <input id="q-ob" className="input" required value={qForm.optB} onChange={(e) => setQForm({ ...qForm, optB: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-oc">Option C</label>
                    <input id="q-oc" className="input" required value={qForm.optC} onChange={(e) => setQForm({ ...qForm, optC: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-od">Option D</label>
                    <input id="q-od" className="input" required value={qForm.optD} onChange={(e) => setQForm({ ...qForm, optD: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="q-corr">Correct option</label>
                    <select id="q-corr" className="select" value={qForm.correct} onChange={(e) => setQForm({ ...qForm, correct: e.target.value })}>
                      <option value="a">Option A</option>
                      <option value="b">Option B</option>
                      <option value="c">Option C</option>
                      <option value="d">Option D</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary">Add question</button>
                </form>
              </section>

              <section className="surface">
                <h2 className="section-heading">Existing questions ({overview.questions.length})</h2>
                <ul className="plain-list">
                  {overview.questions.slice(0, 20).map((q) => (
                    <li key={q.id} className="plain-list-item" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <div className="muted-text">{q.assessment_slug} · {q.domain_or_tag}</div>
                        <div>{q.prompt}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={async () => {
                          await apiFetch(`/api/admin/questions/${q.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {tab === 'resources' && (
            <>
              <section className="surface">
                <h2 className="section-heading">Add or update resource</h2>
                <form onSubmit={handleAddResource}>
                  <div className="field-group">
                    <label className="field-label" htmlFor="r-slug">Resource slug</label>
                    <input id="r-slug" className="input" required value={rForm.slug} onChange={(e) => setRForm({ ...rForm, slug: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="r-title">Title</label>
                    <input id="r-title" className="input" required value={rForm.title} onChange={(e) => setRForm({ ...rForm, title: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="r-skill">Skill</label>
                    <select id="r-skill" className="select" value={rForm.skill_slug} onChange={(e) => setRForm({ ...rForm, skill_slug: e.target.value })}>
                      {overview.skills.map((s) => (
                        <option key={s.slug} value={s.slug}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="r-cond">Completion condition</label>
                    <input id="r-cond" className="input" required value={rForm.completion_condition} onChange={(e) => setRForm({ ...rForm, completion_condition: e.target.value })} />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="r-sum">Summary</label>
                    <textarea id="r-sum" className="textarea" required value={rForm.summary} onChange={(e) => setRForm({ ...rForm, summary: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-primary">Save resource</button>
                </form>
              </section>

              <section className="surface">
                <h2 className="section-heading">Catalog resources ({overview.resources.length})</h2>
                <ul className="plain-list">
                  {overview.resources.map((r) => (
                    <li key={r.id} className="plain-list-item">
                      <strong>{r.title}</strong>
                      <div className="muted-text">
                        {r.skill_slug} · {r.resource_type} · {r.effort_minutes} min · {r.is_offline_local ? 'Offline' : 'External'}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {tab === 'reviews' && (
            <>
              <section className="surface">
                <h2 className="section-heading">
                  Counselor suitability reviews ({overview.review_stats.labeled_rows} labeled, {overview.review_stats.unlabeled_rows} unlabeled)
                </h2>
                <p className="muted-text" style={{ marginTop: 0 }}>
                  Only anonymous student IDs and factor scores appear here. Missing reviews remain unlabeled until explicitly reviewed.
                </p>

                <table className="guide-table">
                  <thead>
                    <tr>
                      <th>Anonymous ID</th>
                      <th>Career</th>
                      <th>Factors</th>
                      <th>Label</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((rev) => (
                      <tr key={rev.id}>
                        <td data-label="Student">{rev.anonymous_student_id}</td>
                        <td data-label="Career">{rev.career_slug}</td>
                        <td data-label="Factors">
                          {rev.skills_score ?? '—'} / {rev.aptitude_score ?? '—'} / {rev.interests_score ?? '—'} / {rev.subjects_goals_score ?? '—'}
                        </td>
                        <td data-label="Label">
                          {rev.reviewed_label === null ? (
                            <StatusBadge tone="neutral">Unlabeled</StatusBadge>
                          ) : rev.reviewed_label === 1 ? (
                            <StatusBadge tone="mint">Suitable (1)</StatusBadge>
                          ) : (
                            <StatusBadge tone="amber">Not suitable (0)</StatusBadge>
                          )}
                        </td>
                        <td data-label="Review">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => handleUpdateReviewLabel(rev.id, 1)}
                            >
                              Suitable
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() => handleUpdateReviewLabel(rev.id, 0)}
                            >
                              Not suitable
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="surface">
                <h2 className="section-heading">Import training reviews CSV</h2>
                <p className="muted-text" style={{ marginTop: 0 }}>
                  Disallowed personal or demographic columns (name, email, caste, religion, gender) are rejected automatically.
                </p>
                <form onSubmit={handleImportCsv}>
                  <div className="field-group">
                    <label className="field-label" htmlFor="csv-import-text">CSV content</label>
                    <textarea
                      id="csv-import-text"
                      className="textarea"
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder="anonymous_student_id,career_slug,feature_snapshot_date,..."
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={!csvText.trim()}>
                    Import CSV rows
                  </button>
                </form>
              </section>
            </>
          )}
        </>
      ) : null}
    </AppShell>
  );
}

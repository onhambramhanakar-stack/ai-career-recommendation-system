import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const ENJOY_CHOICES = [
  { key: 'finding-patterns', label: 'Finding patterns in numbers' },
  { key: 'building-interfaces', label: 'Building websites' },
  { key: 'analytical-problem-solving', label: 'Helping people solve problems' },
  { key: 'user-research', label: 'Designing clear screens' },
  { key: 'quality-verification', label: 'Testing software for bugs' },
  { key: 'marketing-campaigns', label: 'Planning and measuring campaigns' },
];

const SUBJECT_CHOICES = [
  'Database Management',
  'Statistics',
  'Python Programming',
  'Web Technologies',
  'Software Engineering',
  'Software Testing',
  'Business Communication',
  'Managerial Economics',
  'Accounting Principles',
  'Human-Computer Interaction',
  'UI Prototyping',
  'Digital Marketing',
  'Linear Algebra',
  'Computer Networks',
];

const GOAL_CHOICES = [
  { tag: 'explore-data-trends', label: 'Analyze datasets and explain trends' },
  { tag: 'support-decisions', label: 'Turn business questions into metrics and decisions' },
  { tag: 'build-web-apps', label: 'Build accessible web pages and apps' },
  { tag: 'verify-quality', label: 'Test apps and verify software quality' },
  { tag: 'design-user-experiences', label: 'Sketch clear user journeys and layouts' },
  { tag: 'grow-digital-reach', label: 'Plan digital outreach and measure sign-ups' },
];

const ABILITY_CHOICES = [
  'Numerical reasoning',
  'Structured problem decomposition',
  'Visual layout and hierarchy',
  'Clear technical writing',
  'Systematic bug reproduction',
  'Stakeholder communication',
];

const TOTAL_STEPS = 6;

export default function ProfilePage() {
  const { refreshSession } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const headingRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState('');
  const [step, setStep] = useState(1);
  const [skillsCatalog, setSkillsCatalog] = useState([]);
  const [conversionNote, setConversionNote] = useState('');

  const [enjoyActivity, setEnjoyActivity] = useState(null);
  const [form, setForm] = useState({
    program: 'BCA',
    institution_type: '',
    current_semester: '',
    grading_scale: 'NOT_ASSESSED',
    academic_score_raw: '',
    preferred_subjects: [],
    self_reported_skills: {},
    abilities: [],
    achievements: '',
    career_goals: [],
    goal_statement: '',
    is_profile_complete: false,
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await apiFetch('/api/profile');
        if (cancelled) return;
        const p = data.profile;
        setSkillsCatalog(data.skills_catalog || []);
        setConversionNote(p.academic_conversion_note || '');
        setEnjoyActivity(data.answers?.enjoy_activity || null);
        setForm({
          program: p.program || 'BCA',
          institution_type: p.institution_type || '',
          current_semester: p.current_semester ? String(p.current_semester) : '',
          grading_scale: p.grading_scale || 'NOT_ASSESSED',
          academic_score_raw: p.academic_score_raw || '',
          preferred_subjects: p.preferred_subjects || [],
          self_reported_skills: p.self_reported_skills || {},
          abilities: p.abilities || [],
          achievements: p.achievements || '',
          career_goals: p.career_goals || [],
          goal_statement: p.goal_statement || '',
          is_profile_complete: Boolean(p.is_profile_complete),
        });

        const urlStep = Number(searchParams.get('step'));
        if (urlStep >= 1 && urlStep <= TOTAL_STEPS) {
          setStep(urlStep);
        } else if (p.is_profile_complete) {
          setStep(6);
        } else {
          setStep(Math.min(TOTAL_STEPS, Math.max(1, p.draft_step || 1)));
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loading && headingRef.current) {
      headingRef.current.focus();
    }
  }, [step, loading]);

  const autoSaveStep = async (stepNumber, overrides = {}) => {
    setError('');
    setSaveState('Saving...');
    try {
      if (stepNumber === 1) {
        const chosen = overrides.enjoyActivity ?? enjoyActivity;
        if (chosen) {
          await apiFetch('/api/profile/answer', {
            method: 'POST',
            body: JSON.stringify({ question_key: 'enjoy_activity', value: chosen }),
          });
        }
      } else if (stepNumber === 2) {
        const subjects = overrides.preferred_subjects ?? form.preferred_subjects;
        await apiFetch('/api/profile/answer', {
          method: 'POST',
          body: JSON.stringify({
            question_key: 'known_subject_or_task',
            value: subjects.length ? { subjects } : null,
          }),
        });
      } else if (stepNumber === 3) {
        const goals = overrides.career_goals ?? form.career_goals;
        const stmt = overrides.goal_statement ?? form.goal_statement;
        await apiFetch('/api/profile/answer', {
          method: 'POST',
          body: JSON.stringify({
            question_key: 'want_to_try',
            value: goals.length || stmt ? { goals, goal_statement: stmt || null } : null,
          }),
        });
      } else if (stepNumber === 4) {
        const nextForm = { ...form, ...overrides };
        const res = await apiFetch('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({
            program: nextForm.program || null,
            institution_type: nextForm.institution_type || null,
            current_semester: nextForm.current_semester ? Number(nextForm.current_semester) : null,
            grading_scale: nextForm.grading_scale,
            academic_score_raw:
              nextForm.grading_scale === 'NOT_ASSESSED' ? null : nextForm.academic_score_raw || null,
            draft_step: 5,
          }),
        });
        setConversionNote(res.academic_conversion_note || '');
      } else if (stepNumber === 5) {
        const skillsMap = overrides.self_reported_skills ?? form.self_reported_skills;
        await apiFetch('/api/profile/answer', {
          method: 'POST',
          body: JSON.stringify({ question_key: 'self_skills', value: skillsMap }),
        });
      } else if (stepNumber === 6) {
        const nextForm = { ...form, ...overrides };
        await apiFetch('/api/profile/answer', {
          method: 'POST',
          body: JSON.stringify({
            question_key: 'achievements',
            value: {
              text: nextForm.achievements || null,
              abilities: nextForm.abilities,
            },
          }),
        });
      }
      await refreshSession();
      setSaveState('Saved automatically');
      return true;
    } catch (err) {
      setSaveState('');
      setError(err.message);
      return false;
    }
  };

  const toggleInList = async (field, item, stepNum) => {
    const exists = form[field].includes(item);
    const updated = exists ? form[field].filter((x) => x !== item) : [...form[field], item];
    setForm((prev) => ({ ...prev, [field]: updated }));
    await autoSaveStep(stepNum, { [field]: updated });
  };

  const handleContinue = async () => {
    const ok = await autoSaveStep(step);
    if (!ok) return;
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    } else {
      navigate('/home');
    }
  };

  const handleSkip = () => {
    setError('');
    setSaveState('Skipped — recorded as unknown');
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    } else {
      navigate('/home');
    }
  };

  return (
    <AppShell>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span className="muted-text">
          My profile · Question {step} of {TOTAL_STEPS}
        </span>
        {saveState && <span className="muted-text" role="status">{saveState}</span>}
      </div>

      {error && (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface">Loading your profile...</div>
      ) : (
        <section className="surface" aria-labelledby="profile-step-heading">
          {step === 1 && (
            <>
              <h1 id="profile-step-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                What do you enjoy doing?
              </h1>
              <p className="lead-text">
                Pick the everyday activity that sounds closest to what you like. You can change this anytime.
              </p>

              <div className="choice-list" role="radiogroup" aria-label="Activity you enjoy">
                {ENJOY_CHOICES.map((opt) => {
                  const selected = enjoyActivity?.key === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`choice-btn${selected ? ' selected' : ''}`}
                      onClick={() => {
                        setEnjoyActivity(opt);
                        autoSaveStep(1, { enjoyActivity: opt });
                      }}
                    >
                      <span className="choice-dot" aria-hidden="true">
                        {selected && <span className="choice-dot-inner" />}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1 id="profile-step-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                Which subjects or tasks do you already know?
              </h1>
              <p className="lead-text">
                Select any college subjects you feel comfortable with. Unselected subjects remain unknown, not zero.
              </p>

              <div className="choice-list">
                {SUBJECT_CHOICES.map((subj) => {
                  const selected = form.preferred_subjects.includes(subj);
                  return (
                    <button
                      key={subj}
                      type="button"
                      aria-pressed={selected}
                      className={`choice-btn${selected ? ' selected' : ''}`}
                      onClick={() => toggleInList('preferred_subjects', subj, 2)}
                    >
                      <span className="choice-dot" aria-hidden="true">
                        {selected && <span className="choice-dot-inner" />}
                      </span>
                      <span>{subj}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h1 id="profile-step-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                What is something you want to try?
              </h1>
              <p className="lead-text">
                Choose one or more kinds of work you would like to try during college or after graduation.
              </p>

              <div className="choice-list">
                {GOAL_CHOICES.map((g) => {
                  const selected = form.career_goals.includes(g.tag);
                  return (
                    <button
                      key={g.tag}
                      type="button"
                      aria-pressed={selected}
                      className={`choice-btn${selected ? ' selected' : ''}`}
                      onClick={() => toggleInList('career_goals', g.tag, 3)}
                    >
                      <span className="choice-dot" aria-hidden="true">
                        {selected && <span className="choice-dot-inner" />}
                      </span>
                      <span>{g.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prof-goal-statement">
                  Optional note in your own words
                </label>
                <textarea
                  id="prof-goal-statement"
                  className="textarea"
                  value={form.goal_statement}
                  onChange={(e) => setForm({ ...form, goal_statement: e.target.value })}
                  onBlur={() => autoSaveStep(3)}
                  placeholder="For example, I want to use SQL and charts to answer real campus questions."
                />
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h1 id="profile-step-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                What is your degree and grading scale?
              </h1>
              <p className="lead-text">
                Marks are normalized only when you declare your grading scale. Leave the scale as unknown if you prefer not to enter marks now.
              </p>

              <div className="field-group">
                <label className="field-label" htmlFor="prof-program">
                  Degree program
                </label>
                <select
                  id="prof-program"
                  className="select"
                  value={form.program}
                  onChange={(e) => setForm({ ...form, program: e.target.value })}
                >
                  <option value="BCA">BCA (Bachelor of Computer Applications)</option>
                  <option value="BSc Computer Science">BSc Computer Science</option>
                  <option value="BCom">BCom / BCom Analytics</option>
                  <option value="MCA">MCA (Master of Computer Applications)</option>
                  <option value="BTech / BE">BTech / BE</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prof-sem">
                  Current semester
                </label>
                <input
                  id="prof-sem"
                  className="input"
                  type="number"
                  min={1}
                  max={12}
                  value={form.current_semester}
                  onChange={(e) => setForm({ ...form, current_semester: e.target.value })}
                  placeholder="For example, 3"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prof-scale">
                  Grading scale
                </label>
                <select
                  id="prof-scale"
                  className="select"
                  value={form.grading_scale}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      grading_scale: e.target.value,
                      academic_score_raw: e.target.value === 'NOT_ASSESSED' ? '' : form.academic_score_raw,
                    })
                  }
                >
                  <option value="NOT_ASSESSED">Unknown / Not assessed yet</option>
                  <option value="CGPA_10">10-point CGPA (0 to 10)</option>
                  <option value="CGPA_4">4-point GPA (0 to 4)</option>
                  <option value="PERCENTAGE">Percentage (0 to 100%)</option>
                  <option value="LETTER_GRADE">Letter grade (O, A+, A, B+, B, C, P, F)</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prof-marks">
                  Marks or CGPA on the selected scale
                </label>
                <input
                  id="prof-marks"
                  className="input"
                  type="text"
                  disabled={form.grading_scale === 'NOT_ASSESSED'}
                  value={form.grading_scale === 'NOT_ASSESSED' ? '' : form.academic_score_raw}
                  onChange={(e) => setForm({ ...form, academic_score_raw: e.target.value })}
                  placeholder={
                    form.grading_scale === 'CGPA_10'
                      ? 'For example, 8.0'
                      : form.grading_scale === 'CGPA_4'
                      ? 'For example, 3.2'
                      : form.grading_scale === 'PERCENTAGE'
                      ? 'For example, 78'
                      : form.grading_scale === 'LETTER_GRADE'
                      ? 'For example, A+'
                      : 'Choose a grading scale first'
                  }
                />
              </div>

              {conversionNote && (
                <div className="notice notice-mint">
                  <strong>Normalized academic score:</strong> {conversionNote}
                </div>
              )}
            </>
          )}

          {step === 5 && (
            <>
              <h1 id="profile-step-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                Which skills have you tried before?
              </h1>
              <p className="lead-text">
                Self-reported levels are saved separately from skills check results. Leave any unfamiliar skill as Unknown.
              </p>

              <ul className="plain-list">
                {skillsCatalog.map((sk) => {
                  const val = form.self_reported_skills[sk.slug];
                  const selectVal = val === null || val === undefined ? 'UNKNOWN' : String(val);
                  return (
                    <li key={sk.slug} className="plain-list-item">
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                        <label className="field-label" htmlFor={`sk-${sk.slug}`}>
                          {sk.name}
                        </label>
                        {sk.demonstrated_level !== null ? (
                          <StatusBadge tone="mint">
                            Skills check: {sk.demonstrated_level} of 4
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">No skills check yet</StatusBadge>
                        )}
                      </div>
                      <select
                        id={`sk-${sk.slug}`}
                        className="select"
                        value={selectVal}
                        onChange={(e) => {
                          const nextVal = e.target.value === 'UNKNOWN' ? null : Number(e.target.value);
                          const nextSkills = { ...form.self_reported_skills, [sk.slug]: nextVal };
                          setForm((prev) => ({ ...prev, self_reported_skills: nextSkills }));
                          autoSaveStep(5, { self_reported_skills: nextSkills });
                        }}
                      >
                        <option value="UNKNOWN">Unknown / Not assessed</option>
                        <option value="0">0 of 4 — No experience yet</option>
                        <option value="1">1 of 4 — Beginner</option>
                        <option value="2">2 of 4 — Working familiarity</option>
                        <option value="3">3 of 4 — Comfortable working independently</option>
                        <option value="4">4 of 4 — Advanced</option>
                      </select>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {step === 6 && (
            <>
              <h1 id="profile-step-heading" ref={headingRef} tabIndex={-1} className="page-heading">
                Abilities, achievements and review
              </h1>
              <p className="lead-text">
                Add any college projects or achievements, and review your saved answers below.
              </p>

              <div className="field-group">
                <span className="field-label">Abilities you feel confident in</span>
                <div className="choice-list" style={{ marginTop: 6 }}>
                  {ABILITY_CHOICES.map((ab) => {
                    const selected = form.abilities.includes(ab);
                    return (
                      <button
                        key={ab}
                        type="button"
                        aria-pressed={selected}
                        className={`choice-btn${selected ? ' selected' : ''}`}
                        onClick={() => {
                          const updated = selected
                            ? form.abilities.filter((x) => x !== ab)
                            : [...form.abilities, ab];
                          setForm((prev) => ({ ...prev, abilities: updated }));
                          autoSaveStep(6, { abilities: updated });
                        }}
                      >
                        <span className="choice-dot" aria-hidden="true">
                          {selected && <span className="choice-dot-inner" />}
                        </span>
                        <span>{ab}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prof-ach">
                  College projects, hackathons or achievements
                </label>
                <textarea
                  id="prof-ach"
                  className="textarea"
                  value={form.achievements}
                  onChange={(e) => setForm({ ...form, achievements: e.target.value })}
                  onBlur={() => autoSaveStep(6)}
                  placeholder="Optional: mention a project, workshop or club role."
                />
              </div>

              <div className="surface-subtle">
                <div style={{ fontWeight: 700, marginBottom: 8 }}>Your saved profile summary</div>
                <ul className="plain-list">
                  <li className="plain-list-item" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span>
                      <strong>Activity enjoyed:</strong> {enjoyActivity?.label || 'Unknown'}
                    </span>
                    <button type="button" className="text-link-action" onClick={() => setStep(1)}>
                      Edit
                    </button>
                  </li>
                  <li className="plain-list-item" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span>
                      <strong>Subjects known:</strong>{' '}
                      {form.preferred_subjects.length ? form.preferred_subjects.join(', ') : 'Unknown'}
                    </span>
                    <button type="button" className="text-link-action" onClick={() => setStep(2)}>
                      Edit
                    </button>
                  </li>
                  <li className="plain-list-item" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span>
                      <strong>Work to try:</strong>{' '}
                      {form.career_goals.length ? `${form.career_goals.length} selected` : 'Unknown'}
                    </span>
                    <button type="button" className="text-link-action" onClick={() => setStep(3)}>
                      Edit
                    </button>
                  </li>
                  <li className="plain-list-item" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span>
                      <strong>Academics:</strong> {form.program || 'Unknown'} ·{' '}
                      {form.grading_scale === 'NOT_ASSESSED'
                        ? 'Marks unknown'
                        : `${form.academic_score_raw || 'Not entered'} (${form.grading_scale})`}
                    </span>
                    <button type="button" className="text-link-action" onClick={() => setStep(4)}>
                      Edit
                    </button>
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* Consistent one-question controls: Back, Skip for now, ONE filled primary button */}
          <div className="action-row" style={{ justifyContent: 'space-between', marginTop: 24 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={step <= 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                Back
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleSkip}>
                Skip for now
              </button>
            </div>

            <button type="button" className="btn btn-primary" onClick={handleContinue}>
              {step < TOTAL_STEPS ? 'Next question' : 'Save and go Home'}
            </button>
          </div>
        </section>
      )}

      <div style={{ marginTop: 8 }}>
        <Link to="/assessments" className="text-link-action">
          Go to skills, aptitude and interest checks
        </Link>
      </div>
    </AppShell>
  );
}

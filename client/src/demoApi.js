const DEMO_STATE_KEY = 'careeratlas_demo_state_v1';

const SEEDED_USERS = [
  { id: 1, full_name: 'Aditi Kulkarni', email: 'aditi@careeratlas.edu', password_demo: 'Student@123', role: 'student', program: 'MCA', home_state: 'suggested_career' },
  { id: 2, full_name: 'Kavya Menon', email: 'kavya@careeratlas.edu', password_demo: 'Student@123', role: 'student', program: 'MCA', home_state: 'active_plan' },
  { id: 3, full_name: 'Rohan Verma', email: 'rohan@careeratlas.edu', password_demo: 'Student@123', role: 'student', program: 'BCA', home_state: 'continue_session' },
  { id: 4, full_name: 'Priya Sharma', email: 'priya@careeratlas.edu', password_demo: 'Student@123', role: 'student', program: 'BCom', home_state: 'new_student' },
  { id: 5, full_name: 'Dr. Meera Kulkarni', email: 'admin@careeratlas.edu', password_demo: 'Admin@123', role: 'admin', program: 'Faculty', home_state: 'active_plan' }
];

const CAREERS = [
  {
    career_slug: 'data-analyst',
    title: 'Data Analyst',
    short_tagline: 'Turn messy college and business tables into clear decisions using SQL, spreadsheets, and charts.',
    reason_line: 'Strong alignment with finding patterns in numbers and SQL fundamentals.',
    match_score: 88,
    evidence_coverage_percent: 82,
    is_provisional: false,
    eligible_for_ranking: true,
    everyday_work: [
      'Write SQL joins and aggregations to answer weekly product or operations questions.',
      'Build clean summary charts and dashboards that non-technical stakeholders can act on.',
      'Check data quality, spot anomalies, and document assumptions clearly.'
    ],
    what_to_practice: [
      { skill_slug: 'sql-joins', skill_name: 'SQL Joins & Grouping', demonstrated_level: 2, target_level: 3 },
      { skill_slug: 'spreadsheets', skill_name: 'Spreadsheet Pivot Analysis', demonstrated_level: 2, target_level: 3 }
    ],
    quick_checks: [
      { skill_slug: 'data-literacy', skill_name: 'Data Interpretation', demonstrated_level: 2, target_level: 3 }
    ]
  },
  {
    career_slug: 'frontend-developer',
    title: 'Frontend Developer',
    short_tagline: 'Build fast, accessible web interfaces with HTML, CSS, JavaScript, and React.',
    reason_line: 'Good fit for building interfaces and visual feedback loops.',
    match_score: 79,
    evidence_coverage_percent: 76,
    is_provisional: false,
    eligible_for_ranking: true,
    everyday_work: [
      'Translate wireframes into responsive React components and accessible forms.',
      'Connect screens to REST APIs with loading, empty, and error states.',
      'Test layout and keyboard navigation across desktop and mobile viewports.'
    ],
    what_to_practice: [
      { skill_slug: 'react-state', skill_name: 'React State & Forms', demonstrated_level: 2, target_level: 3 }
    ],
    quick_checks: []
  },
  {
    career_slug: 'qa-engineer',
    title: 'QA & Test Engineer',
    short_tagline: 'Catch bugs early with structured test plans, API checks, and automated regression suites.',
    reason_line: 'Matches detail-oriented verification and systematic problem solving.',
    match_score: 74,
    evidence_coverage_percent: 70,
    is_provisional: true,
    eligible_for_ranking: true,
    everyday_work: [
      'Write concise test cases covering happy paths and edge cases before each release.',
      'Reproduce reported defects with clear steps, screenshots, and network logs.',
      'Automate repetitive smoke tests so teams ship faster with fewer regressions.'
    ],
    what_to_practice: [
      { skill_slug: 'test-design', skill_name: 'Test Case Design', demonstrated_level: 1, target_level: 3 }
    ],
    quick_checks: []
  },
  {
    career_slug: 'ui-ux-designer',
    title: 'UI / UX Designer',
    short_tagline: 'Research how students and customers use apps, then prototype clearer screens and flows.',
    reason_line: 'Exploratory match based on visual clarity and user empathy.',
    match_score: 68,
    evidence_coverage_percent: 55,
    is_provisional: true,
    eligible_for_ranking: false,
    everyday_work: [
      'Interview users to uncover confusing steps in everyday forms and dashboards.',
      'Create low-fidelity wireframes and clickable prototypes before engineering builds.',
      'Maintain reusable color, spacing, and typography tokens.'
    ],
    what_to_practice: [],
    quick_checks: []
  }
];

const ROADMAP_MILESTONES = [
  { id: 1, title: 'Join two college datasets (SQL Joins)', instructions: 'Use LEFT JOIN and GROUP BY on students.csv and departments.csv to count enrolled students per department.', completion_condition: 'Pass the 4-row count verification check.', effort_minutes: 25, status: 'pending' },
  { id: 2, title: 'Build a KPI summary table', instructions: 'Summarize monthly donations or sales totals with clear percentages and comparisons.', completion_condition: 'Save your summary note in Progress Journal.', effort_minutes: 30, status: 'pending' },
  { id: 3, title: 'Complete the Technical Skills recheck', instructions: 'Take the 5-question short check to refresh your demonstrated SQL level.', completion_condition: 'Submit one completed attempt.', effort_minutes: 15, status: 'pending' }
];

const RESOURCES = [
  { slug: 'sql-joins-lab', title: 'Offline SQL Joins Lab', resource_type: 'practice', skill_slug: 'sql-joins', skill_name: 'SQL Joins', effort_minutes: 25, prerequisites: 'Basic SELECT', summary: 'Practice LEFT JOIN and GROUP BY on local college CSV datasets.', is_offline_local: true, url_or_path: '/practice#module-skill-lab' },
  { slug: 'react-ui-guide', title: 'Responsive React Forms Guide', resource_type: 'course', skill_slug: 'react-state', skill_name: 'React State', effort_minutes: 45, prerequisites: 'HTML & JS basics', summary: 'Structured walkthrough for controlled forms, validation, and empty states.', is_offline_local: false, url_or_path: 'https://react.dev/learn' },
  { slug: 'portfolio-project', title: 'Data Storytelling Portfolio Brief', resource_type: 'project', skill_slug: 'data-literacy', skill_name: 'Data Interpretation', effort_minutes: 90, prerequisites: 'Spreadsheet charts', summary: 'Build a 1-page visual analysis explaining trends clearly for non-technical readers.', is_offline_local: true, url_or_path: '/practice' }
];

const ASSESSMENTS = [
  { slug: 'aptitude-check', title: 'Aptitude Check', description: 'Quick pattern and data reasoning check (3 questions).', total_questions: 3, estimated_minutes: 5, status: 'not_started' },
  { slug: 'technical-skills', title: 'Technical Skills Check', description: 'Short SQL, web, and debugging check (3 questions).', total_questions: 3, estimated_minutes: 6, status: 'not_started' }
];

function loadState() {
  try {
    const raw = localStorage.getItem(DEMO_STATE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const initial = {
    users: [...SEEDED_USERS],
    activeEmail: null,
    targetSlug: 'data-analyst',
    hiddenSlugs: [],
    completedMilestones: [],
    answers: {}
  };
  saveState(initial);
  return initial;
}

function saveState(st) {
  localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(st));
}

function getCurrentUser(st) {
  const token = localStorage.getItem('ca_token');
  if (!token) return null;
  const email = st.activeEmail || 'aditi@careeratlas.edu';
  return st.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || st.users[0];
}

function parseJson(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch { return {}; }
  }
  return body;
}

function buildRoadmap(st) {
  const career = CAREERS.find((c) => c.career_slug === st.targetSlug) || CAREERS[0];
  const milestones = ROADMAP_MILESTONES.map((m) => ({
    ...m,
    status: st.completedMilestones.includes(m.id) ? 'completed' : 'pending'
  }));
  const next_task = milestones.find((m) => m.status !== 'completed') || null;
  return {
    id: 1,
    career_slug: career.career_slug,
    career_title: career.title,
    milestones,
    completed_count: milestones.filter((m) => m.status === 'completed').length,
    total_count: milestones.length,
    next_task
  };
}

function buildEvaluations(st) {
  return CAREERS.map((c) => ({
    ...c,
    hidden_by_feedback: st.hiddenSlugs.includes(c.career_slug),
    explanation_mode: 'catalog_demo',
    raw_evidence: { skills: { skills: c.what_to_practice }, subjects_goals: { components: [] } },
    contradictions: []
  }));
}

export async function demoApiFetch(path, options = {}) {
  const st = loadState();
  const method = (options.method || 'GET').toUpperCase();
  const body = parseJson(options.body);
  const [cleanPath, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr || '');

  // Auth
  if (cleanPath === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const user = st.users.find((u) => u.email.toLowerCase() === email);
    if (!user || (user.password_demo && body.password !== user.password_demo)) {
      throw new Error('Invalid email or password. Click one of the seeded college accounts below.');
    }
    st.activeEmail = user.email;
    saveState(st);
    const { password_demo, ...safe } = user;
    return { token: `demo-ca-${user.id}-${Date.now()}`, user: safe };
  }

  if (cleanPath === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!body.full_name || !email || !body.password) {
      throw new Error('Please fill in all required fields.');
    }
    const existing = st.users.find((u) => u.email.toLowerCase() === email);
    if (existing) throw new Error('Account already exists for this email.');
    const user = {
      id: st.users.length + 1,
      full_name: body.full_name.trim(),
      email,
      password_demo: body.password,
      role: 'student',
      program: body.program || 'BCA',
      home_state: 'new_student'
    };
    st.users.push(user);
    st.activeEmail = email;
    saveState(st);
    const { password_demo, ...safe } = user;
    return { token: `demo-ca-${user.id}-${Date.now()}`, user: safe };
  }

  if (cleanPath === '/api/auth/logout' && method === 'POST') {
    st.activeEmail = null;
    saveState(st);
    return { ok: true };
  }

  if (cleanPath === '/api/auth/me') {
    const user = getCurrentUser(st);
    if (!user) throw new Error('Not signed in');
    const { password_demo, ...safe } = user;
    return { user: safe, profile_summary: { program: safe.program, completion_percent: 65 } };
  }

  // Recommendations
  if (cleanPath === '/api/recommendations/home') {
    const user = getCurrentUser(st) || SEEDED_USERS[0];
    const evals = buildEvaluations(st);
    const visible = evals.filter((e) => !e.hidden_by_feedback);
    const roadmap = buildRoadmap(st);
    return {
      home_state: user.home_state || 'suggested_career',
      top_suggestion: visible[0] || evals[0],
      roadmap,
      hidden_careers: evals.filter((e) => e.hidden_by_feedback).map((e) => ({ career_slug: e.career_slug, title: e.title })),
      fallback_triggered: true,
      fallback_reason: 'Interactive Demo Mode — running on seeded catalog data in your browser (localStorage).'
    };
  }

  if (cleanPath === '/api/recommendations/current') {
    const evals = buildEvaluations(st);
    return {
      target_career_slug: st.targetSlug,
      ranked_matches: evals.filter((e) => e.eligible_for_ranking && !e.hidden_by_feedback).slice(0, 3),
      all_evaluations: evals,
      hidden_careers: evals.filter((e) => e.hidden_by_feedback).map((e) => ({ career_slug: e.career_slug, title: e.title })),
      fallback_triggered: true,
      fallback_reason: 'Browser Demo Mode active.'
    };
  }

  const careerDetailMatch = cleanPath.match(/^\/api\/recommendations\/careers\/([^/]+)$/);
  if (careerDetailMatch) {
    const slug = careerDetailMatch[1];
    const ev = buildEvaluations(st).find((e) => e.career_slug === slug) || buildEvaluations(st)[0];
    return { evaluation: ev, model_version: 'demo-v1' };
  }

  if (cleanPath === '/api/recommendations/choose' && method === 'POST') {
    st.targetSlug = body.career_slug || 'data-analyst';
    const user = getCurrentUser(st);
    if (user) user.home_state = 'active_plan';
    saveState(st);
    return { ok: true, roadmap: buildRoadmap(st) };
  }

  if (cleanPath === '/api/recommendations/not-interested' && method === 'POST') {
    if (body.career_slug && !st.hiddenSlugs.includes(body.career_slug)) {
      st.hiddenSlugs.push(body.career_slug);
      saveState(st);
    }
    return { ok: true };
  }

  if (cleanPath === '/api/recommendations/undo-not-interested' && method === 'POST') {
    st.hiddenSlugs = st.hiddenSlugs.filter((s) => s !== body.career_slug);
    saveState(st);
    return { ok: true };
  }

  if (cleanPath === '/api/recommendations/skip-question') {
    return { ok: true };
  }

  // Roadmaps & Progress
  if (cleanPath === '/api/roadmaps/active') {
    const roadmap = buildRoadmap(st);
    return { roadmap, roadmaps: [roadmap] };
  }

  const msMatch = cleanPath.match(/^\/api\/roadmaps\/milestones\/(\d+)\/complete$/);
  if (msMatch && method === 'POST') {
    const id = Number(msMatch[1]);
    const already = st.completedMilestones.includes(id);
    if (!already) {
      st.completedMilestones.push(id);
      saveState(st);
    }
    return { roadmap: buildRoadmap(st), already_completed: already };
  }

  if (cleanPath === '/api/roadmaps/build' && method === 'POST') {
    return { roadmap: buildRoadmap(st) };
  }

  if (cleanPath.includes('/exercises/sql-joins/files/students.csv')) {
    return { rows: [{ student_id: 1, name: 'Aditi', department_id: 10 }, { student_id: 2, name: 'Rohan', department_id: 10 }, { student_id: 3, name: 'Priya', department_id: 20 }] };
  }
  if (cleanPath.includes('/exercises/sql-joins/files/departments.csv')) {
    return { rows: [{ department_id: 10, department_name: 'Computer Science' }, { department_id: 20, department_name: 'Commerce' }] };
  }
  if (cleanPath.includes('/exercises/sql-joins/verify')) {
    return { passed: true, feedback: 'Demo verification passed! Output matches expected LEFT JOIN counts.' };
  }

  if (cleanPath === '/api/progress') {
    return {
      attempts: [],
      completed_milestones: st.completedMilestones.length,
      total_milestones: ROADMAP_MILESTONES.length,
      streak_days: 3
    };
  }

  // Practice / Profile / Resources / Assessments
  if (cleanPath === '/api/practice/state') {
    return { guide_visible: true, completed_samples: [], project_checklists: {} };
  }
  if (cleanPath === '/api/practice/guide-preference') {
    return { ok: true };
  }
  if (cleanPath === '/api/practice/sample-complete' || cleanPath.includes('/checklist')) {
    return { ok: true, completed: true };
  }
  if (cleanPath === '/api/profile') {
    const user = getCurrentUser(st) || SEEDED_USERS[0];
    return { user, answers: st.answers, program: user.program || 'BCA' };
  }
  if (cleanPath === '/api/profile/answer' && method === 'POST') {
    st.answers[body.question_key || 'item'] = body.value;
    saveState(st);
    return { ok: true };
  }
  if (cleanPath === '/api/resources') {
    const type = params.get('type') || '';
    const search = (params.get('search') || '').toLowerCase();
    const list = RESOURCES.filter((r) =>
      (!type || r.resource_type === type) &&
      (!search || `${r.title} ${r.summary} ${r.skill_name}`.toLowerCase().includes(search))
    );
    return { resources: list };
  }
  if (cleanPath === '/api/assessments') {
    return { assessments: ASSESSMENTS };
  }
  const startAssess = cleanPath.match(/^\/api\/assessments\/([^/]+)\/start$/);
  if (startAssess) {
    const a = ASSESSMENTS.find((x) => x.slug === startAssess[1]) || ASSESSMENTS[0];
    return {
      assessment: a,
      attempt: { id: 1, status: 'in_progress' },
      questions: [
        { id: 1, prompt: 'Which SQL clause filters grouped rows?', options: [{ key: 'a', label: 'WHERE' }, { key: 'b', label: 'HAVING' }, { key: 'c', label: 'ORDER BY' }] },
        { id: 2, prompt: 'What HTTP status code means resource created?', options: [{ key: 'a', label: '200' }, { key: 'b', label: '201' }, { key: 'c', label: '404' }] }
      ],
      saved_answers: []
    };
  }
  if (cleanPath.includes('/answers') || cleanPath.includes('/submit')) {
    return { ok: true, score_percent: 100, summary: 'Demo attempt recorded.' };
  }

  // Admin
  if (cleanPath === '/api/admin/overview') {
    return {
      total_students: st.users.filter((u) => u.role === 'student').length,
      total_careers: CAREERS.length,
      total_resources: RESOURCES.length,
      active_plans: 2,
      scoring_config: { interest_weight: 0.35, skill_weight: 0.4, aptitude_weight: 0.25 }
    };
  }
  if (cleanPath === '/api/admin/reviews') {
    return { reviews: [] };
  }

  return { ok: true };
}

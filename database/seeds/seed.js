import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../server/package.json', import.meta.url));
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const { parse } = require('csv-parse/sync');
const mysql = require('mysql2/promise');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../server/.env') });

const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD ?? '';
const DB_NAME = process.env.DB_NAME || 'career_atlas';

const SKILLS = [
  ['sql-basics', 'Basic SQL querying', 'Basic SQL', 'technical', 'Write SELECT, WHERE, ORDER BY and basic aggregate queries.'],
  ['sql-joins', 'SQL joins', 'SQL joins', 'technical', 'Combine related tables using INNER and LEFT JOIN with grouped counts.'],
  ['spreadsheets-cleaning', 'Spreadsheets and data cleaning', 'Spreadsheets', 'technical', 'Clean messy tables, use lookup formulas and build pivot summaries.'],
  ['statistics-basics', 'Descriptive statistics', 'Statistics', 'analytical', 'Interpret means, medians, spread, percentages and variance.'],
  ['data-storytelling', 'Data storytelling', 'Data storytelling', 'analytical', 'Turn query findings into clear charts and decision-ready summaries.'],
  ['requirements-analysis', 'Requirements and KPI framing', 'Requirements framing', 'analytical', 'Translate stakeholder questions into structured metrics and acceptance checks.'],
  ['html-css-js', 'HTML, CSS and JavaScript', 'HTML, CSS and JS', 'technical', 'Build accessible semantic markup, responsive layouts and DOM logic.'],
  ['react-ui', 'React components and state', 'React UI', 'technical', 'Compose reusable UI components, forms and API-connected views.'],
  ['ui-wireframing', 'Wireframing and user flows', 'Wireframing', 'technical', 'Sketch clear page hierarchies, navigation and low-friction task flows.'],
  ['software-testing', 'Test cases and bug reporting', 'Software testing', 'technical', 'Write reproducible test scenarios, edge-case checks and defect logs.'],
  ['campaign-analytics', 'Campaign analytics and funnels', 'Campaign analytics', 'analytical', 'Track conversion rates, click-through trends and audience cohorts.'],
];

const CAREERS = [
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    short_tagline: 'Find patterns in data and explain what they mean.',
    description: 'Clean college or business datasets, write SQL queries across linked tables, check trends in charts and explain findings clearly.',
    preference_phrase: 'explain a chart and find patterns in data',
    everyday_work: [
      'Write SQL queries to combine tables and check missing or zero-count records.',
      'Clean spreadsheet exports and summarize trends with simple charts.',
      'Share one-page takeaways so faculty or product teams can decide what to change.',
    ],
    aptitude_weights: { numerical: 0.80, logical: 0.20 },
    interest_tags: ['finding-patterns', 'analytical-problem-solving', 'working-with-numbers', 'communicating-insights'],
    preferred_subjects: ['Database Management', 'Statistics', 'Python Programming', 'Linear Algebra', 'Business Intelligence'],
    goal_tags: ['explore-data-trends', 'support-decisions'],
    strongest_signal_copy: 'You rated exploring data and comparing trends highly. These activities appear directly in the Data Analyst role.',
    targets: [
      { skill: 'sql-basics', level: 3, weight: 2 },
      { skill: 'spreadsheets-cleaning', level: 3, weight: 2 },
      { skill: 'statistics-basics', level: 3, weight: 1 },
      { skill: 'sql-joins', level: 3, weight: 3 },
      { skill: 'data-storytelling', level: 2, weight: 2 },
    ],
  },
  {
    slug: 'business-analyst',
    title: 'Business Analyst',
    short_tagline: 'Connect business questions to evidence and clear requirements.',
    description: 'Work between operations and technical teams to frame goals, define metrics and turn stakeholder problems into testable plans.',
    preference_phrase: 'turn a business problem into clear steps and metrics',
    everyday_work: [
      'Interview teams to clarify what problem needs solving before coding begins.',
      'Compare spreadsheet and SQL metrics to spot bottlenecks in operations.',
      'Write concise requirements, KPI definitions and review summaries.',
    ],
    aptitude_weights: { numerical: 0.40, logical: 0.40, verbal: 0.20 },
    interest_tags: ['analytical-problem-solving', 'communicating-insights', 'business-strategy', 'finding-patterns'],
    preferred_subjects: ['Statistics', 'Business Communication', 'Managerial Economics', 'Accounting Principles', 'Enterprise Systems'],
    goal_tags: ['support-decisions'],
    strongest_signal_copy: 'Combining structured analysis with clear communication supports everyday stakeholder work.',
    targets: [
      { skill: 'spreadsheets-cleaning', level: 4, weight: 2 },
      { skill: 'sql-basics', level: 4, weight: 2 },
      { skill: 'sql-joins', level: 2, weight: 1 },
      { skill: 'requirements-analysis', level: 3, weight: 1 },
      { skill: 'data-storytelling', level: 2, weight: 1 },
    ],
  },
  {
    slug: 'frontend-developer',
    title: 'Frontend Developer',
    short_tagline: 'Build and test accessible interfaces for the web.',
    description: 'Turn layouts and student or user workflows into fast, keyboard-accessible screens using HTML, CSS, JavaScript and React.',
    preference_phrase: 'build a web page people can interact with',
    everyday_work: [
      'Build responsive forms, lists and navigation that work on small phones and laptops.',
      'Connect web screens to REST APIs and handle loading, empty and error states.',
      'Test keyboard navigation, labels and visual clarity across browsers.',
    ],
    aptitude_weights: { logical: 1.0 },
    interest_tags: ['building-interfaces', 'visual-craft'],
    preferred_subjects: ['Web Technologies', 'Human-Computer Interaction', 'Software Engineering', 'UI Prototyping', 'JavaScript Frameworks'],
    goal_tags: ['build-web-apps'],
    strongest_signal_copy: 'Interest in building interfaces and solid HTML, CSS and JavaScript fundamentals support frontend work.',
    targets: [
      { skill: 'html-css-js', level: 4, weight: 3 },
      { skill: 'react-ui', level: 3, weight: 2 },
      { skill: 'ui-wireframing', level: 2, weight: 1 },
    ],
  },
  {
    slug: 'qa-engineer',
    title: 'QA Engineer',
    short_tagline: 'Verify software reliability, edge cases and data accuracy.',
    description: 'Design test checklists, check boundary values and API responses, and catch regressions before a release reaches users.',
    preference_phrase: 'test an app carefully to find bugs before release',
    everyday_work: [
      'Write clear test cases for forms, permissions, empty states and repeated clicks.',
      'Reproduce defects with exact steps and verify fixes against database records.',
      'Automate key regression checks alongside developers.',
    ],
    aptitude_weights: { logical: 0.60, numerical: 0.20, verbal: 0.20 },
    interest_tags: ['quality-verification', 'analytical-problem-solving'],
    preferred_subjects: ['Software Testing', 'Software Engineering', 'Database Management', 'Computer Networks'],
    goal_tags: ['verify-quality', 'build-web-apps'],
    strongest_signal_copy: 'Systematic logical reasoning and structured verification match QA engineering.',
    targets: [
      { skill: 'software-testing', level: 3, weight: 4 },
      { skill: 'requirements-analysis', level: 2, weight: 2 },
      { skill: 'sql-basics', level: 2, weight: 1 },
    ],
  },
  {
    slug: 'ux-designer',
    title: 'UX Designer',
    short_tagline: 'Design clear user journeys grounded in real research.',
    description: 'Observe how students or customers complete tasks, simplify screen hierarchy and sketch clear wireframes before development.',
    preference_phrase: 'sketch simple screens that help people finish a task',
    everyday_work: [
      'Watch real users try a prototype and note where wording or layout slows them down.',
      'Organize navigation and page flows so the main action is obvious.',
      'Create accessible wireframes and review built screens with developers.',
    ],
    aptitude_weights: { verbal: 0.55, logical: 0.45 },
    interest_tags: ['user-research', 'visual-craft', 'building-interfaces'],
    preferred_subjects: ['Human-Computer Interaction', 'UI Prototyping', 'Visual Communication', 'Design Thinking'],
    goal_tags: ['design-user-experiences'],
    strongest_signal_copy: 'Attention to user clarity, research and calm layout design aligns with UX work.',
    targets: [
      { skill: 'ui-wireframing', level: 3, weight: 4 },
      { skill: 'requirements-analysis', level: 2, weight: 2 },
      { skill: 'html-css-js', level: 2, weight: 1 },
    ],
  },
  {
    slug: 'digital-marketing-associate',
    title: 'Digital Marketing Associate',
    short_tagline: 'Plan digital campaigns and measure audience conversion funnels.',
    description: 'Draft clear campaign messaging, track clicks and registrations across channels and refine outreach using spreadsheet metrics.',
    preference_phrase: 'plan a campaign and measure how many people sign up',
    everyday_work: [
      'Track impressions, clicks and sign-ups across email, social and search channels.',
      'Compare conversion rates in spreadsheets to see which message works best.',
      'Adjust campaign copy and landing pages based on weekly performance data.',
    ],
    aptitude_weights: { verbal: 0.50, numerical: 0.50 },
    interest_tags: ['marketing-campaigns', 'communicating-insights', 'business-strategy'],
    preferred_subjects: ['Digital Marketing', 'Business Communication', 'Consumer Behavior', 'Statistics'],
    goal_tags: ['grow-digital-reach'],
    strongest_signal_copy: 'Combining plain-English writing with campaign funnel metrics fits digital marketing.',
    targets: [
      { skill: 'campaign-analytics', level: 3, weight: 4 },
      { skill: 'data-storytelling', level: 2, weight: 2 },
      { skill: 'spreadsheets-cleaning', level: 3, weight: 1 },
    ],
  },
];

const ASSESSMENTS = [
  {
    slug: 'numerical-reasoning',
    title: 'Numerical reasoning',
    assessment_type: 'aptitude',
    description: 'Five chart-reading questions plus five short numerical problems used in analytical and business roles.',
    estimated_minutes: 10,
    target_skill_slug: null,
    is_reassessment: 0,
    questions: [
      {
        order: 1,
        domain: 'numerical',
        item_group: 'chart',
        stimulus: {
          type: 'bar',
          title: 'Campus placement offers by department (2025–26)',
          unit: 'offers',
          bars: [
            { label: 'MCA', value: 42 },
            { label: 'BCA', value: 36 },
            { label: 'BSc CS', value: 28 },
            { label: 'BCom', value: 24 },
          ],
        },
        prompt: 'In the placement chart above, how many more offers did MCA receive than BCom?',
        options: [
          { key: 'a', label: '14 offers' },
          { key: 'b', label: '18 offers' },
          { key: 'c', label: '20 offers' },
          { key: 'd', label: '24 offers' },
        ],
        correct: 'b',
        explanation: '42 - 24 = 18 offers.',
      },
      {
        order: 2,
        domain: 'numerical',
        item_group: 'chart',
        stimulus: {
          type: 'bar',
          title: 'Weekly student visits to the SQL lab',
          unit: 'visits',
          bars: [
            { label: 'Week 1', value: 25 },
            { label: 'Week 2', value: 40 },
            { label: 'Week 3', value: 35 },
            { label: 'Week 4', value: 50 },
          ],
        },
        prompt: 'What was the percentage increase in SQL lab visits from Week 1 to Week 4?',
        options: [
          { key: 'a', label: '50%' },
          { key: 'b', label: '75%' },
          { key: 'c', label: '100%' },
          { key: 'd', label: '125%' },
        ],
        correct: 'c',
        explanation: 'Visits doubled from 25 to 50: (50 - 25) / 25 = 100%.',
      },
      {
        order: 3,
        domain: 'numerical',
        item_group: 'chart',
        stimulus: {
          type: 'bar',
          title: 'Students attending the career workshop by stream',
          unit: 'students',
          bars: [
            { label: 'BCA', value: 30 },
            { label: 'MCA', value: 20 },
            { label: 'BSc', value: 25 },
            { label: 'BCom', value: 25 },
          ],
        },
        prompt: 'What share of all workshop attendees came from BCA and MCA combined?',
        options: [
          { key: 'a', label: '40%' },
          { key: 'b', label: '45%' },
          { key: 'c', label: '50%' },
          { key: 'd', label: '60%' },
        ],
        correct: 'c',
        explanation: 'Total is 100 students; BCA (30) + MCA (20) = 50, which is 50%.',
      },
      {
        order: 4,
        domain: 'numerical',
        item_group: 'chart',
        stimulus: {
          type: 'bar',
          title: 'Library laptop loans by day',
          unit: 'loans',
          bars: [
            { label: 'Mon', value: 18 },
            { label: 'Tue', value: 22 },
            { label: 'Wed', value: 26 },
            { label: 'Thu', value: 14 },
          ],
        },
        prompt: 'What is the average number of laptop loans per day across these four days?',
        options: [
          { key: 'a', label: '18 loans' },
          { key: 'b', label: '20 loans' },
          { key: 'c', label: '22 loans' },
          { key: 'd', label: '24 loans' },
        ],
        correct: 'b',
        explanation: '(18 + 22 + 26 + 14) / 4 = 80 / 4 = 20 loans.',
      },
      {
        order: 5,
        domain: 'numerical',
        item_group: 'chart',
        stimulus: {
          type: 'bar',
          title: 'Semester project submissions before deadline',
          unit: '% on time',
          bars: [
            { label: 'Batch A (40 students)', value: 75 },
            { label: 'Batch B (60 students)', value: 90 },
          ],
        },
        prompt: 'Across both batches combined (100 students total), how many students submitted on time?',
        options: [
          { key: 'a', label: '80 students' },
          { key: 'b', label: '82 students' },
          { key: 'c', label: '84 students' },
          { key: 'd', label: '86 students' },
        ],
        correct: 'c',
        explanation: '75% of 40 is 30; 90% of 60 is 54; 30 + 54 = 84 students.',
      },
      {
        order: 6,
        domain: 'numerical',
        item_group: 'numerical_word',
        prompt: 'A club grew from 40 to 50 members. What was its percentage increase?',
        options: [
          { key: 'a', label: '10%' },
          { key: 'b', label: '20%' },
          { key: 'c', label: '25%' },
          { key: 'd', label: '40%' },
        ],
        correct: 'c',
        explanation: 'Increase is 10 over base 40: 10 / 40 = 25%.',
      },
      {
        order: 7,
        domain: 'numerical',
        item_group: 'numerical_word',
        prompt: 'A college coding lab has 120 students: 45 in BCA, 45 in BSc CS, and the rest in MCA. What percentage are in MCA?',
        options: [
          { key: 'a', label: '20%' },
          { key: 'b', label: '25%' },
          { key: 'c', label: '30%' },
          { key: 'd', label: '35%' },
        ],
        correct: 'b',
        explanation: '120 - 90 = 30 students; 30 / 120 = 25%.',
      },
      {
        order: 8,
        domain: 'numerical',
        item_group: 'numerical_word',
        prompt: 'An event page recorded 2,400 visits and 144 sign-ups. What is the conversion rate?',
        options: [
          { key: 'a', label: '4%' },
          { key: 'b', label: '5%' },
          { key: 'c', label: '6%' },
          { key: 'd', label: '8%' },
        ],
        correct: 'c',
        explanation: '144 / 2400 = 0.06 = 6%.',
      },
      {
        order: 9,
        domain: 'numerical',
        item_group: 'numerical_word',
        prompt: 'If a dataset drops from 800 rows to 680 rows after removing duplicates, what percentage of rows were duplicates?',
        options: [
          { key: 'a', label: '12%' },
          { key: 'b', label: '15%' },
          { key: 'c', label: '18%' },
          { key: 'd', label: '20%' },
        ],
        correct: 'b',
        explanation: '120 duplicates out of 800 rows = 15%.',
      },
      {
        order: 10,
        domain: 'numerical',
        item_group: 'numerical_word',
        prompt: 'A student scored 72, 78 and 90 across three internal assessments of equal weight. What is the average score?',
        options: [
          { key: 'a', label: '78' },
          { key: 'b', label: '80' },
          { key: 'c', label: '82' },
          { key: 'd', label: '84' },
        ],
        correct: 'b',
        explanation: '(72 + 78 + 90) / 3 = 240 / 3 = 80.',
      },
    ],
  },
  {
    slug: 'logical-verbal-reasoning',
    title: 'Logical and verbal reasoning',
    assessment_type: 'aptitude',
    description: 'Five logical deduction items and two concise communication items.',
    estimated_minutes: 8,
    target_skill_slug: null,
    is_reassessment: 0,
    questions: [
      {
        order: 1,
        domain: 'logical',
        item_group: 'logical',
        prompt: 'Every record in the active_students view has a verified email. Priya’s record has no verified email. Which conclusion follows?',
        options: [
          { key: 'a', label: 'Priya is in the active_students view' },
          { key: 'b', label: 'Priya is not in the active_students view' },
          { key: 'c', label: 'All students lack verified emails' },
          { key: 'd', label: 'Priya is an MCA student' },
        ],
        correct: 'b',
        explanation: 'By contrapositive, lacking a verified email excludes Priya from active_students.',
      },
      {
        order: 2,
        domain: 'logical',
        item_group: 'logical',
        prompt: 'Find the next number in the sequence: 3, 7, 15, 31, 63, ___',
        options: [
          { key: 'a', label: '95' },
          { key: 'b', label: '126' },
          { key: 'c', label: '127' },
          { key: 'd', label: '129' },
        ],
        correct: 'c',
        explanation: 'Each term is 2 × previous + 1: 2 × 63 + 1 = 127.',
      },
      {
        order: 3,
        domain: 'logical',
        item_group: 'logical',
        prompt: 'Four tasks (A, B, C, D) run in order. B must follow A, D must follow C, and A must follow D. Which task runs second?',
        options: [
          { key: 'a', label: 'Task A' },
          { key: 'b', label: 'Task B' },
          { key: 'c', label: 'Task C' },
          { key: 'd', label: 'Task D' },
        ],
        correct: 'd',
        explanation: 'Order is C → D → A → B, so Task D runs second.',
      },
      {
        order: 4,
        domain: 'logical',
        item_group: 'logical',
        prompt: 'A form requires BOTH a grading scale AND marks before normalizing a score. A student enters marks without a scale. What should happen?',
        options: [
          { key: 'a', label: 'Assume a 10-point CGPA scale automatically' },
          { key: 'b', label: 'Keep normalized score unknown until the scale is chosen' },
          { key: 'c', label: 'Store 0% as the student score' },
          { key: 'd', label: 'Delete the student profile' },
        ],
        correct: 'b',
        explanation: 'Without a declared scale, marks cannot be normalized reliably.',
      },
      {
        order: 5,
        domain: 'logical',
        item_group: 'logical',
        prompt: 'If a button triggers a POST request twice on a double click, what guarantees progress increases only once?',
        options: [
          { key: 'a', label: 'Adding a longer loading animation only' },
          { key: 'b', label: 'Enforcing a unique key per user and milestone on the server' },
          { key: 'c', label: 'Hiding the button only on desktop' },
          { key: 'd', label: 'Incrementing a counter in browser localStorage' },
        ],
        correct: 'b',
        explanation: 'Server-side idempotency with a unique constraint prevents duplicate counts.',
      },
      {
        order: 6,
        domain: 'verbal',
        item_group: 'verbal',
        prompt: 'Which summary sentence is clearest for a department placement report?',
        options: [
          { key: 'a', label: 'Stuff went up quite a lot compared to before.' },
          { key: 'b', label: 'Placement offers rose by 18% this semester, led by analytics and testing roles.' },
          { key: 'c', label: 'There were many offers in lots of departments maybe because of preparation.' },
          { key: 'd', label: 'Numbers seem positive generally across cohorts.' },
        ],
        correct: 'b',
        explanation: 'Specific magnitude (18%) and named drivers make a report actionable.',
      },
      {
        order: 7,
        domain: 'verbal',
        item_group: 'verbal',
        prompt: 'What does "provisional" mean on a career fit result?',
        options: [
          { key: 'a', label: 'Locked permanently and never updated' },
          { key: 'b', label: 'Calculated from partial evidence and updated as more checks are completed' },
          { key: 'c', label: 'Guessed randomly without reading answers' },
          { key: 'd', label: 'Hidden from the student' },
        ],
        correct: 'b',
        explanation: 'Provisional indicates incomplete evidence coverage that improves once missing areas are assessed.',
      },
    ],
  },
  {
    slug: 'technical-skills',
    title: 'Technical skills check',
    assessment_type: 'skill',
    description: 'Check practical skill across basic SQL, SQL joins, spreadsheets, descriptive statistics and web foundations.',
    estimated_minutes: 10,
    target_skill_slug: null,
    is_reassessment: 0,
    questions: [
      {
        order: 1,
        domain: 'sql-basics',
        skill: 'sql-basics',
        prompt: 'Which SQL clause filters individual rows before grouping in a SELECT query?',
        options: [
          { key: 'a', label: 'WHERE' },
          { key: 'b', label: 'ORDER BY' },
          { key: 'c', label: 'LIMIT' },
          { key: 'd', label: 'GROUP BY' },
        ],
        correct: 'a',
        explanation: 'WHERE filters rows prior to GROUP BY aggregation.',
      },
      {
        order: 2,
        domain: 'sql-basics',
        skill: 'sql-basics',
        prompt: 'Which query returns the top 5 highest-scoring students from a scores table?',
        options: [
          { key: 'a', label: 'SELECT * FROM scores ORDER BY marks ASC LIMIT 5;' },
          { key: 'b', label: 'SELECT * FROM scores ORDER BY marks DESC LIMIT 5;' },
          { key: 'c', label: 'SELECT * FROM scores GROUP BY marks LIMIT 5;' },
          { key: 'd', label: 'SELECT TOP 5 marks WHERE scores;' },
        ],
        correct: 'b',
        explanation: 'ORDER BY marks DESC sorts highest first, and LIMIT 5 returns the top five.',
      },
      {
        order: 3,
        domain: 'spreadsheets-cleaning',
        skill: 'spreadsheets-cleaning',
        prompt: 'In a spreadsheet marks column containing extra spaces like " 82 ", which function removes leading and trailing spaces?',
        options: [
          { key: 'a', label: 'TRIM()' },
          { key: 'b', label: 'CONCAT()' },
          { key: 'c', label: 'COUNTIF()' },
          { key: 'd', label: 'ROUND()' },
        ],
        correct: 'a',
        explanation: 'TRIM() strips extra whitespace from text values.',
      },
      {
        order: 4,
        domain: 'spreadsheets-cleaning',
        skill: 'spreadsheets-cleaning',
        prompt: 'You want average marks only for BCom students in Column B (Program) and Column C (Marks). Which formula works?',
        options: [
          { key: 'a', label: '=SUM(C:C)' },
          { key: 'b', label: '=AVERAGEIF(B:B, "BCom", C:C)' },
          { key: 'c', label: '=COUNTA(B:B)' },
          { key: 'd', label: '=VLOOKUP("BCom", C:C, 1)' },
        ],
        correct: 'b',
        explanation: 'AVERAGEIF conditionally averages Column C where Column B matches "BCom".',
      },
      {
        order: 5,
        domain: 'statistics-basics',
        skill: 'statistics-basics',
        prompt: 'Exam marks for 5 students are 62, 68, 70, 72 and 98. Which summary is least distorted by the 98 outlier?',
        options: [
          { key: 'a', label: 'Arithmetic mean' },
          { key: 'b', label: 'Median' },
          { key: 'c', label: 'Range' },
          { key: 'd', label: 'Sum' },
        ],
        correct: 'b',
        explanation: 'The median (70) is robust against extreme outliers.',
      },
      {
        order: 6,
        domain: 'statistics-basics',
        skill: 'statistics-basics',
        prompt: 'If a dataset has mean 75 and standard deviation 0, what must be true?',
        options: [
          { key: 'a', label: 'Half the values are 0' },
          { key: 'b', label: 'Every value in the dataset is 75' },
          { key: 'c', label: 'The median is 0' },
          { key: 'd', label: 'The dataset is empty' },
        ],
        correct: 'b',
        explanation: 'Zero standard deviation means zero spread around the mean.',
      },
      {
        order: 7,
        domain: 'sql-joins',
        skill: 'sql-joins',
        prompt: 'You have tables departments(id, name) and students(id, dept_id). Which join keeps all departments, including those with zero students?',
        options: [
          { key: 'a', label: 'INNER JOIN' },
          { key: 'b', label: 'FROM departments d LEFT JOIN students s ON d.id = s.dept_id' },
          { key: 'c', label: 'CROSS JOIN' },
          { key: 'd', label: 'FROM students s LEFT JOIN departments d ON d.id = s.dept_id' },
        ],
        correct: 'b',
        explanation: 'LEFT JOIN starting from departments preserves unmatched departments with NULL student columns.',
      },
      {
        order: 8,
        domain: 'sql-joins',
        skill: 'sql-joins',
        prompt: 'After FROM departments d LEFT JOIN students s ON d.id = s.dept_id GROUP BY d.id, why use COUNT(s.id) instead of COUNT(*)?',
        options: [
          { key: 'a', label: 'COUNT(*) fails to run on grouped queries' },
          { key: 'b', label: 'COUNT(*) counts an unmatched NULL row as 1 instead of 0' },
          { key: 'c', label: 'COUNT(s.id) sorts rows alphabetically' },
          { key: 'd', label: 'They always produce the exact same number' },
        ],
        correct: 'b',
        explanation: 'COUNT(column) ignores NULLs and returns 0 for departments with no students.',
      },
      {
        order: 9,
        domain: 'html-css-js',
        skill: 'html-css-js',
        prompt: 'Which HTML element gives native keyboard activation and button semantics without extra ARIA wiring?',
        options: [
          { key: 'a', label: '<div onclick="...">' },
          { key: 'b', label: '<span role="text">' },
          { key: 'c', label: '<button type="button">' },
          { key: 'd', label: '<p tabindex="0">' },
        ],
        correct: 'c',
        explanation: 'Native <button> supports Enter/Space activation and screen-reader button semantics by default.',
      },
      {
        order: 10,
        domain: 'html-css-js',
        skill: 'html-css-js',
        prompt: 'In JavaScript, which array method returns a new array of matching items without mutating the original array?',
        options: [
          { key: 'a', label: 'Array.prototype.filter()' },
          { key: 'b', label: 'Array.prototype.splice()' },
          { key: 'c', label: 'Array.prototype.push()' },
          { key: 'd', label: 'Array.prototype.sort()' },
        ],
        correct: 'a',
        explanation: 'filter() creates a new array containing only items matching the predicate.',
      },
    ],
  },
  {
    slug: 'interests',
    title: 'Interest check',
    assessment_type: 'interest',
    description: 'Rate how much each daily activity appeals to you. Preferences have no right or wrong answer.',
    estimated_minutes: 4,
    target_skill_slug: null,
    is_reassessment: 0,
    questions: [
      ['finding-patterns', 'Exploring raw datasets to find patterns and explain trends'],
      ['analytical-problem-solving', 'Breaking open-ended problems into clear rules and checks'],
      ['working-with-numbers', 'Comparing counts, ratios and percentages in tables or charts'],
      ['communicating-insights', 'Explaining what numbers mean to classmates, faculty or teams'],
      ['business-strategy', 'Framing operational goals, KPIs and practical process fixes'],
      ['building-interfaces', 'Coding interactive pages, forms and responsive layouts'],
      ['visual-craft', 'Refining layout rhythm, typography and readability on screens'],
      ['quality-verification', 'Testing edge cases carefully to catch software bugs before launch'],
      ['user-research', 'Watching real users complete tasks and removing friction'],
      ['marketing-campaigns', 'Planning digital campaigns and tracking sign-up funnels'],
    ].map(([tag, text], idx) => ({
      order: idx + 1,
      domain: tag,
      prompt: `How much do you enjoy: ${text}?`,
      options: [
        { key: '0', label: 'Not at all (0 of 5)', value: 0 },
        { key: '1', label: 'A little (1 of 5)', value: 1 },
        { key: '2', label: 'Somewhat (2 of 5)', value: 2 },
        { key: '3', label: 'Moderately (3 of 5)', value: 3 },
        { key: '4', label: 'Quite a bit (4 of 5)', value: 4 },
        { key: '5', label: 'Very much (5 of 5)', value: 5 },
      ],
      correct: null,
      explanation: null,
    })),
  },
  {
    slug: 'sql-joins-reassessment',
    title: 'SQL joins reassessment',
    assessment_type: 'skill',
    description: 'Verify your SQL joins level after completing "Join two college datasets."',
    estimated_minutes: 5,
    target_skill_slug: 'sql-joins',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'sql-joins',
        skill: 'sql-joins',
        prompt: 'To show every department in departments.csv even when students.csv has 0 rows for it, which join must you use?',
        options: [
          { key: 'a', label: 'INNER JOIN students' },
          { key: 'b', label: 'LEFT JOIN students ON departments.department_id = students.department_id' },
          { key: 'c', label: 'CROSS JOIN students' },
          { key: 'd', label: 'SELF JOIN departments' },
        ],
        correct: 'b',
        explanation: 'LEFT JOIN preserves every row from the left table (departments).',
      },
      {
        order: 2,
        domain: 'sql-joins',
        skill: 'sql-joins',
        prompt: 'Which SELECT expression returns 0 for BA Economics after a LEFT JOIN to students?',
        options: [
          { key: 'a', label: 'COUNT(*)' },
          { key: 'b', label: 'COUNT(1)' },
          { key: 'c', label: 'COUNT(s.student_id)' },
          { key: 'd', label: 'SUM(d.department_id)' },
        ],
        correct: 'c',
        explanation: 'COUNT(s.student_id) ignores NULLs from unmatched LEFT JOIN rows.',
      },
      {
        order: 3,
        domain: 'sql-joins',
        skill: 'sql-joins',
        prompt: 'What happens if you add WHERE s.semester = 3 directly to a LEFT JOIN query starting from departments?',
        options: [
          { key: 'a', label: 'It filters out NULL right-table rows and drops zero-enrollment departments' },
          { key: 'b', label: 'It keeps zero-enrollment departments automatically' },
          { key: 'c', label: 'It doubles every department count' },
          { key: 'd', label: 'SQL ignores WHERE clauses after LEFT JOIN' },
        ],
        correct: 'a',
        explanation: 'Move right-table conditions into the ON clause if you want unmatched left rows preserved.',
      },
      {
        order: 4,
        domain: 'sql-joins',
        skill: 'sql-joins',
        prompt: 'Departments has 5 rows and students has 12 rows matching 4 departments. How many rows does GROUP BY d.department_id return with LEFT JOIN?',
        options: [
          { key: 'a', label: '4 rows' },
          { key: 'b', label: '5 rows' },
          { key: 'c', label: '12 rows' },
          { key: 'd', label: '17 rows' },
        ],
        correct: 'b',
        explanation: 'Grouping by department_id yields one row per department (5 rows total).',
      },
    ],
  },
  {
    slug: 'data-storytelling-check',
    title: 'Data storytelling quick check',
    assessment_type: 'skill',
    description: 'Check how clearly you choose charts and report sample counts.',
    estimated_minutes: 4,
    target_skill_slug: 'data-storytelling',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'data-storytelling',
        skill: 'data-storytelling',
        prompt: 'Which chart best compares enrollment counts across five college departments?',
        options: [
          { key: 'a', label: 'A horizontal bar chart sorted by count' },
          { key: 'b', label: 'A 3D exploded pie chart' },
          { key: 'c', label: 'A dual-axis radar chart' },
          { key: 'd', label: 'A scatter plot with no labels' },
        ],
        correct: 'a',
        explanation: 'Sorted bar charts let readers compare lengths and department labels directly.',
      },
      {
        order: 2,
        domain: 'data-storytelling',
        skill: 'data-storytelling',
        prompt: 'Why should bar charts start their numeric axis at zero?',
        options: [
          { key: 'a', label: 'So bar lengths stay proportional to actual counts without visual exaggeration' },
          { key: 'b', label: 'Because charts cannot render values above 100' },
          { key: 'c', label: 'To hide zero-enrollment departments' },
          { key: 'd', label: 'Only to save space on mobile' },
        ],
        correct: 'a',
        explanation: 'Truncating a bar axis distorts visual ratios.',
      },
      {
        order: 3,
        domain: 'data-storytelling',
        skill: 'data-storytelling',
        prompt: 'What belongs in a chart subtitle for a college report?',
        options: [
          { key: 'a', label: 'The database host IP address' },
          { key: 'b', label: 'Units, time window and scope (e.g., Enrolled students by department, 2024–2026)' },
          { key: 'c', label: 'Only the words "Chart 1"' },
          { key: 'd', label: 'The CSV file size in bytes' },
        ],
        correct: 'b',
        explanation: 'Stating units and scope prevents misreading the numbers.',
      },
      {
        order: 4,
        domain: 'data-storytelling',
        skill: 'data-storytelling',
        prompt: 'When a department has only 2 students, how should you present percentage placement?',
        options: [
          { key: 'a', label: 'Show the percentage alongside the raw count (for example, 1 of 2)' },
          { key: 'b', label: 'Report 50.0% without mentioning sample size' },
          { key: 'c', label: 'Multiply both numbers by 10' },
          { key: 'd', label: 'Omit the department silently' },
        ],
        correct: 'a',
        explanation: 'Showing the small sample count prevents false precision.',
      },
    ],
  },
  {
    slug: 'requirements-check',
    title: 'Requirements framing quick check',
    assessment_type: 'skill',
    description: 'Check how you turn stakeholder requests into clear acceptance checks and KPIs.',
    estimated_minutes: 4,
    target_skill_slug: 'requirements-analysis',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'requirements-analysis',
        skill: 'requirements-analysis',
        prompt: 'Which acceptance criterion is directly testable by a QA engineer?',
        options: [
          { key: 'a', label: 'The dashboard should feel super modern' },
          { key: 'b', label: 'Submitting the same completed milestone twice keeps completed count at 1' },
          { key: 'c', label: 'The API should be reasonably fast' },
          { key: 'd', label: 'Students will probably like the colors' },
        ],
        correct: 'b',
        explanation: 'Observable, exact behavior makes a requirement testable.',
      },
      {
        order: 2,
        domain: 'requirements-analysis',
        skill: 'requirements-analysis',
        prompt: 'A college placement cell asks for "better student engagement." What is your first step as a Business Analyst?',
        options: [
          { key: 'a', label: 'Define concrete metrics such as profile completion rate and weekly practice tasks finished' },
          { key: 'b', label: 'Rewrite the backend in a new language' },
          { key: 'c', label: 'Add random badges to every screen' },
          { key: 'd', label: 'Skip speaking with students' },
        ],
        correct: 'a',
        explanation: 'Measurable indicators anchor decisions before building solutions.',
      },
      {
        order: 3,
        domain: 'requirements-analysis',
        skill: 'requirements-analysis',
        prompt: 'Why separate user clicks from counselor suitability reviews in a recommendation database?',
        options: [
          { key: 'a', label: 'Clicking a career card out of curiosity is not proof that the career fits the student' },
          { key: 'b', label: 'Clicks cannot be stored in SQL' },
          { key: 'c', label: 'Counselors never review careers' },
          { key: 'd', label: 'To double storage usage' },
        ],
        correct: 'a',
        explanation: 'Behavioral clicks are noisy signals and should not overwrite reviewed suitability labels.',
      },
    ],
  },
  {
    slug: 'react-ui-check',
    title: 'React UI quick check',
    assessment_type: 'skill',
    description: 'Check component state, keyboard accessibility and API loading states in React.',
    estimated_minutes: 4,
    target_skill_slug: 'react-ui',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'react-ui',
        skill: 'react-ui',
        prompt: 'Why pass a unique stable key prop when rendering a list of career matches in React?',
        options: [
          { key: 'a', label: 'So React matches state and DOM nodes accurately when the list reorders' },
          { key: 'b', label: 'To encrypt API responses' },
          { key: 'c', label: 'Because CSS requires a key attribute' },
          { key: 'd', label: 'To hide items on mobile screens' },
        ],
        correct: 'a',
        explanation: 'Stable keys preserve identity across reorders and updates.',
      },
      {
        order: 2,
        domain: 'react-ui',
        skill: 'react-ui',
        prompt: 'What happens when a controlled React input has value={text} without an onChange handler?',
        options: [
          { key: 'a', label: 'The input becomes read-only and ignores typing' },
          { key: 'b', label: 'React saves it automatically to MySQL' },
          { key: 'c', label: 'It submits the form on every keypress' },
          { key: 'd', label: 'It clears the input after 1 second' },
        ],
        correct: 'a',
        explanation: 'Controlled inputs update only through state updates in onChange.',
      },
      {
        order: 3,
        domain: 'react-ui',
        skill: 'react-ui',
        prompt: 'When moving to the next question in a single-question flow, why call focus() on the new heading?',
        options: [
          { key: 'a', label: 'Keyboard and screen-reader users immediately land on the new question' },
          { key: 'b', label: 'It speeds up SQL queries' },
          { key: 'c', label: 'It disables browser back navigation' },
          { key: 'd', label: 'It hides validation errors' },
        ],
        correct: 'a',
        explanation: 'Programmatic focus management keeps keyboard navigation predictable.',
      },
    ],
  },
  {
    slug: 'qa-testing-check',
    title: 'Software testing quick check',
    assessment_type: 'skill',
    description: 'Check boundary testing, access-control checks and reproducible bug reports.',
    estimated_minutes: 4,
    target_skill_slug: 'software-testing',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'software-testing',
        skill: 'software-testing',
        prompt: 'A marks field accepts 10-point CGPA from 0 to 10. Which set tests boundary and invalid values best?',
        options: [
          { key: 'a', label: '7.5 and 8.0 only' },
          { key: 'b', label: '-0.1, 0, 10, 10.1 and blank' },
          { key: 'c', label: '5 and 6 only' },
          { key: 'd', label: '8.2 twice' },
        ],
        correct: 'b',
        explanation: 'Boundary value analysis checks exact edges plus values just outside them.',
      },
      {
        order: 2,
        domain: 'software-testing',
        skill: 'software-testing',
        prompt: 'How do you verify role protection for an administration API route?',
        options: [
          { key: 'a', label: 'Only check whether the Admin link is hidden in the navbar' },
          { key: 'b', label: 'Send a direct request with a student token and assert HTTP 403' },
          { key: 'c', label: 'Test only with an admin login' },
          { key: 'd', label: 'Check CSS media queries' },
        ],
        correct: 'b',
        explanation: 'Authorization must be enforced on the server, not only hidden in the UI.',
      },
      {
        order: 3,
        domain: 'software-testing',
        skill: 'software-testing',
        prompt: 'What makes a defect report actionable for a developer?',
        options: [
          { key: 'a', label: 'Writing "Page is broken" without details' },
          { key: 'b', label: 'Exact steps, input values, expected result and observed result' },
          { key: 'c', label: 'Guessing who caused the bug' },
          { key: 'd', label: 'Reporting three unrelated issues in one sentence' },
        ],
        correct: 'b',
        explanation: 'Reproducible steps plus expected vs observed outcomes speed up fixes.',
      },
    ],
  },
  {
    slug: 'ux-wireframing-check',
    title: 'Wireframing quick check',
    assessment_type: 'skill',
    description: 'Check mobile layout hierarchy, touch targets and plain-English labeling.',
    estimated_minutes: 4,
    target_skill_slug: 'ui-wireframing',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'ui-wireframing',
        skill: 'ui-wireframing',
        prompt: 'What is the minimum recommended touch target height for mobile buttons and tabs?',
        options: [
          { key: 'a', label: '24 px' },
          { key: 'b', label: '30 px' },
          { key: 'c', label: '44 px' },
          { key: 'd', label: '18 px' },
        ],
        correct: 'c',
        explanation: '44 px targets prevent accidental taps on small screens.',
      },
      {
        order: 2,
        domain: 'ui-wireframing',
        skill: 'ui-wireframing',
        prompt: 'Why keep form field labels visible above inputs instead of using placeholder text alone?',
        options: [
          { key: 'a', label: 'Placeholders disappear once the student types, making review harder' },
          { key: 'b', label: 'Browsers disallow placeholders on mobile' },
          { key: 'c', label: 'Labels increase page load time' },
          { key: 'd', label: 'Placeholders cannot be styled' },
        ],
        correct: 'a',
        explanation: 'Persistent labels support memory, scanning and screen readers.',
      },
      {
        order: 3,
        domain: 'ui-wireframing',
        skill: 'ui-wireframing',
        prompt: 'Why pair status colors (such as amber for a gap) with explicit text?',
        options: [
          { key: 'a', label: 'Color-blind readers and screen-reader users need a text equivalent' },
          { key: 'b', label: 'CSS does not support background colors on badges' },
          { key: 'c', label: 'It removes the need for headings' },
          { key: 'd', label: 'Only for printing in black and white' },
        ],
        correct: 'a',
        explanation: 'Never rely on color alone to convey status or meaning.',
      },
    ],
  },
  {
    slug: 'marketing-analytics-check',
    title: 'Campaign analytics quick check',
    assessment_type: 'skill',
    description: 'Check click-through rates, funnel drop-off and cohort comparison.',
    estimated_minutes: 4,
    target_skill_slug: 'campaign-analytics',
    is_reassessment: 1,
    questions: [
      {
        order: 1,
        domain: 'campaign-analytics',
        skill: 'campaign-analytics',
        prompt: 'A campus seminar notice gets 1,000 views, 100 clicks and 25 registrations. What is the click-to-registration rate?',
        options: [
          { key: 'a', label: '2.5%' },
          { key: 'b', label: '10%' },
          { key: 'c', label: '25%' },
          { key: 'd', label: '40%' },
        ],
        correct: 'c',
        explanation: '25 registrations out of 100 clicks = 25%.',
      },
      {
        order: 2,
        domain: 'campaign-analytics',
        skill: 'campaign-analytics',
        prompt: 'Channel A gets 500 clicks and 10 sign-ups; Channel B gets 100 clicks and 15 sign-ups. Which channel converted better?',
        options: [
          { key: 'a', label: 'Channel A (2% conversion)' },
          { key: 'b', label: 'Channel B (15% conversion)' },
          { key: 'c', label: 'Both are equal' },
          { key: 'd', label: 'Cannot tell from clicks and sign-ups' },
        ],
        correct: 'b',
        explanation: 'Channel B produced both more sign-ups (15 vs 10) and a higher conversion rate (15% vs 2%).',
      },
      {
        order: 3,
        domain: 'campaign-analytics',
        skill: 'campaign-analytics',
        prompt: 'Why track UTM source tags on college event registration links?',
        options: [
          { key: 'a', label: 'To see which channel actually drove registrations instead of guessing' },
          { key: 'b', label: 'To hide the registration form from search engines' },
          { key: 'c', label: 'To compress images on the page' },
          { key: 'd', label: 'To skip checking conversion rates' },
        ],
        correct: 'a',
        explanation: 'Attribution tags show which outreach channel delivered real sign-ups.',
      },
    ],
  },
];

const RESOURCES = [
  {
    slug: 'join-college-datasets',
    title: 'Join two college datasets',
    resource_type: 'practice',
    skill_slug: 'sql-joins',
    prerequisites: 'Working knowledge of basic SQL (SELECT, FROM, GROUP BY)',
    effort_minutes: 25,
    completion_condition: 'Produce one row per department showing how many students enrolled, including departments with zero enrollments.',
    provider: 'Career Atlas local SQL exercise (offline)',
    url_or_path: '/plan',
    is_offline_local: 1,
    summary: 'Combine students.csv and departments.csv with a LEFT JOIN so every department appears, including BA Economics with 0 enrollments.',
  },
  {
    slug: 'data-storytelling-brief',
    title: 'Explain a department chart in three sentences',
    resource_type: 'project',
    skill_slug: 'data-storytelling',
    prerequisites: 'Completed SQL department enrollment counts or spreadsheet table',
    effort_minutes: 30,
    completion_condition: 'Write a 3-sentence takeaway stating the scope, sample size and one recommendation, then complete the Data storytelling quick check.',
    provider: 'Career Atlas local exercise (offline)',
    url_or_path: '/assessments/data-storytelling-check',
    is_offline_local: 1,
    summary: 'Practice turning grouped counts into an honest, jargon-free chart headline and summary.',
  },
  {
    slug: 'sql-basics-pg-guide',
    title: 'PostgreSQL Tutorial — SELECT, WHERE and GROUP BY',
    resource_type: 'course',
    skill_slug: 'sql-basics',
    prerequisites: 'None',
    effort_minutes: 45,
    completion_condition: 'Write and check 5 filtering and grouped aggregate queries.',
    provider: 'PostgreSQL Tutorial',
    url_or_path: 'https://www.postgresqltutorial.com/postgresql-tutorial/postgresql-select/',
    is_offline_local: 0,
    summary: 'Structured reference covering SELECT filtering, sorting and aggregate counts.',
  },
  {
    slug: 'spreadsheets-cleaning-drill',
    title: 'Clean a messy college marks sheet',
    resource_type: 'practice',
    skill_slug: 'spreadsheets-cleaning',
    prerequisites: 'Basic spreadsheet navigation',
    effort_minutes: 35,
    completion_condition: 'Trim stray spaces, remove duplicate rows and compute average marks per stream using AVERAGEIF.',
    provider: 'Career Atlas local practice (offline)',
    url_or_path: '/resources',
    is_offline_local: 1,
    summary: 'Hands-on cleaning exercise covering TRIM, duplicate removal and conditional averages.',
  },
  {
    slug: 'statistics-khan-foundations',
    title: 'Descriptive Statistics and Summarizing Data',
    resource_type: 'course',
    skill_slug: 'statistics-basics',
    prerequisites: 'Basic arithmetic and percentages',
    effort_minutes: 45,
    completion_condition: 'Compare mean vs median on skewed marks and explain standard deviation.',
    provider: 'Khan Academy',
    url_or_path: 'https://www.khanacademy.org/math/statistics-probability/summarizing-quantitative-data',
    is_offline_local: 0,
    summary: 'Plain-English lessons on central tendency, outliers and spread.',
  },
  {
    slug: 'requirements-kpi-framing',
    title: 'Write a 1-page KPI and acceptance spec',
    resource_type: 'project',
    skill_slug: 'requirements-analysis',
    prerequisites: 'Familiarity with a college portal or workflow',
    effort_minutes: 40,
    completion_condition: 'Define 3 measurable KPIs and 4 testable acceptance checks, then take the Requirements quick check.',
    provider: 'Career Atlas local brief (offline)',
    url_or_path: '/assessments/requirements-check',
    is_offline_local: 1,
    summary: 'Practice converting open-ended stakeholder requests into concrete checks.',
  },
  {
    slug: 'mdn-html-css-js',
    title: 'MDN Web Docs — Accessible HTML, CSS and JavaScript',
    resource_type: 'course',
    skill_slug: 'html-css-js',
    prerequisites: 'None',
    effort_minutes: 60,
    completion_condition: 'Build a keyboard-accessible form that works at 360 px width without horizontal scroll.',
    provider: 'MDN Web Docs',
    url_or_path: 'https://developer.mozilla.org/en-US/docs/Learn',
    is_offline_local: 0,
    summary: 'Official standards guide for semantic HTML, responsive layout and modern JavaScript.',
  },
  {
    slug: 'react-official-guide',
    title: 'React.dev — Thinking in React',
    resource_type: 'project',
    skill_slug: 'react-ui',
    prerequisites: 'HTML, CSS and JavaScript fundamentals',
    effort_minutes: 55,
    completion_condition: 'Build a searchable list with controlled state and take the React UI quick check.',
    provider: 'React Official Docs',
    url_or_path: 'https://react.dev/learn/thinking-in-react',
    is_offline_local: 0,
    summary: 'Walkthrough of component boundaries, state placement and accessible interactions.',
  },
  {
    slug: 'ui-wireframing-flow',
    title: 'Sketch a 3-screen mobile student flow',
    resource_type: 'practice',
    skill_slug: 'ui-wireframing',
    prerequisites: 'None',
    effort_minutes: 30,
    completion_condition: 'Map one primary action per screen on 360 px mobile frames with 44 px targets.',
    provider: 'Career Atlas local brief (offline)',
    url_or_path: '/assessments/ux-wireframing-check',
    is_offline_local: 1,
    summary: 'Focused layout exercise emphasizing left-aligned text, calm spacing and clear labels.',
  },
  {
    slug: 'istqb-testing-checklist',
    title: 'Write boundary and permission test cases',
    resource_type: 'certification',
    skill_slug: 'software-testing',
    prerequisites: 'Basic web application usage',
    effort_minutes: 45,
    completion_condition: 'Author 8 boundary, permission and duplicate-submit test cases and take the Software testing quick check.',
    provider: 'ISTQB Foundation Syllabus',
    url_or_path: 'https://www.istqb.org/certifications/certified-tester-foundation-level',
    is_offline_local: 0,
    summary: 'Systematic test design covering equivalence classes, boundary values and regression checks.',
  },
  {
    slug: 'campaign-funnel-audit',
    title: 'Audit a college event funnel in spreadsheets',
    resource_type: 'practice',
    skill_slug: 'campaign-analytics',
    prerequisites: 'Basic percentages and spreadsheets',
    effort_minutes: 30,
    completion_condition: 'Compute view-to-click and click-to-signup conversion across three channels.',
    provider: 'Career Atlas local practice (offline)',
    url_or_path: '/assessments/marketing-analytics-check',
    is_offline_local: 1,
    summary: 'Measure channel conversion rates and spot where student applicants drop off.',
  },
];

async function seedFullDataAnalystStudent(conn, userId, assessIdBySlug, skillIdBySlug, prefix, withSavedPlan) {
  await conn.execute(
    `INSERT INTO student_profiles (
      user_id, program, institution_type, current_semester, grading_scale,
      academic_score_raw, academic_score_normalized, preferred_subjects_json,
      self_reported_skills_json, interests_json, abilities_json, achievements,
      career_goals_json, goal_statement, target_career_slug, draft_step, is_profile_complete
    ) VALUES (?, 'MCA', 'Autonomous Computer Applications College', 3, 'CGPA_10', '8.0', 80.00, ?, ?, ?, ?, ?, ?, ?, ?, 6, 1)
    ON DUPLICATE KEY UPDATE
      program = VALUES(program),
      grading_scale = VALUES(grading_scale),
      academic_score_raw = VALUES(academic_score_raw),
      academic_score_normalized = VALUES(academic_score_normalized),
      preferred_subjects_json = VALUES(preferred_subjects_json),
      self_reported_skills_json = VALUES(self_reported_skills_json),
      career_goals_json = VALUES(career_goals_json),
      target_career_slug = VALUES(target_career_slug),
      is_profile_complete = 1`,
    [
      userId,
      JSON.stringify(['Database Management', 'Statistics', 'Python Programming', 'Web Technologies']),
      JSON.stringify({ 'sql-basics': 3, 'sql-joins': 2, 'spreadsheets-cleaning': 3, 'data-storytelling': 1 }),
      JSON.stringify(['finding-patterns', 'analytical-problem-solving', 'working-with-numbers']),
      JSON.stringify(['Numerical reasoning', 'Structured problem decomposition']),
      'Finalist in Inter-Collegiate Data Sprint (2025); ran a basic SQL lab session for BCA juniors.',
      JSON.stringify(['explore-data-trends', 'support-decisions', 'build-web-apps']),
      'Use SQL and clear charts to explain patterns in college and business datasets.',
      withSavedPlan ? 'data-analyst' : null,
    ]
  );

  // Store traceable profile_answers rows
  const profileAnswers = [
    ['enjoy_activity', { key: 'finding-patterns', label: 'Finding patterns in numbers' }],
    ['known_subject_or_task', { subjects: ['Database Management', 'Statistics', 'Python Programming', 'Web Technologies'] }],
    ['want_to_try', { goals: ['explore-data-trends', 'support-decisions', 'build-web-apps'] }],
    ['academics', { program: 'MCA', current_semester: 3, grading_scale: 'CGPA_10', academic_score_raw: '8.0' }],
    ['self_skills', { 'sql-basics': 3, 'sql-joins': 2, 'spreadsheets-cleaning': 3, 'data-storytelling': 1 }],
    ['achievements', { text: 'Finalist in Inter-Collegiate Data Sprint (2025); ran a basic SQL lab session for BCA juniors.' }],
  ];
  for (const [qKey, val] of profileAnswers) {
    await conn.execute(
      `INSERT INTO profile_answers (user_id, question_key, value_json)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
      [userId, qKey, JSON.stringify(val)]
    );
  }

  // Clear old attempts only if migrating from legacy 'aptitude' attempt or none exist
  const [numExisting] = await conn.query(
    `SELECT aa.id FROM assessment_attempts aa
     JOIN assessments a ON a.id = aa.assessment_id
     WHERE aa.user_id = ? AND a.slug = 'numerical-reasoning' AND aa.status = 'submitted'
     LIMIT 1`,
    [userId]
  );

  let techAttemptId = null;
  if (!numExisting.length) {
    await conn.execute('DELETE FROM assessment_attempts WHERE user_id = ?', [userId]);

    // 1. Numerical reasoning: 4/5 chart (misses Q5) + 5/5 separate = 9/10 = 90.0%
    const numId = assessIdBySlug.get('numerical-reasoning');
    const [numIns] = await conn.execute(
      `INSERT INTO assessment_attempts (user_id, assessment_id, status, idempotency_key, score_percent, domain_scores_json, submitted_at)
       VALUES (?, ?, 'submitted', ?, 90.00, ?, NOW())`,
      [userId, numId, `${prefix}-numerical`, JSON.stringify({ numerical: 90, chart_correct: 4, chart_total: 5 })]
    );
    const [numQs] = await conn.query('SELECT id, sort_order, correct_option_key FROM questions WHERE assessment_id = ? ORDER BY sort_order', [numId]);
    for (const q of numQs) {
      const chosen = q.sort_order === 5 ? 'b' : q.correct_option_key; // 4 of 5 chart questions correct!
      await conn.execute(
        'INSERT INTO attempt_answers (attempt_id, question_id, selected_option_key, is_correct) VALUES (?, ?, ?, ?)',
        [numIns.insertId, q.id, chosen, chosen === q.correct_option_key ? 1 : 0]
      );
    }

    // 2. Logical & verbal reasoning: 4/5 logical (80%) + 2/2 verbal (100%) -> 85.71% overall
    const lvId = assessIdBySlug.get('logical-verbal-reasoning');
    const [lvIns] = await conn.execute(
      `INSERT INTO assessment_attempts (user_id, assessment_id, status, idempotency_key, score_percent, domain_scores_json, submitted_at)
       VALUES (?, ?, 'submitted', ?, 85.71, ?, NOW())`,
      [userId, lvId, `${prefix}-logical-verbal`, JSON.stringify({ logical: 80, verbal: 100 })]
    );
    const [lvQs] = await conn.query('SELECT id, sort_order, correct_option_key FROM questions WHERE assessment_id = ? ORDER BY sort_order', [lvId]);
    for (const q of lvQs) {
      const chosen = q.sort_order === 2 ? 'b' : q.correct_option_key; // 4 of 5 logical = 80
      await conn.execute(
        'INSERT INTO attempt_answers (attempt_id, question_id, selected_option_key, is_correct) VALUES (?, ?, ?, ?)',
        [lvIns.insertId, q.id, chosen, chosen === q.correct_option_key ? 1 : 0]
      );
    }

    // 3. Technical skills check: sql-basics 3/4, spreadsheets 3/4, statistics 3/4, sql-joins 1/4, html-css-js 3/4
    const techId = assessIdBySlug.get('technical-skills');
    const [techIns] = await conn.execute(
      `INSERT INTO assessment_attempts (user_id, assessment_id, status, idempotency_key, score_percent, domain_scores_json, submitted_at)
       VALUES (?, ?, 'submitted', ?, 90.00, ?, NOW())`,
      [userId, techId, `${prefix}-tech`, JSON.stringify({
        'sql-basics': 3,
        'spreadsheets-cleaning': 3,
        'statistics-basics': 3,
        'sql-joins': 1,
        'html-css-js': 3,
      })]
    );
    techAttemptId = techIns.insertId;
    const [techQs] = await conn.query('SELECT id, sort_order, correct_option_key FROM questions WHERE assessment_id = ? ORDER BY sort_order', [techId]);
    for (const q of techQs) {
      const chosen = q.sort_order === 8 ? 'a' : q.correct_option_key; // 1 of 2 in sql-joins -> 1/4
      await conn.execute(
        'INSERT INTO attempt_answers (attempt_id, question_id, selected_option_key, is_correct) VALUES (?, ?, ?, ?)',
        [techIns.insertId, q.id, chosen, chosen === q.correct_option_key ? 1 : 0]
      );
    }

    // 4. Interest check (0..5 preference scale, no right/wrong answers)
    const intId = assessIdBySlug.get('interests');
    const ratings = {
      'finding-patterns': 5,
      'analytical-problem-solving': 4,
      'working-with-numbers': 5,
      'communicating-insights': 4,
      'business-strategy': 4,
      'building-interfaces': 4,
      'visual-craft': 3,
      'quality-verification': 3,
      'user-research': 2,
      'marketing-campaigns': 2,
    };
    const [intIns] = await conn.execute(
      `INSERT INTO assessment_attempts (user_id, assessment_id, status, idempotency_key, score_percent, domain_scores_json, submitted_at)
       VALUES (?, ?, 'submitted', ?, NULL, ?, NOW())`,
      [userId, intId, `${prefix}-interests`, JSON.stringify(ratings)]
    );
    const [intQs] = await conn.query('SELECT id, domain_or_tag FROM questions WHERE assessment_id = ? ORDER BY sort_order', [intId]);
    for (const q of intQs) {
      const val = ratings[q.domain_or_tag] ?? 3;
      await conn.execute(
        'INSERT INTO attempt_answers (attempt_id, question_id, selected_option_key, numeric_value) VALUES (?, ?, ?, ?)',
        [intIns.insertId, q.id, String(val), val]
      );
    }
  } else {
    const [tRow] = await conn.query(
      `SELECT aa.id FROM assessment_attempts aa
       JOIN assessments a ON a.id = aa.assessment_id
       WHERE aa.user_id = ? AND a.slug = 'technical-skills' AND aa.status = 'submitted'
       ORDER BY aa.id DESC LIMIT 1`,
      [userId]
    );
    techAttemptId = tRow[0]?.id ?? null;
  }

  // Sync skills (keeping self-reported 2/4 vs demonstrated 1/4 distinct for sql-joins, and data-storytelling Unknown)
  const skillEntries = [
    ['sql-basics', 3, 3, 'Technical skills check'],
    ['spreadsheets-cleaning', 3, 3, 'Technical skills check'],
    ['statistics-basics', 3, 3, 'Technical skills check'],
    ['sql-joins', 2, 1, 'Technical skills check'],
    ['html-css-js', 2, 3, 'Technical skills check'],
    ['data-storytelling', 1, null, null],
  ];
  for (const [slug, selfLvl, demoLvl, src] of skillEntries) {
    await conn.execute(
      `INSERT INTO student_skills (user_id, skill_id, self_reported_level, demonstrated_level, evidence_source, source_attempt_id, last_assessed_at)
       VALUES (?, ?, ?, ?, ?, ?, ${demoLvl !== null ? 'NOW()' : 'NULL'})
       ON DUPLICATE KEY UPDATE
         self_reported_level = VALUES(self_reported_level),
         demonstrated_level = VALUES(demonstrated_level),
         evidence_source = VALUES(evidence_source),
         source_attempt_id = VALUES(source_attempt_id)`,
      [userId, skillIdBySlug.get(slug), selfLvl, demoLvl, src, demoLvl !== null ? techAttemptId : null]
    );
  }

  // Roadmap state
  if (withSavedPlan) {
    const [existingRm] = await conn.query(
      'SELECT id FROM roadmaps WHERE user_id = ? AND career_slug = "data-analyst" LIMIT 1',
      [userId]
    );
    if (!existingRm.length) {
      const [rmIns] = await conn.execute(
        "INSERT INTO roadmaps (user_id, career_slug, status) VALUES (?, 'data-analyst', 'active')",
        [userId]
      );
      const roadmapId = rmIns.insertId;
      const [resRows] = await conn.query('SELECT id, slug FROM learning_resources');
      const resIdBySlug = new Map(resRows.map((r) => [r.slug, r.id]));

      await conn.execute(
        `INSERT INTO roadmap_milestones (
          roadmap_id, sort_order, skill_slug, resource_id, reassessment_slug,
          title, instructions, prerequisites, effort_minutes, completion_condition,
          exercise_slug, current_level_at_creation, target_level
        ) VALUES (?, 1, 'sql-joins', ?, 'sql-joins-reassessment',
          'Join two college datasets',
          'Join students.csv and departments.csv. Count enrollments in each department, including departments with zero enrollments.',
          'Working knowledge of basic SQL (SELECT, FROM, GROUP BY)',
          25,
          'Produce one row per department showing how many students enrolled, including departments with zero enrollments.',
          'sql-joins', 1, 3)`,
        [roadmapId, resIdBySlug.get('join-college-datasets')]
      );

      await conn.execute(
        `INSERT INTO roadmap_milestones (
          roadmap_id, sort_order, skill_slug, resource_id, reassessment_slug,
          title, instructions, prerequisites, effort_minutes, completion_condition,
          exercise_slug, current_level_at_creation, target_level
        ) VALUES (?, 2, 'data-storytelling', ?, 'data-storytelling-check',
          'Explain a department chart in three sentences',
          'Summarize your enrollment counts clearly, noting sample size and one recommendation, then complete the quick check.',
          'Completed SQL department enrollment counts',
          30,
          'Write a 3-sentence takeaway and score at least level 2 of 4 in the Data storytelling quick check.',
          NULL, NULL, 2)`,
        [roadmapId, resIdBySlug.get('data-storytelling-brief')]
      );
    }
  } else {
    // Ensure Aditi starts in the "suggested career" Home state (no saved plan yet)
    await conn.execute('DELETE FROM roadmaps WHERE user_id = ?', [userId]);
  }
}

async function seed() {
  const conn = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
  });

  try {
    // 1. Scoring config
    const [cfgCount] = await conn.query('SELECT COUNT(*) AS cnt FROM scoring_configs');
    if (Number(cfgCount[0].cnt) === 0) {
      await conn.execute(
        `INSERT INTO scoring_configs (version, weights_json, min_factors, min_coverage, active_method, is_current)
         VALUES (1, ?, 3, 0.70, 'catalog_baseline', 1)`,
        [JSON.stringify({ skills: 0.40, aptitude: 0.25, interests: 0.20, subjects_goals: 0.15 })]
      );
    }

    // 2. Skills
    for (const [slug, name, shortLabel, category, desc] of SKILLS) {
      await conn.execute(
        `INSERT INTO skills (slug, name, short_label, category, description, max_level)
         VALUES (?, ?, ?, ?, ?, 4)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           short_label = VALUES(short_label),
           category = VALUES(category),
           description = VALUES(description)`,
        [slug, name, shortLabel, category, desc]
      );
    }
    const [skillRows] = await conn.query('SELECT id, slug FROM skills');
    const skillIdBySlug = new Map(skillRows.map((r) => [r.slug, r.id]));

    // 3. Careers & Targets
    for (const c of CAREERS) {
      await conn.execute(
        `INSERT INTO careers (
          slug, title, short_tagline, description, everyday_work_json, preference_phrase,
          aptitude_weights_json, interest_tags_json, preferred_subjects_json, goal_tags_json, strongest_signal_copy
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          short_tagline = VALUES(short_tagline),
          description = VALUES(description),
          everyday_work_json = VALUES(everyday_work_json),
          preference_phrase = VALUES(preference_phrase),
          aptitude_weights_json = VALUES(aptitude_weights_json),
          interest_tags_json = VALUES(interest_tags_json),
          preferred_subjects_json = VALUES(preferred_subjects_json),
          goal_tags_json = VALUES(goal_tags_json),
          strongest_signal_copy = VALUES(strongest_signal_copy)`,
        [
          c.slug,
          c.title,
          c.short_tagline,
          c.description,
          JSON.stringify(c.everyday_work),
          c.preference_phrase,
          JSON.stringify(c.aptitude_weights),
          JSON.stringify(c.interest_tags),
          JSON.stringify(c.preferred_subjects),
          JSON.stringify(c.goal_tags),
          c.strongest_signal_copy,
        ]
      );
      const [cRow] = await conn.query('SELECT id FROM careers WHERE slug = ? LIMIT 1', [c.slug]);
      const careerId = cRow[0].id;
      await conn.execute('DELETE FROM career_skill_targets WHERE career_id = ?', [careerId]);
      for (const t of c.targets) {
        await conn.execute(
          `INSERT INTO career_skill_targets (career_id, skill_id, target_level, importance_weight)
           VALUES (?, ?, ?, ?)`,
          [careerId, skillIdBySlug.get(t.skill), t.level, t.weight]
        );
      }
    }

    // 4. Deactivate legacy combined 'aptitude' assessment if present from an older DB seed
    await conn.execute("UPDATE assessments SET is_active = 0 WHERE slug = 'aptitude'");

    // Seed active assessments and questions cleanly
    for (const a of ASSESSMENTS) {
      await conn.execute(
        `INSERT INTO assessments (slug, title, assessment_type, description, estimated_minutes, target_skill_slug, is_reassessment, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           assessment_type = VALUES(assessment_type),
           description = VALUES(description),
           estimated_minutes = VALUES(estimated_minutes),
           target_skill_slug = VALUES(target_skill_slug),
           is_reassessment = VALUES(is_reassessment),
           is_active = 1`,
        [a.slug, a.title, a.assessment_type, a.description, a.estimated_minutes, a.target_skill_slug, a.is_reassessment]
      );
      const [aRow] = await conn.query('SELECT id FROM assessments WHERE slug = ? LIMIT 1', [a.slug]);
      const assessmentId = aRow[0].id;

      for (const q of a.questions) {
        await conn.execute(
          `INSERT INTO questions (
            assessment_id, sort_order, domain_or_tag, item_group, prompt, options_json,
            stimulus_json, correct_option_key, weight, target_skill_slug, explanation
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1.00, ?, ?)
          ON DUPLICATE KEY UPDATE
            domain_or_tag = VALUES(domain_or_tag),
            item_group = VALUES(item_group),
            prompt = VALUES(prompt),
            options_json = VALUES(options_json),
            stimulus_json = VALUES(stimulus_json),
            correct_option_key = VALUES(correct_option_key),
            target_skill_slug = VALUES(target_skill_slug),
            explanation = VALUES(explanation)`,
          [
            assessmentId,
            q.order,
            q.domain,
            q.item_group ?? null,
            q.prompt,
            JSON.stringify(q.options),
            q.stimulus ? JSON.stringify(q.stimulus) : null,
            q.correct ?? null,
            q.skill ?? null,
            q.explanation ?? null,
          ]
        );
      }
    }

    // 5. Learning Resources
    for (const r of RESOURCES) {
      await conn.execute(
        `INSERT INTO learning_resources (
          slug, title, resource_type, skill_slug, prerequisites, effort_minutes,
          completion_condition, provider, url_or_path, is_offline_local, summary
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          resource_type = VALUES(resource_type),
          skill_slug = VALUES(skill_slug),
          prerequisites = VALUES(prerequisites),
          effort_minutes = VALUES(effort_minutes),
          completion_condition = VALUES(completion_condition),
          provider = VALUES(provider),
          url_or_path = VALUES(url_or_path),
          is_offline_local = VALUES(is_offline_local),
          summary = VALUES(summary)`,
        [
          r.slug,
          r.title,
          r.resource_type,
          r.skill_slug,
          r.prerequisites,
          r.effort_minutes,
          r.completion_condition,
          r.provider,
          r.url_or_path,
          r.is_offline_local,
          r.summary,
        ]
      );
    }

    // 6. Demo Accounts covering all 4 Home states + Admin
    const studentHash = await bcrypt.hash('Student@123', 10);
    const adminHash = await bcrypt.hash('Admin@123', 10);

    const demoUsers = [
      ['aditi@careeratlas.edu', studentHash, 'Aditi K.', 'student'],
      ['kavya@careeratlas.edu', studentHash, 'Kavya M.', 'student'],
      ['rohan@careeratlas.edu', studentHash, 'Rohan V.', 'student'],
      ['priya@careeratlas.edu', studentHash, 'Priya S.', 'student'],
      ['admin@careeratlas.edu', adminHash, 'Dr. Meera Kulkarni', 'admin'],
    ];
    for (const [email, hash, name, role] of demoUsers) {
      await conn.execute(
        `INSERT INTO users (email, password_hash, full_name, role)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), role = VALUES(role)`,
        [email, hash, name, role]
      );
    }

    const [userRows] = await conn.query('SELECT id, email FROM users');
    const userIdByEmail = new Map(userRows.map((u) => [u.email, u.id]));
    const [assessRows] = await conn.query('SELECT id, slug FROM assessments WHERE is_active = 1');
    const assessIdBySlug = new Map(assessRows.map((a) => [a.slug, a.id]));

    // Aditi K.: Assessed MCA student with 82/100 Data Analyst match, NO saved plan yet -> Home "See why this fits"
    await seedFullDataAnalystStudent(
      conn,
      userIdByEmail.get('aditi@careeratlas.edu'),
      assessIdBySlug,
      skillIdBySlug,
      'seed-aditi',
      false
    );

    // Kavya M.: Returning MCA student with saved Data Analyst plan -> Home "Continue practice"
    await seedFullDataAnalystStudent(
      conn,
      userIdByEmail.get('kavya@careeratlas.edu'),
      assessIdBySlug,
      skillIdBySlug,
      'seed-kavya',
      true
    );

    // Rohan V.: Partly assessed BCA student with unfinished session -> Home "Continue where you left off"
    const rohanId = userIdByEmail.get('rohan@careeratlas.edu');
    await conn.execute(
      `INSERT INTO student_profiles (
        user_id, program, grading_scale, preferred_subjects_json,
        self_reported_skills_json, interests_json, abilities_json, career_goals_json,
        draft_step, is_profile_complete
      ) VALUES (?, 'BCA', 'NOT_ASSESSED', '["Web Technologies"]', '{}', '["building-interfaces"]', '[]', '[]', 2, 0)
      ON DUPLICATE KEY UPDATE
        program = 'BCA',
        grading_scale = 'NOT_ASSESSED',
        preferred_subjects_json = '["Web Technologies"]',
        interests_json = '["building-interfaces"]',
        draft_step = 2,
        is_profile_complete = 0`,
      [rohanId]
    );
    await conn.execute(
      `INSERT INTO profile_answers (user_id, question_key, value_json)
       VALUES (?, 'enjoy_activity', ?)
       ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
      [rohanId, JSON.stringify({ key: 'building-interfaces', label: 'Building websites' })]
    );
    const [rohanAtt] = await conn.query(
      "SELECT id FROM assessment_attempts WHERE user_id = ? AND status = 'in_progress' LIMIT 1",
      [rohanId]
    );
    if (!rohanAtt.length) {
      const numId = assessIdBySlug.get('numerical-reasoning');
      const [attIns] = await conn.execute(
        "INSERT INTO assessment_attempts (user_id, assessment_id, status) VALUES (?, ?, 'in_progress')",
        [rohanId, numId]
      );
      const [firstTwo] = await conn.query(
        'SELECT id FROM questions WHERE assessment_id = ? ORDER BY sort_order LIMIT 2',
        [numId]
      );
      for (const q of firstTwo) {
        await conn.execute(
          'INSERT IGNORE INTO attempt_answers (attempt_id, question_id, selected_option_key) VALUES (?, ?, "b")',
          [attIns.insertId, q.id]
        );
      }
    }

    // Priya S.: Fresh BCom student -> Home "What do you enjoy doing?"
    const priyaId = userIdByEmail.get('priya@careeratlas.edu');
    await conn.execute(
      `INSERT INTO student_profiles (
        user_id, program, grading_scale, preferred_subjects_json,
        self_reported_skills_json, interests_json, abilities_json, career_goals_json,
        draft_step, is_profile_complete
      ) VALUES (?, 'BCom', 'NOT_ASSESSED', '[]', '{}', '[]', '[]', '[]', 1, 0)
      ON DUPLICATE KEY UPDATE is_profile_complete = 0, draft_step = 1`,
      [priyaId]
    );
    await conn.execute('DELETE FROM profile_answers WHERE user_id = ?', [priyaId]);
    await conn.execute('DELETE FROM assessment_attempts WHERE user_id = ?', [priyaId]);
    await conn.execute('DELETE FROM roadmaps WHERE user_id = ?', [priyaId]);

    // Clear stale cached recommendation_runs for seeded users so fresh runs recompute with new schema
    for (const email of ['aditi@careeratlas.edu', 'kavya@careeratlas.edu', 'rohan@careeratlas.edu', 'priya@careeratlas.edu']) {
      await conn.execute('DELETE FROM recommendation_runs WHERE user_id = ?', [userIdByEmail.get(email)]);
    }

    // 7. Seed Synthetic Counselor Reviews from CSV fixture
    const csvPath = path.resolve(__dirname, '../../data/training/synthetic_training_reviews.csv');
    const csvRaw = await fs.readFile(csvPath, 'utf8');
    const records = parse(csvRaw, { columns: true, skip_empty_lines: true, trim: true });
    for (const r of records) {
      await conn.execute(
        `INSERT INTO counselor_reviews (
          anonymous_student_id, career_slug, feature_snapshot_date,
          skills_score, aptitude_score, interests_score, subjects_goals_score,
          evidence_coverage, reviewed_label, reviewer_source, review_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          skills_score = VALUES(skills_score),
          aptitude_score = VALUES(aptitude_score),
          interests_score = VALUES(interests_score),
          subjects_goals_score = VALUES(subjects_goals_score),
          evidence_coverage = VALUES(evidence_coverage),
          reviewed_label = VALUES(reviewed_label),
          reviewer_source = VALUES(reviewer_source),
          review_date = VALUES(review_date)`,
        [
          r.anonymous_student_id,
          r.career_slug,
          r.feature_snapshot_date,
          r.skills_score === '' ? null : Number(r.skills_score),
          r.aptitude_score === '' ? null : Number(r.aptitude_score),
          r.interests_score === '' ? null : Number(r.interests_score),
          r.subjects_goals_score === '' ? null : Number(r.subjects_goals_score),
          Number(r.evidence_coverage),
          r.reviewed_label === '' ? null : Number(r.reviewed_label),
          r.reviewer_source,
          r.review_date === '' ? null : r.review_date,
        ]
      );
    }

    console.log('[seed] Career Atlas guided journey seed complete.');
    console.log('  Fresh student (BCom):           priya@careeratlas.edu / Student@123');
    console.log('  Partly assessed student (BCA):  rohan@careeratlas.edu / Student@123');
    console.log('  Matched student (MCA, 82/100):  aditi@careeratlas.edu / Student@123');
    console.log('  Returning with plan (MCA):      kavya@careeratlas.edu / Student@123');
    console.log('  Administrator:                  admin@careeratlas.edu / Admin@123');
  } finally {
    await conn.end();
  }
}

seed().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});

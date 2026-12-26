# Career Atlas

**AI-Based Personalized Career Recommendation System for College Students**

Career Atlas is a full-stack college career guide designed for Indian college students (BCA, BSc, BCom, MCA and related degrees) to answer three questions in one visit:

1. **Which careers could suit me?**
2. **Which of my interests, skills, or answers explain the suggestion?**
3. **What can I try this week to prepare?**

---

## Architecture & Tech Stack

- **Frontend (`client/`):** React.js (JSX), Vite, React Router, Three.js / React Three Fiber (`three`, `@react-three/fiber`), and centralized design tokens:
  - **Visual palette:** Deep teal `#07594A` (primary actions and active navigation), soft sage `#ECF4E6` (cards, tool panels, and selected states), warm ivory `#FFFDF5` (page backgrounds).
  - **Typography:** Playfair Display Bold for page titles, section headings, and career names; Work Sans (`>= 16 px` body size) for prose, forms, buttons, and navigation, with local fallbacks.
  - **Sticky navigation & mobile access:** Shared sticky header across every student page with the Career Atlas logo (opens Home), five destinations (**Home**, **Explore Careers**, **Practice**, **3D Modules**, **My Plan**), and an **Account** menu (**My Profile**, **Administration** for admins, **Sign Out**). On tablets and phones (`360 px`+), desktop links collapse cleanly into a labeled **Menu** button with `>= 44 px` touch targets that closes on link selection, outside click, or `Escape` (returning keyboard focus to **Menu**).
  - **Accessible 3D visuals:** All nine 3D study modules plus the optional 3D Student Guide render recognizable desk objects with purposeful action-driven animations, automatic still-pose adaptation under `prefers-reduced-motion: reduce`, and crisp SVG fallbacks whenever WebGL is unavailable.
- **Application API (`server/`):** Node.js and Express with parameterized `mysql2` queries, `bcryptjs` password hashing, signed `HttpOnly` cookie + Bearer authentication with per-session IDs, student ownership and admin role enforcement, server-side assessment grading with plain-English answer explanations, practice studio checklists, offline dataset/guide downloads, and idempotent submission and completion endpoints.
- **Recommendation & ML Service (`ml-service/`):** Python, FastAPI, Pandas, NumPy, and scikit-learn (`SimpleImputer(strategy="median", add_indicator=True)` → `StandardScaler` → `LogisticRegression`), plus a simulation-based "Ask the next useful question" selector and traceable evidence template generator.
- **Database (`database/`):** MySQL / MariaDB with versioned SQL migrations (`001`–`005`), a consolidated [database/schema.sql](database/schema.sql), and an idempotent seed script.

---

## Interactive 3D Modules & Student Guide

Open the filterable **3D Modules** gallery (`/modules` — filters: **All Modules**, **Explore**, **Practice**, **Plan**) from any page, or use each module right on its relevant page:

1. **Career Compass** (Home hero, Explore Careers, Gallery) — Engraved ivory dial and brushed-metal rim; select any seeded role to turn the needle and update the role overview.
2. **Interest Lens** (Explore Careers, Gallery) — Clear-glass magnifier; choose an enjoyable activity to reveal a matching career, explain the connection, and save the preference to My Profile.
3. **Aptitude Check** (Practice, Gallery) — Desk clipboard; three sample number and pattern questions with instant plain-English feedback, final score, restart, and link to the full saved Numerical Reasoning assessment.
4. **Skill Lab** (Practice, Gallery) — Desk laptop + two dataset tiles (`departments.csv` and `students.csv`); animates the tiles together on SQL join execution, shows sample data, hint, worked 5-row result including **BA Economics (0 students)**, and idempotent sample practice completion.
5. **Skill Bridge** (Career Details, Gallery) — Bridge from demonstrated skill level to career target level; distinguishes demonstrated, self-reported, and unknown levels, offering practice for known gaps or a quick skill check when unassessed.
6. **Project Studio** (Practice, Gallery) — Spiral-bound college notebook; includes **College Enrollment Dashboard**, **Responsive Campus Page**, and **Registration Test Plan**, each with a goal, deliverables, and persistent checklist saved in MySQL.
7. **Learning Trail** (My Plan, Gallery) — Stepping-stone trail showing **Complete**, **Next**, and **Upcoming** plan steps; moves the 3D progress marker once task completion saves.
8. **Progress Journal** (My Plan, Gallery) — Open hardcover journal listing completed tasks, submitted assessment history (with expandable plain-English answer explanations), demonstrated skills, and skills still needing a check.
9. **Resource Shelf** (Practice, Gallery) — Study bookshelf with working offline downloads for `students.csv`, `departments.csv`, and `sql-joins-quick-guide.md` linked directly to the SQL exercise.
10. **Student Guide** (Optional dock across pages + Gallery card) — 3D student character that waves on the first visit and nods when a plan is saved, with persistent **Hide guide / Show guide** controls and a calm still pose under reduced motion.

---

## Quick Setup (Windows & Linux)

### 1. Prerequisites
- **Node.js** 20+ (tested on Node v24.15.0)
- **Python** 3.11+ (tested on Python 3.14.4)
- **MySQL 8.0** or **MariaDB 10.4+** running locally on port `3306`

### 2. Configure Environment
Copy `.env.example` to `.env` in the repository root and update database credentials if needed:

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**Linux / macOS:**
```bash
cp .env.example .env
```

### 3. Install Dependencies
**Windows (PowerShell — use `npm.cmd` if PowerShell blocks `npm.ps1`):**
```powershell
npm.cmd --prefix server install
npm.cmd --prefix client install
python -m venv ml-service\.venv
ml-service\.venv\Scripts\pip.exe install -r ml-service\requirements.txt
```

**Linux / macOS:**
```bash
npm --prefix server install
npm --prefix client install
python3 -m venv ml-service/.venv
ml-service/.venv/bin/pip install -r ml-service/requirements.txt
```

### 4. Run Database Migrations & Seed Demo Data
```powershell
# Windows PowerShell (use npm on Linux/macOS)
npm.cmd run migrate
npm.cmd run seed
```
*(You can also import `database/schema.sql` directly into MySQL / phpMyAdmin before running `npm.cmd run seed`.)*

### 5. Train the Demo ML Model (Optional — Catalog Matcher Runs Without It)
**Windows:**
```powershell
cd ml-service
.\.venv\Scripts\python.exe -m app.cli train
.\.venv\Scripts\python.exe -m app.cli evaluate
cd ..
```

**Linux / macOS:**
```bash
cd ml-service
./.venv/bin/python -m app.cli train
./.venv/bin/python -m app.cli evaluate
cd ..
```

### 6. Start All Three Services Locally

Open three terminals from the project root:

**Terminal 1 — Python FastAPI Recommendation Service (`http://127.0.0.1:8000`):**
- Windows:
  ```powershell
  ml-service\.venv\Scripts\uvicorn.exe app.main:app --app-dir ml-service --host 127.0.0.1 --port 8000
  ```
- Linux / macOS:
  ```bash
  ml-service/.venv/bin/uvicorn app.main:app --app-dir ml-service --host 127.0.0.1 --port 8000
  ```

**Terminal 2 — Node.js / Express API (`http://127.0.0.1:4000`):**
```powershell
# Windows (use npm on Linux/macOS)
npm.cmd --prefix server run dev
```

**Terminal 3 — React + Vite Frontend (`http://localhost:5173`):**
```powershell
# Windows (use npm on Linux/macOS)
npm.cmd --prefix client run dev
```

Open `http://localhost:5173` in your browser.

---

## Seeded Demo Accounts (Created by `npm run seed`)

| Account | Email | Password | Home State & Seeded Journey |
| :--- | :--- | :--- | :--- |
| **Fresh Student (BCom)** | `priya@careeratlas.edu` | `Student@123` | `new_student` — Home shows Career Compass hero and *"What do you enjoy doing?"* |
| **Partly Assessed (BCA)** | `rohan@careeratlas.edu` | `Student@123` | `unfinished_session` — Home shows *"Continue where you left off"* with 2 saved answers in Numerical reasoning |
| **Matched Student (MCA)** | `aditi@careeratlas.edu` | `Student@123` | `suggested_career` — Data Analyst (`82/100`), *"Find patterns in data and explain what they mean."*, *"You said you like finding patterns. You also answered 4 of 5 chart questions correctly."*, **See why this fits** |
| **Returning with Plan (MCA)** | `kavya@careeratlas.edu` | `Student@123` | `active_plan` — Home puts *"Join two college datasets · 25 min"* first with **Continue practice** |
| **Administrator** | `admin@careeratlas.edu` | `Admin@123` | Role-protected Administration console (careers, skill targets, questions, resources, counselor reviews, ML config) |

---

## Automated Tests & Verification Commands

```powershell
# Python recommendation engine & grouped ML evaluation tests
ml-service\.venv\Scripts\pytest.exe -v ml-service\tests

# Full-stack Express + MySQL + FastAPI integration tests
npm.cmd run test:server

# Production Vite frontend build
npm.cmd run build:client
```

---

## Project Viva Guide: Data, Model, Fallback & Limitations

### 1. What Data Uses Demo Fixtures vs. Live User State?
- **Live Student Data (MySQL):** User accounts, one-question-at-a-time profile answers (`profile_answers`), assessment attempts and answers, saved recommendation runs (`recommendation_runs` / `recommendation_results`), roadmaps and idempotent milestone completions, Project Studio checklists (`project_checklist_progress`), sample practice completions (`sample_practice_completions`), and Student Guide visibility (`student_profiles.guide_hidden`).
- **Demo / Synthetic Fixtures (Clearly Labeled):**
  - The 5 seeded demo accounts (`priya`, `rohan`, `aditi`, `kavya`, `admin`), 6 career profiles, 11 skills, 11 assessments, and 11 resources created by `database/seeds/seed.js`.
  - The two fictional offline college CSV datasets (`data/exercises/students.csv` and `data/exercises/departments.csv`).
  - The 324-row counselor review CSV (`data/training/synthetic_training_reviews.csv`) used to demonstrate grouped ML training and evaluation locally.

### 2. Explainable Recommendation Engine & Privacy Guardrails
- **Four Configurable Catalog Factors (0–100):** Demonstrated skills (`40%`), Aptitude (`25%`), Interests (`20%`), Subjects & goals (`15%`).
- **Missing vs. Explicit Zero:** Unanswered items remain unknown (`NULL`), lowering **evidence coverage** rather than counting as zero. Explicit zero answers (`0/5` or `0/4`) count as observed evidence. Partial evidence renormalizes observed weights and labels results **provisional**.
- **Fixed Scoring Verification:** For `Aditi K.` on `Data Analyst`, factor scores `75`, `88`, `90`, and `80` with initial weights `0.40 / 0.25 / 0.20 / 0.15` produce **`82 / 100`** (`30 + 22 + 18 + 12`).
- **Privacy Guardrails:** Recommendation snapshots and ML CSV imports strictly exclude names, email, caste, religion, and gender, joining and splitting only on `anonymous_student_id`.

### 3. Trainable Model, Held-Out Comparison & Automatic Fallback
- **Disjoint Student Splits:** `GroupShuffleSplit` groups strictly by `anonymous_student_id` across train (27 students), validation (10 students), and held-out test (11 students) partitions so no student crosses splits.
- **Baseline Comparison:** Evaluated on the same held-out test students and candidate roles (`6.0` roles/student) reporting **Precision@3**, **NDCG@3**, ROC-AUC, and explicit handling of zero-positive students. Because the learned demo model does not outperform the catalog matcher on the synthetic fixture (`NDCG@3 = 1.0` vs `1.0`, `Precision@3 = 0.3333` vs `0.3333`, `ROC-AUC = 0.9982` vs `1.0`), **catalog baseline remains the default**, while `learned_demo` is clearly labeled as demonstration mode.
- **Safe Fallback:** Missing or unreadable model artifacts automatically return `active_method: "catalog_baseline"` with `fallback_triggered: true` so student guidance never breaks.

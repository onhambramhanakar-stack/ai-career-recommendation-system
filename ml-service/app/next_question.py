import copy
from typing import Any, Dict, List, Optional

from .baseline import INTEREST_PHRASES, evaluate_catalog_baseline
from .schemas import (
    CareerCatalogInput,
    DemonstratedSkillInput,
    InterestObservationInput,
    ScoringConfigInput,
    StudentSnapshotInput,
)

TIE_MARGIN_POINTS = 3.0


def detect_tied_careers(ranked_matches: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """If the top two eligible visible careers are similarly supported, offer both
    and ask a concrete preference question without inventing a tie-break reason."""
    if len(ranked_matches) < 2:
        return None
    first, second = ranked_matches[0], ranked_matches[1]
    if first.get("fit_score") is None or second.get("fit_score") is None:
        return None
    margin = abs(float(first["fit_score"]) - float(second["fit_score"]))
    if margin > TIE_MARGIN_POINTS:
        return None

    phrase1 = first.get("preference_phrase") or f"work as a {first['title']}"
    phrase2 = second.get("preference_phrase") or f"work as a {second['title']}"

    return {
        "is_tied": True,
        "margin_points": round(margin, 2),
        "careers": [
            {
                "career_slug": first["career_slug"],
                "title": first["title"],
                "short_tagline": first["short_tagline"],
                "display_fit_score": first["display_fit_score"],
                "reason_line": first["reason_line"],
                "preference_phrase": phrase1,
            },
            {
                "career_slug": second["career_slug"],
                "title": second["title"],
                "short_tagline": second["short_tagline"],
                "display_fit_score": second["display_fit_score"],
                "reason_line": second["reason_line"],
                "preference_phrase": phrase2,
            },
        ],
        "explanation": (
            f"Your evidence supports {first['title']} and {second['title']} almost equally "
            f"(within {round(margin, 1)} points). Neither role has a clear lead yet."
        ),
        "preference_question": f"Would you rather {phrase1} or {phrase2}?",
        "options": [
            {"key": first["career_slug"], "label": phrase1[0].upper() + phrase1[1:], "career_slug": first["career_slug"]},
            {"key": second["career_slug"], "label": phrase2[0].upper() + phrase2[1:], "career_slug": second["career_slug"]},
        ],
    }


def _simulate_candidate_impact(
    student: StudentSnapshotInput,
    careers: List[CareerCatalogInput],
    config: ScoringConfigInput,
    base_result: Dict[str, Any],
    mutators: List[Any],
) -> Dict[str, Any]:
    """Simulate each documented answer option against a temporary copy of the profile."""
    base_top = base_result.get("top_career_slug")
    base_order = base_result.get("displayed_ranking", [])[:3]
    base_scores = {
        e["career_slug"]: float(e["fit_score"])
        for e in base_result.get("all_evaluations", [])
        if e.get("fit_score") is not None
    }
    base_cov = {
        e["career_slug"]: float(e["evidence_coverage"])
        for e in base_result.get("all_evaluations", [])
    }

    leader_changed = False
    order_changed = False
    max_margin_shift = 0.0
    max_cov_gain = 0.0

    for mutate in mutators:
        sim_student = copy.deepcopy(student)
        mutate(sim_student)
        sim_res = evaluate_catalog_baseline(sim_student, careers, config)
        sim_top = sim_res.get("top_career_slug")
        sim_order = sim_res.get("displayed_ranking", [])[:3]

        if base_top and sim_top and sim_top != base_top:
            leader_changed = True
        if base_order and sim_order and sim_order != base_order:
            order_changed = True

        sim_scores = {
            e["career_slug"]: float(e["fit_score"])
            for e in sim_res.get("all_evaluations", [])
            if e.get("fit_score") is not None
        }
        sim_cov = {
            e["career_slug"]: float(e["evidence_coverage"])
            for e in sim_res.get("all_evaluations", [])
        }

        if len(base_order) >= 2:
            c1, c2 = base_order[0], base_order[1]
            old_m = base_scores.get(c1, 0.0) - base_scores.get(c2, 0.0)
            new_m = sim_scores.get(c1, 0.0) - sim_scores.get(c2, 0.0)
            max_margin_shift = max(max_margin_shift, abs(new_m - old_m))

        cov_gain = sum(max(0.0, sim_cov.get(slug, 0.0) - base_cov.get(slug, 0.0)) for slug in base_cov)
        max_cov_gain = max(max_cov_gain, cov_gain)

    impact = (
        (100.0 if leader_changed else 0.0)
        + (40.0 if order_changed else 0.0)
        + max_margin_shift * 3.0
        + max_cov_gain * 25.0
    )
    return {
        "impact": round(impact, 3),
        "leader_changed": leader_changed,
        "order_changed": order_changed,
        "max_margin_shift": round(max_margin_shift, 2),
        "coverage_gain": round(max_cov_gain, 4),
    }


def select_next_useful_question(
    student: StudentSnapshotInput,
    careers: List[CareerCatalogInput],
    config: ScoringConfigInput,
    base_result: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    """Rank unanswered items by simulated order-change impact (or missing high-weight coverage
    when too little information exists), adjusted for time needed to answer."""
    skipped = set(student.skipped_candidate_ids or [])
    candidates: List[Dict[str, Any]] = []

    # 1. Short profile starter questions (20-35 seconds)
    if not student.enjoy_activity_key and "profile:enjoy_activity" not in skipped:
        def _mut_enjoy(tag: str):
            def _fn(s: StudentSnapshotInput):
                s.enjoy_activity_key = tag
                s.interest_ratings[tag] = InterestObservationInput(rating=5.0)
            return _fn

        candidates.append({
            "candidate_id": "profile:enjoy_activity",
            "kind": "profile_question",
            "question_key": "enjoy_activity",
            "title": "What do you enjoy doing?",
            "why_it_helps": "Helps narrow down which everyday work activities fit you right away (takes about 20 seconds).",
            "estimated_seconds": 20,
            "estimated_minutes": 1,
            "route": "/profile",
            "options": [
                {"key": "finding-patterns", "label": "Finding patterns in numbers"},
                {"key": "building-interfaces", "label": "Building websites"},
                {"key": "analytical-problem-solving", "label": "Helping people solve problems"},
                {"key": "user-research", "label": "Designing clear screens"},
                {"key": "quality-verification", "label": "Testing apps to catch bugs"},
                {"key": "marketing-campaigns", "label": "Planning and measuring campaigns"},
            ],
            "mutators": [_mut_enjoy("finding-patterns"), _mut_enjoy("building-interfaces"), _mut_enjoy("marketing-campaigns")],
        })

    if not student.preferred_subjects and "profile:known_subject_or_task" not in skipped:
        def _mut_subj(subjs: List[str]):
            def _fn(s: StudentSnapshotInput):
                s.preferred_subjects = list(subjs)
            return _fn

        candidates.append({
            "candidate_id": "profile:known_subject_or_task",
            "kind": "profile_question",
            "question_key": "known_subject_or_task",
            "title": "Which college subject or task do you already feel comfortable with?",
            "why_it_helps": "Fills part of the subjects and goals factor across every role in under 30 seconds.",
            "estimated_seconds": 25,
            "estimated_minutes": 1,
            "route": "/profile",
            "options": [
                {"key": "Database Management", "label": "Database Management / SQL"},
                {"key": "Statistics", "label": "Statistics or Business Maths"},
                {"key": "Web Technologies", "label": "Web Technologies (HTML, CSS, JS)"},
                {"key": "Software Testing", "label": "Software Testing and QA"},
                {"key": "Business Communication", "label": "Business Communication or Economics"},
                {"key": "Human-Computer Interaction", "label": "UI Design / HCI"},
            ],
            "mutators": [_mut_subj(["Database Management", "Statistics"]), _mut_subj(["Web Technologies", "Human-Computer Interaction"])],
        })

    if not student.goal_tags and "profile:want_to_try" not in skipped:
        def _mut_goal(goal: str):
            def _fn(s: StudentSnapshotInput):
                s.goal_tags = [goal]
            return _fn

        candidates.append({
            "candidate_id": "profile:want_to_try",
            "kind": "profile_question",
            "question_key": "want_to_try",
            "title": "What is one kind of work you would like to try this semester?",
            "why_it_helps": "Connects your stated goal to matching career paths in about 25 seconds.",
            "estimated_seconds": 25,
            "estimated_minutes": 1,
            "route": "/profile",
            "options": [
                {"key": "explore-data-trends", "label": "Analyze data and explain trends"},
                {"key": "build-web-apps", "label": "Build interactive web pages"},
                {"key": "support-decisions", "label": "Turn business questions into clear metrics"},
                {"key": "verify-quality", "label": "Test software and catch edge-case bugs"},
                {"key": "design-user-experiences", "label": "Sketch simple user screens"},
                {"key": "grow-digital-reach", "label": "Run and measure a campus campaign"},
            ],
            "mutators": [_mut_goal("explore-data-trends"), _mut_goal("build-web-apps"), _mut_goal("support-decisions")],
        })

    # 2. Single unanswered interest tags (15 seconds each)
    seen_interest_tags = set()
    for career in careers:
        for tag in career.interest_tags:
            if tag in seen_interest_tags:
                continue
            seen_interest_tags.add(tag)
            cid = f"interest:{tag}"
            if tag not in student.interest_ratings and cid not in skipped:
                def _mut_int(t_name: str, val: float):
                    def _fn(s: StudentSnapshotInput):
                        s.interest_ratings[t_name] = InterestObservationInput(rating=val)
                    return _fn

                phrase = INTEREST_PHRASES.get(tag, tag.replace("-", " "))
                candidates.append({
                    "candidate_id": cid,
                    "kind": "interest_question",
                    "interest_tag": tag,
                    "title": f"How much do you enjoy {phrase}?",
                    "why_it_helps": f"One quick preference answer (15 sec) that directly affects roles involving {phrase}.",
                    "estimated_seconds": 15,
                    "estimated_minutes": 1,
                    "route": "/assessments/interests",
                    "options": [
                        {"key": "0", "label": "Not at all (0 of 5)", "value": 0},
                        {"key": "2", "label": "Somewhat (2 of 5)", "value": 2},
                        {"key": "4", "label": "Quite a bit (4 of 5)", "value": 4},
                        {"key": "5", "label": "Very much (5 of 5)", "value": 5},
                    ],
                    "mutators": [_mut_int(tag, 0.0), _mut_int(tag, 5.0)],
                })

    # 3. Missing core assessments (skills, numerical, logical/verbal)
    if not student.demonstrated_skills and "assessment:technical-skills" not in skipped:
        def _mut_tech(sql_lvl: int, web_lvl: int):
            def _fn(s: StudentSnapshotInput):
                s.demonstrated_skills["sql-basics"] = DemonstratedSkillInput(level=sql_lvl)
                s.demonstrated_skills["sql-joins"] = DemonstratedSkillInput(level=sql_lvl)
                s.demonstrated_skills["spreadsheets-cleaning"] = DemonstratedSkillInput(level=sql_lvl)
                s.demonstrated_skills["statistics-basics"] = DemonstratedSkillInput(level=sql_lvl)
                s.demonstrated_skills["html-css-js"] = DemonstratedSkillInput(level=web_lvl)
            return _fn

        candidates.append({
            "candidate_id": "assessment:technical-skills",
            "kind": "assessment",
            "assessment_slug": "technical-skills",
            "title": "Take the technical skills check",
            "why_it_helps": "Demonstrated skills carry 40% of catalog fit across all six roles (about 10 min).",
            "estimated_seconds": 600,
            "estimated_minutes": 10,
            "route": "/assessments/technical-skills",
            "options": [],
            "mutators": [_mut_tech(3, 1), _mut_tech(1, 3)],
        })

    if student.aptitude_scores.get("numerical") is None and "assessment:numerical-reasoning" not in skipped:
        def _mut_num(val: float):
            def _fn(s: StudentSnapshotInput):
                s.aptitude_scores["numerical"] = val
            return _fn

        candidates.append({
            "candidate_id": "assessment:numerical-reasoning",
            "kind": "assessment",
            "assessment_slug": "numerical-reasoning",
            "title": "Take the numerical reasoning check",
            "why_it_helps": "Includes 5 chart questions and 5 short numerical problems covering the largest share of analytical aptitude (10 min).",
            "estimated_seconds": 600,
            "estimated_minutes": 10,
            "route": "/assessments/numerical-reasoning",
            "options": [],
            "mutators": [_mut_num(40.0), _mut_num(95.0)],
        })

    if student.aptitude_scores.get("logical") is None and "assessment:logical-verbal-reasoning" not in skipped:
        def _mut_lv(log_v: float, verb_v: float):
            def _fn(s: StudentSnapshotInput):
                s.aptitude_scores["logical"] = log_v
                s.aptitude_scores["verbal"] = verb_v
            return _fn

        candidates.append({
            "candidate_id": "assessment:logical-verbal-reasoning",
            "kind": "assessment",
            "assessment_slug": "logical-verbal-reasoning",
            "title": "Take logical and verbal reasoning",
            "why_it_helps": "Completes logical and verbal aptitude coverage across technical, business and design roles (8 min).",
            "estimated_seconds": 480,
            "estimated_minutes": 8,
            "route": "/assessments/logical-verbal-reasoning",
            "options": [],
            "mutators": [_mut_lv(95.0, 50.0), _mut_lv(50.0, 95.0)],
        })

    # 4. Individual unassessed skill quick checks (4 min each)
    reassess_map = student.available_reassessments or {}
    unassessed_skills = set()
    for career in careers:
        for req in career.required_skills:
            if req.skill_slug not in student.demonstrated_skills and req.skill_slug not in unassessed_skills:
                unassessed_skills.add(req.skill_slug)
                slug = reassess_map.get(req.skill_slug)
                if not slug:
                    continue
                cid = f"assessment:{slug}"
                if cid in skipped:
                    continue

                def _mut_sk(sk: str, lvl: int):
                    def _fn(s: StudentSnapshotInput):
                        s.demonstrated_skills[sk] = DemonstratedSkillInput(level=lvl)
                    return _fn

                candidates.append({
                    "candidate_id": cid,
                    "kind": "assessment",
                    "assessment_slug": slug,
                    "skill_slug": req.skill_slug,
                    "title": f"Try a quick check for {req.skill_name}",
                    "why_it_helps": f"{req.skill_name} has no assessment yet. A 4-minute check removes provisional uncertainty.",
                    "estimated_seconds": 240,
                    "estimated_minutes": 4,
                    "route": f"/assessments/{slug}",
                    "options": [],
                    "mutators": [_mut_sk(req.skill_slug, 0), _mut_sk(req.skill_slug, 4)],
                })

    if not candidates:
        return None

    is_insufficient = base_result.get("status") == "insufficient_evidence"
    scored: List[Dict[str, Any]] = []

    for cand in candidates:
        sim = _simulate_candidate_impact(student, careers, config, base_result, cand["mutators"])
        minutes = max(cand["estimated_seconds"] / 60.0, 0.25)

        if is_insufficient:
            # Prefer short questions that fill high-weight missing areas first
            # Onboarding starter questions come before long assessments for fresh accounts
            starter_boost = 4.0 if cand["candidate_id"] == "profile:enjoy_activity" else (
                2.5 if cand["candidate_id"] in ("profile:known_subject_or_task", "profile:want_to_try") else 1.0
            )
            utility = ((sim["coverage_gain"] * 100.0 + 1.0) / minutes) * starter_boost
        else:
            utility = sim["impact"] / minutes

        scored.append({
            "candidate_id": cand["candidate_id"],
            "kind": cand["kind"],
            "question_key": cand.get("question_key"),
            "interest_tag": cand.get("interest_tag"),
            "assessment_slug": cand.get("assessment_slug"),
            "skill_slug": cand.get("skill_slug"),
            "title": cand["title"],
            "why_it_helps": cand["why_it_helps"],
            "estimated_minutes": cand["estimated_minutes"],
            "route": cand["route"],
            "options": cand.get("options", []),
            "can_skip": True,
            "utility_score": round(utility, 3),
            "simulation": sim,
        })

    scored.sort(key=lambda c: (-c["utility_score"], c["estimated_minutes"], c["candidate_id"]))
    return scored[0]

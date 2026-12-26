from typing import Dict, List, Optional, Tuple, Any
from .schemas import (
    AptitudeDomainInput,
    CareerCatalogInput,
    InterestObservationInput,
    ScoringConfigInput,
    SelfReportedSkillInput,
    StudentSnapshotInput,
)

FACTOR_LABELS = {
    "skills": "Demonstrated skills",
    "aptitude": "Aptitude",
    "interests": "Interests",
    "subjects_goals": "Subjects and goals",
}

INTEREST_PHRASES = {
    "finding-patterns": "finding patterns",
    "analytical-problem-solving": "breaking down problems with evidence",
    "working-with-numbers": "working with numbers",
    "communicating-insights": "explaining what numbers mean",
    "business-strategy": "framing business goals and processes",
    "building-interfaces": "building websites and interfaces",
    "visual-craft": "refining visual layout and readability",
    "quality-verification": "testing software for bugs",
    "user-research": "researching how people use screens",
    "marketing-campaigns": "planning and measuring digital campaigns",
}

DEFAULT_REASSESSMENTS = {
    "sql-joins": "sql-joins-reassessment",
    "data-storytelling": "data-storytelling-check",
    "requirements-analysis": "requirements-check",
    "react-ui": "react-ui-check",
    "software-testing": "qa-testing-check",
    "ui-wireframing": "ux-wireframing-check",
    "campaign-analytics": "marketing-analytics-check",
}


def _normalize_weights(raw_weights: Dict[str, float]) -> Dict[str, float]:
    keys = ["skills", "aptitude", "interests", "subjects_goals"]
    cleaned = {k: max(0.0, float(raw_weights.get(k, 0.0))) for k in keys}
    total = sum(cleaned.values())
    if total <= 0:
        return {"skills": 0.40, "aptitude": 0.25, "interests": 0.20, "subjects_goals": 0.15}
    return {k: v / total for k, v in cleaned.items()}


def _unpack_self_skill(raw: Any) -> Tuple[Optional[int], Optional[str]]:
    if raw is None:
        return None, None
    if isinstance(raw, SelfReportedSkillInput):
        return raw.level, raw.record_id
    if isinstance(raw, dict):
        return raw.get("level"), raw.get("record_id")
    return int(raw), None


def _unpack_aptitude(raw: Any) -> Tuple[Optional[float], Optional[str], Optional[int], Optional[int]]:
    if raw is None:
        return None, None, None, None
    if isinstance(raw, AptitudeDomainInput):
        return raw.score, raw.attempt_id, raw.correct_count, raw.total_count
    if isinstance(raw, dict):
        return raw.get("score"), raw.get("attempt_id"), raw.get("correct_count"), raw.get("total_count")
    return float(raw), None, None, None


def _unpack_interest(raw: Any) -> Tuple[Optional[float], Optional[str], Optional[str]]:
    if raw is None:
        return None, None, None
    if isinstance(raw, InterestObservationInput):
        return raw.rating, raw.record_id, raw.source_label
    if isinstance(raw, dict):
        return raw.get("rating"), raw.get("record_id"), raw.get("source_label")
    return float(raw), None, None


def _compute_skills_factor(
    student: StudentSnapshotInput, career: CareerCatalogInput
) -> Tuple[
    Optional[float],
    float,
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[str],
    Dict[str, Any],
]:
    total_weight = sum(req.importance_weight for req in career.required_skills)
    observed_weight = 0.0
    weighted_ratio_sum = 0.0
    skill_details: List[Dict[str, Any]] = []
    strengths: List[Dict[str, Any]] = []
    gaps: List[Dict[str, Any]] = []
    missing_evidence: List[Dict[str, Any]] = []
    contradictions: List[Dict[str, Any]] = []
    evidence_ids: List[str] = []

    reassess_map = {**DEFAULT_REASSESSMENTS, **(student.available_reassessments or {})}

    for req in career.required_skills:
        demo = student.demonstrated_skills.get(req.skill_slug)
        demo_level = demo.level if demo and demo.level is not None else None
        demo_source = demo.evidence_source if demo and demo.evidence_source else None
        demo_record_id = demo.record_id if demo else None
        demo_attempt_id = demo.attempt_id if demo else None

        self_level, self_record_id = _unpack_self_skill(student.self_reported_skills.get(req.skill_slug))
        recheck_slug = reassess_map.get(req.skill_slug)

        if demo_record_id:
            evidence_ids.append(demo_record_id)
        if demo_attempt_id:
            evidence_ids.append(demo_attempt_id)

        if demo_level is not None:
            ratio = min(1.0, max(0.0, float(demo_level) / float(req.target_level)))
            observed_weight += req.importance_weight
            weighted_ratio_sum += req.importance_weight * ratio
            is_gap = demo_level < req.target_level
            status = "gap" if is_gap else "strength"

            entry = {
                "skill_slug": req.skill_slug,
                "skill_name": req.skill_name,
                "target_level": req.target_level,
                "importance_weight": req.importance_weight,
                "demonstrated_level": demo_level,
                "self_reported_level": self_level,
                "evidence_source": demo_source or "Technical skills check",
                "record_id": demo_record_id,
                "attempt_id": demo_attempt_id,
                "self_report_record_id": self_record_id,
                "recheck_assessment_slug": recheck_slug,
                "status": status,
                "gap_levels": max(0, req.target_level - demo_level),
            }
            skill_details.append(entry)
            if is_gap:
                gaps.append(entry)
            else:
                strengths.append(entry)

            # Detect contradiction between self-report and measured quiz evidence
            if self_level is not None and abs(self_level - demo_level) >= 1:
                if self_record_id:
                    evidence_ids.append(self_record_id)
                contradictions.append({
                    "skill_slug": req.skill_slug,
                    "skill_name": req.skill_name,
                    "self_reported_level": self_level,
                    "demonstrated_level": demo_level,
                    "self_report_record_id": self_record_id or f"profile_answer:self_skills:{req.skill_slug}",
                    "measured_record_id": demo_attempt_id or demo_record_id or f"skills_check:{req.skill_slug}",
                    "message": (
                        f"You said your {req.skill_name} level is {self_level} of 4, "
                        f"while in your skills check you demonstrated {demo_level} of 4."
                    ),
                    "recheck_assessment_slug": recheck_slug or "technical-skills",
                })
        else:
            entry = {
                "skill_slug": req.skill_slug,
                "skill_name": req.skill_name,
                "target_level": req.target_level,
                "importance_weight": req.importance_weight,
                "demonstrated_level": None,
                "self_reported_level": self_level,
                "evidence_source": "Not assessed yet",
                "record_id": None,
                "attempt_id": None,
                "self_report_record_id": self_record_id,
                "recheck_assessment_slug": recheck_slug,
                "status": "unassessed",
                "gap_levels": req.target_level,
            }
            skill_details.append(entry)
            gaps.append(entry)
            missing_evidence.append({
                "kind": "skill",
                "skill_slug": req.skill_slug,
                "skill_name": req.skill_name,
                "target_level": req.target_level,
                "self_reported_level": self_level,
                "assessment_slug": recheck_slug or "technical-skills",
                "prompt_label": f"Try a quick check for {req.skill_name}",
            })

    coverage = (observed_weight / total_weight) if total_weight > 0 else 0.0
    score = (weighted_ratio_sum / observed_weight) * 100.0 if observed_weight > 0 else None

    # Known assessed gaps first (by deficit * importance), then unassessed skills
    gaps.sort(
        key=lambda g: (
            0 if g["demonstrated_level"] is not None else 1,
            -g["gap_levels"] * g["importance_weight"],
            -g["importance_weight"],
            g["skill_slug"],
        )
    )

    evidence = {
        "observed_weight": round(observed_weight, 4),
        "total_weight": round(total_weight, 4),
        "skills": skill_details,
        "source_label": (
            "Skills check"
            if any(s["demonstrated_level"] is not None for s in skill_details)
            else "Not assessed yet"
        ),
    }
    return score, coverage, strengths, gaps, missing_evidence, contradictions, evidence_ids, evidence


def _compute_aptitude_factor(
    student: StudentSnapshotInput, career: CareerCatalogInput
) -> Tuple[Optional[float], float, List[Dict[str, Any]], List[str], Dict[str, Any]]:
    total_weight = sum(max(0.0, float(w)) for w in career.aptitude_weights.values())
    observed_weight = 0.0
    weighted_sum = 0.0
    domains = []
    missing: List[Dict[str, Any]] = []
    evidence_ids: List[str] = []
    strongest_domain = None
    strongest_score = -1.0

    for domain, raw_w in career.aptitude_weights.items():
        w = max(0.0, float(raw_w))
        val, attempt_id, corr, tot = _unpack_aptitude(student.aptitude_scores.get(domain))
        if val is not None:
            score_val = max(0.0, min(100.0, float(val)))
            observed_weight += w
            weighted_sum += w * score_val
            if attempt_id:
                evidence_ids.append(attempt_id)
            domains.append({
                "domain": domain,
                "weight": w,
                "score": round(score_val, 2),
                "correct_count": corr,
                "total_count": tot,
                "attempt_id": attempt_id,
                "observed": True,
            })
            if score_val > strongest_score:
                strongest_score = score_val
                strongest_domain = domain
        else:
            domains.append({"domain": domain, "weight": w, "score": None, "observed": False})
            missing.append({
                "kind": "aptitude",
                "domain": domain,
                "assessment_slug": "numerical-reasoning" if domain == "numerical" else "logical-verbal-reasoning",
                "prompt_label": f"Try the {domain} reasoning check",
            })

    coverage = (observed_weight / total_weight) if total_weight > 0 else 0.0
    score = (weighted_sum / observed_weight) if observed_weight > 0 else None

    pretty_domain = f"{strongest_domain.capitalize()} reasoning" if strongest_domain else "Not assessed yet"
    return score, coverage, missing, evidence_ids, {"domains": domains, "source_label": pretty_domain}


def _compute_interests_factor(
    student: StudentSnapshotInput, career: CareerCatalogInput
) -> Tuple[Optional[float], float, List[Dict[str, Any]], List[str], Dict[str, Any]]:
    total_tags = len(career.interest_tags)
    observed_scores: List[float] = []
    tag_details = []
    missing: List[Dict[str, Any]] = []
    evidence_ids: List[str] = []
    strongest_tag = None
    strongest_score = -1.0
    strongest_record_id = None

    for tag in career.interest_tags:
        rating, record_id, source_label = _unpack_interest(student.interest_ratings.get(tag))
        if rating is not None:
            clamped = max(0.0, min(5.0, float(rating)))
            pct = (clamped / 5.0) * 100.0
            observed_scores.append(pct)
            if record_id:
                evidence_ids.append(record_id)
            tag_details.append({
                "tag": tag,
                "phrase": INTEREST_PHRASES.get(tag, tag.replace("-", " ")),
                "rating": clamped,
                "score": round(pct, 2),
                "record_id": record_id,
                "source_label": source_label or "Interest check",
                "observed": True,
            })
            if pct > strongest_score:
                strongest_score = pct
                strongest_tag = tag
                strongest_record_id = record_id
        else:
            tag_details.append({
                "tag": tag,
                "phrase": INTEREST_PHRASES.get(tag, tag.replace("-", " ")),
                "rating": None,
                "score": None,
                "observed": False,
            })
            missing.append({
                "kind": "interest",
                "tag": tag,
                "assessment_slug": "interests",
                "prompt_label": f"Rate your interest in {INTEREST_PHRASES.get(tag, tag.replace('-', ' '))}",
            })

    coverage = (len(observed_scores) / total_tags) if total_tags > 0 else 0.0
    score = (sum(observed_scores) / len(observed_scores)) if observed_scores else None
    source_label = "Interest check" if observed_scores else "Not assessed yet"
    return score, coverage, missing, evidence_ids, {
        "tags": tag_details,
        "strongest_tag": strongest_tag,
        "strongest_record_id": strongest_record_id,
        "source_label": source_label,
    }


def _compute_subjects_goals_factor(
    student: StudentSnapshotInput, career: CareerCatalogInput
) -> Tuple[Optional[float], float, List[Dict[str, Any]], List[str], Dict[str, Any]]:
    components: List[Dict[str, Any]] = []
    available_scores: List[float] = []
    missing: List[Dict[str, Any]] = []
    evidence_ids: List[str] = []

    # 1. Preferred subjects
    student_subjects = {s.strip().lower() for s in student.preferred_subjects if s and s.strip()}
    career_subjects = [s.strip() for s in career.preferred_subjects if s and s.strip()]
    if student_subjects and career_subjects:
        matched = [s for s in career_subjects if s.lower() in student_subjects]
        subj_score = (len(matched) / len(career_subjects)) * 100.0
        available_scores.append(subj_score)
        rec_id = student.profile_answer_ids.get("known_subject_or_task") or "profile:preferred_subjects"
        evidence_ids.append(rec_id)
        components.append({
            "name": "Preferred subjects",
            "score": round(subj_score, 2),
            "observed": True,
            "record_id": rec_id,
            "matched": matched,
            "detail": f"{len(matched)} of {len(career_subjects)} relevant subjects selected",
        })
    else:
        components.append({
            "name": "Preferred subjects",
            "score": None,
            "observed": False,
            "detail": "Not answered yet",
        })
        missing.append({"kind": "profile", "field": "preferred_subjects", "prompt_label": "Add preferred subjects in My profile"})

    # 2. Stated work goals
    student_goals = {g.strip().lower() for g in student.goal_tags if g and g.strip()}
    career_goals = [g.strip() for g in career.goal_tags if g and g.strip()]
    if student_goals and career_goals:
        matched_goals = [g for g in career_goals if g.lower() in student_goals]
        goal_score = (len(matched_goals) / len(career_goals)) * 100.0
        available_scores.append(goal_score)
        rec_id = student.profile_answer_ids.get("want_to_try") or "profile:career_goals"
        evidence_ids.append(rec_id)
        components.append({
            "name": "Stated work goals",
            "score": round(goal_score, 2),
            "observed": True,
            "record_id": rec_id,
            "matched": matched_goals,
            "detail": f"{len(matched_goals)} of {len(career_goals)} goal activities aligned",
        })
    else:
        components.append({
            "name": "Stated work goals",
            "score": None,
            "observed": False,
            "detail": "Not answered yet",
        })
        missing.append({"kind": "profile", "field": "career_goals", "prompt_label": "Add what you want to try in My profile"})

    # 3. Academic performance (only when grading scale is explicitly declared)
    acad = student.academic_performance
    if acad.grading_scale != "NOT_ASSESSED" and acad.normalized_score is not None:
        acad_score = max(0.0, min(100.0, float(acad.normalized_score)))
        available_scores.append(acad_score)
        rec_id = acad.record_id or student.profile_answer_ids.get("academics") or "profile:academics"
        evidence_ids.append(rec_id)
        components.append({
            "name": "Academic marks",
            "score": round(acad_score, 2),
            "observed": True,
            "record_id": rec_id,
            "detail": acad.conversion_note or f"Normalized from {acad.grading_scale}",
        })
    else:
        components.append({
            "name": "Academic marks",
            "score": None,
            "observed": False,
            "detail": "Not assessed (grading scale not declared)",
        })
        missing.append({"kind": "profile", "field": "academics", "prompt_label": "Add grading scale and marks in My profile"})

    coverage = len(available_scores) / 3.0
    score = (sum(available_scores) / len(available_scores)) if available_scores else None
    source_label = "Career profile" if available_scores else "Not answered yet"
    return score, coverage, missing, evidence_ids, {"components": components, "source_label": source_label}


def _build_traceable_reasons(
    student: StudentSnapshotInput,
    career: CareerCatalogInput,
    strengths: List[Dict[str, Any]],
    apt_ev: Dict[str, Any],
    int_ev: Dict[str, Any],
    subj_ev: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], str]:
    """Generate plain-English template reasons strictly backed by observed evidence record IDs."""
    reasons: List[Dict[str, Any]] = []

    # 1. Self-report reason ("You said…") from strongest positive interest tag or profile choice
    best_interest = None
    for t in int_ev.get("tags", []):
        if t.get("observed") and (t.get("rating") or 0) >= 4:
            if best_interest is None or t["rating"] > best_interest["rating"]:
                best_interest = t

    if best_interest:
        ev_ids = [best_interest["record_id"]] if best_interest.get("record_id") else []
        if student.enjoy_activity_key == best_interest["tag"] and student.profile_answer_ids.get("enjoy_activity"):
            ev_ids.append(student.profile_answer_ids["enjoy_activity"])
        reasons.append({
            "kind": "self_report",
            "source_label": best_interest.get("source_label") or "Interest check",
            "text": f"You said you like {best_interest['phrase']}.",
            "evidence_ids": ev_ids,
        })
    elif student.enjoy_activity_key and student.enjoy_activity_key in career.interest_tags:
        phrase = INTEREST_PHRASES.get(student.enjoy_activity_key, student.enjoy_activity_label or "this work")
        ev_ids = [student.profile_answer_ids["enjoy_activity"]] if student.profile_answer_ids.get("enjoy_activity") else []
        reasons.append({
            "kind": "self_report",
            "source_label": "Profile answer",
            "text": f"You said you like {phrase}.",
            "evidence_ids": ev_ids,
        })

    # 2. Measured chart observation ("You also answered 4 of 5 chart questions correctly.")
    if "numerical" in career.aptitude_weights and student.chart_observation and student.chart_observation.total_count > 0:
        co = student.chart_observation
        ev_ids = [co.attempt_id, *co.answer_ids]
        prefix = "You also answered" if reasons else "In your numerical reasoning check, you answered"
        reasons.append({
            "kind": "measured_aptitude",
            "source_label": "Numerical reasoning check",
            "text": f"{prefix} {co.correct_count} of {co.total_count} chart questions correctly.",
            "evidence_ids": ev_ids,
        })
    else:
        # Measured non-numerical domain check
        obs_domains = [d for d in apt_ev.get("domains", []) if d.get("observed") and (d.get("score") or 0) >= 60]
        if obs_domains:
            best_d = max(obs_domains, key=lambda d: d["score"])
            ev_ids = [best_d["attempt_id"]] if best_d.get("attempt_id") else []
            if best_d.get("correct_count") is not None and best_d.get("total_count"):
                txt = (
                    f"In your {best_d['domain']} reasoning check, you answered "
                    f"{best_d['correct_count']} of {best_d['total_count']} questions correctly."
                )
            else:
                txt = f"In your {best_d['domain']} reasoning check, you scored {round(best_d['score'])} out of 100."
            reasons.append({
                "kind": "measured_aptitude",
                "source_label": f"{best_d['domain'].capitalize()} reasoning check",
                "text": txt,
                "evidence_ids": ev_ids,
            })

    # 3. Measured demonstrated skill strength ("In your skills check…")
    if strengths:
        top_sk = max(strengths, key=lambda s: (s["importance_weight"], s["demonstrated_level"]))
        ev_ids = [x for x in [top_sk.get("attempt_id"), top_sk.get("record_id")] if x]
        reasons.append({
            "kind": "measured_skill",
            "source_label": top_sk.get("evidence_source") or "Skills check",
            "text": (
                f"In your skills check, you demonstrated {top_sk['skill_name']} "
                f"at level {top_sk['demonstrated_level']} of 4."
            ),
            "evidence_ids": ev_ids,
        })

    # 4. Preferred subject fallback if fewer than 2 reasons
    if len(reasons) < 2:
        subj_comp = next((c for c in subj_ev.get("components", []) if c["name"] == "Preferred subjects" and c["observed"] and c.get("matched")), None)
        if subj_comp:
            sample = ", ".join(subj_comp["matched"][:2])
            reasons.append({
                "kind": "self_report",
                "source_label": "Career profile",
                "text": f"You said you enjoy {sample}.",
                "evidence_ids": [subj_comp["record_id"]] if subj_comp.get("record_id") else [],
            })

    if not reasons:
        reason_line = "Too little evidence has been recorded to explain this role yet."
    else:
        # Join up to first two distinct reasons into the concise Home/card summary
        reason_line = " ".join(r["text"] for r in reasons[:2])

    return reasons, reason_line


def _suggest_next_action(student: StudentSnapshotInput) -> Dict[str, Any]:
    has_profile = bool(
        student.enjoy_activity_key
        or student.preferred_subjects
        or student.goal_tags
        or student.academic_performance.normalized_score is not None
    )
    has_skills = len(student.demonstrated_skills) > 0
    has_num = student.aptitude_scores.get("numerical") is not None
    has_int = len(student.interest_ratings) >= 4

    if not has_profile:
        return {
            "title": "Answer three quick profile questions",
            "description": "Tell us what you enjoy doing, a subject you know and something you want to try.",
            "action_label": "Start profile",
            "route": "/profile",
            "missing_area": "subjects_goals",
        }
    if not has_skills:
        return {
            "title": "Take the technical skills check",
            "description": "Demonstrated skills make up 40% of catalog fit across roles.",
            "action_label": "Start technical skills check",
            "route": "/assessments/technical-skills",
            "missing_area": "skills",
        }
    if not has_num:
        return {
            "title": "Take the numerical reasoning check",
            "description": "Includes five chart questions and five short numerical problems.",
            "action_label": "Start numerical reasoning",
            "route": "/assessments/numerical-reasoning",
            "missing_area": "aptitude",
        }
    if not has_int:
        return {
            "title": "Complete the interest check",
            "description": "Rate everyday work activities to highlight roles that match your preferences.",
            "action_label": "Start interest check",
            "route": "/assessments/interests",
            "missing_area": "interests",
        }
    return {
        "title": "Take logical and verbal reasoning",
        "description": "Complete this short check to reach 70% evidence coverage across at least three factors.",
        "action_label": "Start logical and verbal check",
        "route": "/assessments/logical-verbal-reasoning",
        "missing_area": "coverage",
    }


def evaluate_catalog_baseline(
    student: StudentSnapshotInput,
    careers: List[CareerCatalogInput],
    config: ScoringConfigInput,
) -> Dict[str, Any]:
    weights = _normalize_weights(config.weights)
    hidden_set = set(student.hidden_career_slugs or [])
    evaluations: List[Dict[str, Any]] = []

    for career in careers:
        (
            skills_score,
            skills_cov,
            strengths,
            gaps,
            missing_skills,
            contradictions,
            skills_ids,
            skills_ev,
        ) = _compute_skills_factor(student, career)
        apt_score, apt_cov, missing_apt, apt_ids, apt_ev = _compute_aptitude_factor(student, career)
        int_score, int_cov, missing_int, int_ids, int_ev = _compute_interests_factor(student, career)
        subj_score, subj_cov, missing_subj, subj_ids, subj_ev = _compute_subjects_goals_factor(student, career)

        factor_map = {
            "skills": (skills_score, skills_cov, skills_ev),
            "aptitude": (apt_score, apt_cov, apt_ev),
            "interests": (int_score, int_cov, int_ev),
            "subjects_goals": (subj_score, subj_cov, subj_ev),
        }

        available_keys = [k for k, (sc, _, _) in factor_map.items() if sc is not None]
        available_weight_sum = sum(weights[k] for k in available_keys)

        overall_coverage = sum(weights[k] * factor_map[k][1] for k in factor_map)
        overall_coverage = round(max(0.0, min(1.0, overall_coverage)), 4)

        factors_output: List[Dict[str, Any]] = []
        fit_score_val: Optional[float] = None
        if available_weight_sum > 0:
            total_points = 0.0
            for k in ["skills", "aptitude", "interests", "subjects_goals"]:
                sc, cov, ev = factor_map[k]
                nominal_w = weights[k]
                if sc is not None:
                    eff_w = nominal_w / available_weight_sum
                    pts = sc * eff_w
                    total_points += pts
                    factors_output.append({
                        "key": k,
                        "label": FACTOR_LABELS[k],
                        "score": round(sc, 2),
                        "display_score": round(sc),
                        "nominal_weight": round(nominal_w, 4),
                        "effective_weight": round(eff_w, 4),
                        "points": round(pts, 2),
                        "display_points": round(pts),
                        "coverage": round(cov, 4),
                        "observed": True,
                        "source_label": ev.get("source_label", "Observed"),
                    })
                else:
                    factors_output.append({
                        "key": k,
                        "label": FACTOR_LABELS[k],
                        "score": None,
                        "display_score": None,
                        "nominal_weight": round(nominal_w, 4),
                        "effective_weight": 0.0,
                        "points": 0.0,
                        "display_points": 0,
                        "coverage": 0.0,
                        "observed": False,
                        "source_label": "Not assessed yet",
                    })
            fit_score_val = round(total_points, 2)
        else:
            for k in ["skills", "aptitude", "interests", "subjects_goals"]:
                factors_output.append({
                    "key": k,
                    "label": FACTOR_LABELS[k],
                    "score": None,
                    "display_score": None,
                    "nominal_weight": round(weights[k], 4),
                    "effective_weight": 0.0,
                    "points": 0.0,
                    "display_points": 0,
                    "coverage": 0.0,
                    "observed": False,
                    "source_label": "Not assessed yet",
                })

        is_provisional = overall_coverage < 0.9999
        eligible = (len(available_keys) >= config.min_factors) and (overall_coverage >= config.min_coverage - 1e-9)

        reasons, reason_line = _build_traceable_reasons(
            student, career, strengths, apt_ev, int_ev, subj_ev
        )

        # Separate known practice gaps from unassessed quick checks
        what_to_practice = [g for g in gaps if g["demonstrated_level"] is not None]
        quick_checks = [g for g in gaps if g["demonstrated_level"] is None]

        # Resolve suggested next activity from career.suggested_activities
        suggested_activity = None
        suggested_activity_id = None
        for gap_item in (what_to_practice + quick_checks):
            act = career.suggested_activities.get(gap_item["skill_slug"])
            if act:
                suggested_activity = act.model_dump()
                suggested_activity_id = act.id
                break

        # Deduplicated evidence record IDs
        all_ev_ids: List[str] = []
        for eid in skills_ids + apt_ids + int_ids + subj_ids:
            if eid and eid not in all_ev_ids:
                all_ev_ids.append(eid)

        if fit_score_val is not None:
            explanation_summary = (
                "Profile fit measures how closely your observed evidence aligns with the Career Atlas role catalog."
            )
            if is_provisional and len(available_keys) < 4:
                explanation_summary += " Because one or more factors have no evidence yet, available factor weights were renormalized to sum to 100%."
        else:
            explanation_summary = "Complete at least three profile or assessment factors covering 70% of expected evidence to calculate catalog alignment."

        observed_values = {
            "skills": {s["skill_slug"]: s["demonstrated_level"] for s in skills_ev["skills"] if s["demonstrated_level"] is not None},
            "self_reported_skills": {s["skill_slug"]: s["self_reported_level"] for s in skills_ev["skills"] if s["self_reported_level"] is not None},
            "aptitude": {d["domain"]: d["score"] for d in apt_ev["domains"] if d["observed"]},
            "interests": {t["tag"]: t["rating"] for t in int_ev["tags"] if t["observed"]},
            "subjects_goals": {c["name"]: c["score"] for c in subj_ev["components"] if c["observed"]},
        }
        if student.chart_observation:
            observed_values["chart_questions"] = {
                "correct": student.chart_observation.correct_count,
                "total": student.chart_observation.total_count,
            }

        evaluations.append({
            "career_id": career.id,
            "career_slug": career.slug,
            "title": career.title,
            "short_tagline": career.short_tagline,
            "description": career.description,
            "everyday_work": career.everyday_work,
            "preference_phrase": career.preference_phrase,
            "strongest_signal_copy": career.strongest_signal_copy,
            "fit_score": fit_score_val,
            "display_fit_score": round(fit_score_val) if fit_score_val is not None else None,
            "evidence_coverage": overall_coverage,
            "evidence_coverage_percent": round(overall_coverage * 100),
            "available_factor_count": len(available_keys),
            "is_provisional": is_provisional,
            "eligible_for_ranking": eligible,
            "hidden_by_feedback": career.slug in hidden_set,
            "explanation_mode": "catalog_baseline",
            "reason_line": reason_line,
            "reasons": reasons,
            "explanation_summary": explanation_summary,
            "factors": factors_output,
            "strengths": strengths,
            "gaps": gaps,
            "what_to_practice": what_to_practice,
            "quick_checks": quick_checks,
            "missing_evidence": missing_skills + missing_apt + missing_int + missing_subj,
            "contradictions": contradictions,
            "evidence_record_ids": all_ev_ids,
            "observed_values": observed_values,
            "suggested_activity_id": suggested_activity_id,
            "suggested_activity": suggested_activity,
            "raw_evidence": {
                "skills": skills_ev,
                "aptitude": apt_ev,
                "interests": int_ev,
                "subjects_goals": subj_ev,
                "available_factor_count": len(available_keys),
                "evidence_coverage": overall_coverage,
                "weights_applied": {f["key"]: f["effective_weight"] for f in factors_output},
            },
        })

    # Stable deterministic sort: (-fit_score, -evidence_coverage, -skills_score, career_slug)
    eligible_all = [e for e in evaluations if e["eligible_for_ranking"]]
    eligible_all.sort(
        key=lambda e: (
            -(e["fit_score"] if e["fit_score"] is not None else -1.0),
            -e["evidence_coverage"],
            -(next((f["score"] for f in e["factors"] if f["key"] == "skills" and f["score"] is not None), -1.0)),
            e["career_slug"],
        )
    )

    model_ranking = [e["career_slug"] for e in eligible_all]
    for idx, item in enumerate(eligible_all, start=1):
        item["model_rank_position"] = idx

    visible_eligible = [e for e in eligible_all if not e["hidden_by_feedback"]]
    displayed_ranking = [e["career_slug"] for e in visible_eligible]
    for idx, item in enumerate(visible_eligible, start=1):
        item["rank_position"] = idx

    for item in evaluations:
        if not item["eligible_for_ranking"]:
            item["model_rank_position"] = None
            item["rank_position"] = None
        elif item["hidden_by_feedback"]:
            item["rank_position"] = None

    ranked_matches = visible_eligible[:3]
    status = "ranked" if ranked_matches else "insufficient_evidence"
    recommended_action = None if ranked_matches else _suggest_next_action(student)

    return {
        "active_method": "catalog_baseline",
        "requested_method": config.requested_method,
        "fallback_triggered": False,
        "fallback_reason": None,
        "model_version": f"catalog-v{config.catalog_version}",
        "catalog_version": config.catalog_version,
        "status": status,
        "top_career_slug": ranked_matches[0]["career_slug"] if ranked_matches else None,
        "model_ranking": model_ranking,
        "displayed_ranking": displayed_ranking,
        "hidden_career_slugs": sorted(hidden_set),
        "recommended_action": recommended_action,
        "ranked_matches": ranked_matches,
        "all_evaluations": sorted(
            evaluations,
            key=lambda e: (
                0 if (e["eligible_for_ranking"] and not e["hidden_by_feedback"]) else 1,
                e["rank_position"] if e["rank_position"] is not None else 999,
                e["model_rank_position"] if e["model_rank_position"] is not None else 999,
                -(e["fit_score"] if e["fit_score"] is not None else -1.0),
                e["career_slug"],
            ),
        ),
    }

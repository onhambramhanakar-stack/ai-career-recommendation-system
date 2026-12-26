from pathlib import Path
import pandas as pd
import pytest

from app.baseline import evaluate_catalog_baseline
from app.next_question import detect_tied_careers, select_next_useful_question
from app.pipeline import evaluate_recommendations, train_and_evaluate, validate_reviews_dataframe
from app.schemas import (
    AcademicPerformanceInput,
    AptitudeDomainInput,
    CareerCatalogInput,
    ChartObservationInput,
    DemonstratedSkillInput,
    InterestObservationInput,
    RequiredSkillInput,
    ScoringConfigInput,
    SelfReportedSkillInput,
    StudentSnapshotInput,
    SuggestedActivityInput,
)


def _sample_data_analyst_career() -> CareerCatalogInput:
    return CareerCatalogInput(
        id=1,
        slug="data-analyst",
        title="Data Analyst",
        short_tagline="Find patterns in data and explain what they mean.",
        description="Clean datasets, write SQL queries and explain findings.",
        preference_phrase="explain a chart and find patterns in data",
        required_skills=[
            RequiredSkillInput(skill_slug="sql-basics", skill_name="Basic SQL querying", target_level=3, importance_weight=2.0),
            RequiredSkillInput(skill_slug="spreadsheets-cleaning", skill_name="Spreadsheets and data cleaning", target_level=3, importance_weight=2.0),
            RequiredSkillInput(skill_slug="statistics-basics", skill_name="Descriptive statistics", target_level=3, importance_weight=1.0),
            RequiredSkillInput(skill_slug="sql-joins", skill_name="SQL joins", target_level=3, importance_weight=3.0),
            RequiredSkillInput(skill_slug="data-storytelling", skill_name="Data storytelling", target_level=2, importance_weight=2.0),
        ],
        aptitude_weights={"numerical": 0.80, "logical": 0.20},
        interest_tags=["finding-patterns", "analytical-problem-solving", "working-with-numbers", "communicating-insights"],
        preferred_subjects=["Database Management", "Statistics", "Python Programming", "Linear Algebra", "Business Intelligence"],
        goal_tags=["explore-data-trends", "support-decisions"],
        suggested_activities={
            "sql-joins": SuggestedActivityInput(
                id=101,
                slug="join-college-datasets",
                title="Join two college datasets",
                effort_minutes=25,
                reassessment_slug="sql-joins-reassessment",
                is_offline_local=True,
            )
        },
    )


def _sample_frontend_career() -> CareerCatalogInput:
    return CareerCatalogInput(
        id=3,
        slug="frontend-developer",
        title="Frontend Developer",
        short_tagline="Build and test accessible interfaces for the web.",
        description="Craft responsive web screens with HTML, CSS, JavaScript and React.",
        preference_phrase="build a web page people can interact with",
        required_skills=[
            RequiredSkillInput(skill_slug="html-css-js", skill_name="HTML, CSS and JavaScript", target_level=4, importance_weight=3.0),
            RequiredSkillInput(skill_slug="react-ui", skill_name="React components and state", target_level=3, importance_weight=2.0),
            RequiredSkillInput(skill_slug="ui-wireframing", skill_name="Wireframing and user flows", target_level=2, importance_weight=1.0),
        ],
        aptitude_weights={"logical": 1.0},
        interest_tags=["building-interfaces", "visual-craft"],
        preferred_subjects=["Web Technologies", "Human-Computer Interaction", "Software Engineering", "UI Prototyping", "JavaScript Frameworks"],
        goal_tags=["build-web-apps"],
    )


def _aditi_snapshot() -> StudentSnapshotInput:
    return StudentSnapshotInput(
        anonymous_student_id="student-aditi",
        demonstrated_skills={
            "sql-basics": DemonstratedSkillInput(level=3, evidence_source="Technical skills check", record_id="student_skill:1", attempt_id="attempt:10"),
            "spreadsheets-cleaning": DemonstratedSkillInput(level=3, evidence_source="Technical skills check", record_id="student_skill:2", attempt_id="attempt:10"),
            "statistics-basics": DemonstratedSkillInput(level=3, evidence_source="Technical skills check", record_id="student_skill:3", attempt_id="attempt:10"),
            "sql-joins": DemonstratedSkillInput(level=1, evidence_source="Technical skills check", record_id="student_skill:4", attempt_id="attempt:10"),
            "html-css-js": DemonstratedSkillInput(level=3, evidence_source="Technical skills check", record_id="student_skill:5", attempt_id="attempt:10"),
        },
        self_reported_skills={
            "sql-joins": SelfReportedSkillInput(level=2, record_id="profile_answer:self_skills"),
            "data-storytelling": SelfReportedSkillInput(level=1, record_id="profile_answer:self_skills"),
        },
        aptitude_scores={
            "numerical": AptitudeDomainInput(score=90.0, attempt_id="attempt:11", correct_count=9, total_count=10),
            "logical": AptitudeDomainInput(score=80.0, attempt_id="attempt:12", correct_count=4, total_count=5),
            "verbal": AptitudeDomainInput(score=100.0, attempt_id="attempt:12", correct_count=2, total_count=2),
        },
        chart_observation=ChartObservationInput(
            correct_count=4,
            total_count=5,
            attempt_id="attempt:11",
            answer_ids=["answer:1", "answer:2", "answer:3", "answer:4", "answer:5"],
        ),
        interest_ratings={
            "finding-patterns": InterestObservationInput(rating=5.0, record_id="answer:20", source_label="Interest check"),
            "analytical-problem-solving": InterestObservationInput(rating=4.0, record_id="answer:21", source_label="Interest check"),
            "working-with-numbers": InterestObservationInput(rating=5.0, record_id="answer:22", source_label="Interest check"),
            "communicating-insights": InterestObservationInput(rating=4.0, record_id="answer:23", source_label="Interest check"),
            "building-interfaces": InterestObservationInput(rating=4.0, record_id="answer:24", source_label="Interest check"),
            "visual-craft": InterestObservationInput(rating=3.0, record_id="answer:25", source_label="Interest check"),
        },
        preferred_subjects=["Database Management", "Statistics", "Python Programming", "Web Technologies"],
        goal_tags=["explore-data-trends", "support-decisions", "build-web-apps"],
        academic_performance=AcademicPerformanceInput(
            grading_scale="CGPA_10",
            raw_score="8.0",
            normalized_score=80.0,
            conversion_note="8.0 / 10 CGPA converted linearly (8.0 * 10 = 80.0%)",
            record_id="profile_answer:academics",
        ),
        enjoy_activity_key="finding-patterns",
        enjoy_activity_label="Finding patterns in numbers",
        profile_answer_ids={"enjoy_activity": "profile_answer:1", "known_subject_or_task": "profile_answer:2", "want_to_try": "profile_answer:3"},
        available_reassessments={"sql-joins": "sql-joins-reassessment", "data-storytelling": "data-storytelling-check"},
    )


def test_fixed_82_example_traceable_reasons_and_contradiction():
    career = _sample_data_analyst_career()
    student = _aditi_snapshot()
    res = evaluate_catalog_baseline(student, [career], ScoringConfigInput())

    assert res["status"] == "ranked"
    top = res["ranked_matches"][0]
    assert top["career_id"] == 1
    assert top["fit_score"] == 82.0
    assert top["display_fit_score"] == 82
    assert top["is_provisional"] is True
    assert top["evidence_coverage"] == pytest.approx(0.92, abs=1e-4)
    assert top["suggested_activity_id"] == 101
    assert top["suggested_activity"]["title"] == "Join two college datasets"
    assert top["suggested_activity"]["effort_minutes"] == 25

    # Exact template reason sentence traced to real evidence records
    assert top["reason_line"] == "You said you like finding patterns. You also answered 4 of 5 chart questions correctly."
    assert "answer:20" in top["reasons"][0]["evidence_ids"]
    assert "attempt:11" in top["reasons"][1]["evidence_ids"]
    assert "answer:1" in top["reasons"][1]["evidence_ids"]

    # Contradiction between self-reported 2/4 and measured 1/4 on SQL joins
    assert len(top["contradictions"]) == 1
    c = top["contradictions"][0]
    assert c["skill_slug"] == "sql-joins"
    assert c["self_reported_level"] == 2
    assert c["demonstrated_level"] == 1
    assert c["recheck_assessment_slug"] == "sql-joins-reassessment"

    # Separate known gap (What to practice) vs unassessed skill (Try a quick check)
    assert [g["skill_slug"] for g in top["what_to_practice"]] == ["sql-joins"]
    assert [g["skill_slug"] for g in top["quick_checks"]] == ["data-storytelling"]

    factors = {f["key"]: f for f in top["factors"]}
    assert factors["skills"]["points"] == 30.0
    assert factors["aptitude"]["points"] == 22.0
    assert factors["interests"]["points"] == 18.0
    assert factors["subjects_goals"]["points"] == 12.0


def test_explicit_zero_differs_from_unanswered():
    career = _sample_data_analyst_career()
    zero_student = StudentSnapshotInput(
        anonymous_student_id="zero-stu",
        interest_ratings={"finding-patterns": 0.0, "analytical-problem-solving": 0.0},
    )
    blank_student = StudentSnapshotInput(anonymous_student_id="blank-stu")

    res_zero = evaluate_catalog_baseline(zero_student, [career], ScoringConfigInput())
    res_blank = evaluate_catalog_baseline(blank_student, [career], ScoringConfigInput())

    zero_int = next(f for f in res_zero["all_evaluations"][0]["factors"] if f["key"] == "interests")
    blank_int = next(f for f in res_blank["all_evaluations"][0]["factors"] if f["key"] == "interests")

    assert zero_int["observed"] is True
    assert zero_int["score"] == 0.0
    assert blank_int["observed"] is False
    assert blank_int["score"] is None
    assert res_blank["status"] == "insufficient_evidence"


def test_tied_careers_and_skipped_next_question():
    da = _sample_data_analyst_career()
    fe = _sample_frontend_career()
    tied_student = _aditi_snapshot()
    # Raise Frontend interests so Data Analyst (~82) and Frontend Developer (~80) tie within 3 points
    tied_student.interest_ratings["building-interfaces"] = InterestObservationInput(rating=5.0, record_id="answer:30")
    tied_student.interest_ratings["visual-craft"] = InterestObservationInput(rating=5.0, record_id="answer:31")

    res = evaluate_catalog_baseline(tied_student, [da, fe], ScoringConfigInput())
    tie = detect_tied_careers(res["ranked_matches"])
    assert tie is not None
    assert tie["is_tied"] is True
    assert "Would you rather" in tie["preference_question"]
    assert len(tie["careers"]) == 2

    # Next useful question skips session-skipped candidates
    q1 = select_next_useful_question(tied_student, [da, fe], ScoringConfigInput(), res)
    assert q1 is not None
    tied_student.skipped_candidate_ids = [q1["candidate_id"]]
    q2 = select_next_useful_question(tied_student, [da, fe], ScoringConfigInput(), res)
    assert q2 is None or q2["candidate_id"] != q1["candidate_id"]


def test_not_interested_hides_from_display_but_preserves_model_ranking():
    da = _sample_data_analyst_career()
    fe = _sample_frontend_career()
    student = _aditi_snapshot()
    student.hidden_career_slugs = ["data-analyst"]

    res = evaluate_catalog_baseline(student, [da, fe], ScoringConfigInput())
    assert res["model_ranking"][0] == "data-analyst"
    assert res["displayed_ranking"][0] == "frontend-developer"
    assert res["top_career_slug"] == "frontend-developer"


def test_training_disjoint_groups_baseline_comparison_and_fallback(tmp_path: Path):
    csv_path = Path(__file__).resolve().parents[2] / "data" / "training" / "synthetic_training_reviews.csv"
    df = pd.read_csv(csv_path)
    meta = train_and_evaluate(df, tmp_path, seed=42)

    assert meta["split_summary"]["disjoint_student_groups_verified"] is True
    assert meta["data_provenance"]["unlabeled_rows_excluded"] > 0
    assert "comparison_note" in meta["evaluation_summary"]
    assert "precision_at_3" in meta["evaluation_summary"]["held_out_learned"]
    assert "ndcg_at_3" in meta["evaluation_summary"]["held_out_catalog_baseline"]

    res_learned = evaluate_recommendations(
        _aditi_snapshot(),
        [_sample_data_analyst_career()],
        ScoringConfigInput(requested_method="learned_demo"),
        tmp_path,
    )
    assert res_learned["active_method"] == "learned_demo"
    assert "log_odds_contribution" in res_learned["ranked_matches"][0]["factors"][0]

    (tmp_path / "model_artifact.joblib").unlink()
    res_fallback = evaluate_recommendations(
        _aditi_snapshot(),
        [_sample_data_analyst_career()],
        ScoringConfigInput(requested_method="learned_demo"),
        tmp_path,
    )
    assert res_fallback["active_method"] == "catalog_baseline"
    assert res_fallback["fallback_triggered"] is True
    assert res_fallback["ranked_matches"][0]["fit_score"] == 82.0


def test_rejects_disallowed_demographics():
    df = pd.DataFrame({
        "anonymous_student_id": ["S1"],
        "career_slug": ["data-analyst"],
        "feature_snapshot_date": ["2026-11-15"],
        "skills_score": [80],
        "aptitude_score": [80],
        "interests_score": [80],
        "subjects_goals_score": [80],
        "evidence_coverage": [1.0],
        "reviewed_label": [1],
        "reviewer_source": ["test"],
        "review_date": ["2026-11-16"],
        "religion": ["redacted"],
    })
    with pytest.raises(ValueError, match="Privacy violation"):
        validate_reviews_dataframe(df)

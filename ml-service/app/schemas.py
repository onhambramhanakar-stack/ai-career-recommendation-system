from typing import Dict, List, Optional, Any, Union
from pydantic import BaseModel, Field


class RequiredSkillInput(BaseModel):
    skill_slug: str
    skill_name: str
    target_level: int = Field(ge=1, le=4)
    importance_weight: float = Field(gt=0)


class SuggestedActivityInput(BaseModel):
    id: int
    slug: str
    title: str
    effort_minutes: int
    resource_type: str = "practice"
    reassessment_slug: Optional[str] = None
    is_offline_local: bool = False


class CareerCatalogInput(BaseModel):
    id: int = 0
    slug: str
    title: str
    short_tagline: str
    description: str
    everyday_work: List[str] = Field(default_factory=list)
    preference_phrase: Optional[str] = None
    strongest_signal_copy: Optional[str] = None
    required_skills: List[RequiredSkillInput]
    aptitude_weights: Dict[str, float]
    interest_tags: List[str]
    preferred_subjects: List[str]
    goal_tags: List[str]
    suggested_activities: Dict[str, SuggestedActivityInput] = Field(default_factory=dict)


class DemonstratedSkillInput(BaseModel):
    level: Optional[int] = None
    evidence_source: Optional[str] = None
    record_id: Optional[str] = None
    attempt_id: Optional[str] = None


class SelfReportedSkillInput(BaseModel):
    level: Optional[int] = None
    record_id: Optional[str] = None


class AptitudeDomainInput(BaseModel):
    score: Optional[float] = None
    attempt_id: Optional[str] = None
    correct_count: Optional[int] = None
    total_count: Optional[int] = None


class ChartObservationInput(BaseModel):
    correct_count: int
    total_count: int
    attempt_id: str
    answer_ids: List[str] = Field(default_factory=list)


class InterestObservationInput(BaseModel):
    rating: Optional[float] = None
    record_id: Optional[str] = None
    source_label: Optional[str] = None


class AcademicPerformanceInput(BaseModel):
    grading_scale: str = "NOT_ASSESSED"
    raw_score: Optional[str] = None
    normalized_score: Optional[float] = None
    conversion_note: Optional[str] = None
    record_id: Optional[str] = None


class StudentSnapshotInput(BaseModel):
    anonymous_student_id: str
    demonstrated_skills: Dict[str, DemonstratedSkillInput] = Field(default_factory=dict)
    self_reported_skills: Dict[str, Union[Optional[int], SelfReportedSkillInput]] = Field(default_factory=dict)
    aptitude_scores: Dict[str, Union[Optional[float], AptitudeDomainInput]] = Field(default_factory=dict)
    chart_observation: Optional[ChartObservationInput] = None
    interest_ratings: Dict[str, Union[Optional[float], InterestObservationInput]] = Field(default_factory=dict)
    preferred_subjects: List[str] = Field(default_factory=list)
    goal_tags: List[str] = Field(default_factory=list)
    academic_performance: AcademicPerformanceInput = Field(default_factory=AcademicPerformanceInput)
    enjoy_activity_key: Optional[str] = None
    enjoy_activity_label: Optional[str] = None
    profile_answer_ids: Dict[str, str] = Field(default_factory=dict)
    skipped_candidate_ids: List[str] = Field(default_factory=list)
    hidden_career_slugs: List[str] = Field(default_factory=list)
    available_reassessments: Dict[str, str] = Field(default_factory=dict)


class ScoringConfigInput(BaseModel):
    weights: Dict[str, float] = Field(
        default_factory=lambda: {
            "skills": 0.40,
            "aptitude": 0.25,
            "interests": 0.20,
            "subjects_goals": 0.15,
        }
    )
    min_factors: int = 3
    min_coverage: float = 0.70
    requested_method: str = "catalog_baseline"
    catalog_version: int = 1


class RecommendRequest(BaseModel):
    student_snapshot: StudentSnapshotInput
    careers: List[CareerCatalogInput]
    scoring_config: ScoringConfigInput = Field(default_factory=ScoringConfigInput)


class RecommendResponse(BaseModel):
    active_method: str
    requested_method: str
    fallback_triggered: bool = False
    fallback_reason: Optional[str] = None
    model_version: str
    catalog_version: int
    status: str  # "ranked" or "insufficient_evidence"
    top_career_slug: Optional[str] = None
    model_ranking: List[str] = Field(default_factory=list)
    displayed_ranking: List[str] = Field(default_factory=list)
    hidden_career_slugs: List[str] = Field(default_factory=list)
    tie_info: Optional[Dict[str, Any]] = None
    next_question: Optional[Dict[str, Any]] = None
    recommended_action: Optional[Dict[str, Any]] = None
    ranked_matches: List[Dict[str, Any]]
    all_evaluations: List[Dict[str, Any]]

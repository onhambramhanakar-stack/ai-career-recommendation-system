from fastapi import FastAPI

from .config import get_artifact_dir
from .pipeline import evaluate_recommendations, load_model_artifact
from .schemas import RecommendRequest, RecommendResponse

DEFAULT_ARTIFACT_DIR = get_artifact_dir()

app = FastAPI(
    title="Career Atlas Recommendation Service",
    version="1.0.0",
    description="Explainable catalog baseline and scikit-learn demo recommendation engine.",
)


@app.get("/health")
def health():
    pipe, meta, err = load_model_artifact(DEFAULT_ARTIFACT_DIR)
    return {
        "status": "ok",
        "learned_artifact_available": pipe is not None,
        "learned_model_version": meta.get("model_version") if meta else None,
        "artifact_status_note": err or "Learned demo artifact ready.",
    }


@app.get("/model-info")
def model_info():
    pipe, meta, err = load_model_artifact(DEFAULT_ARTIFACT_DIR)
    return {
        "learned_artifact_available": pipe is not None,
        "artifact_dir": str(DEFAULT_ARTIFACT_DIR),
        "fallback_note": err,
        "metadata": meta,
    }


@app.post("/recommend", response_model=RecommendResponse)
def recommend(payload: RecommendRequest):
    result = evaluate_recommendations(
        student=payload.student_snapshot,
        careers=payload.careers,
        config=payload.scoring_config,
        artifact_dir=DEFAULT_ARTIFACT_DIR,
    )
    return result

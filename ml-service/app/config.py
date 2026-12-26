import os
from pathlib import Path
from dotenv import load_dotenv

ML_SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = ML_SERVICE_ROOT.parent

load_dotenv(REPO_ROOT / ".env")
load_dotenv(ML_SERVICE_ROOT / ".env")


def get_artifact_dir() -> Path:
    raw = os.getenv("ML_ARTIFACT_DIR", "").strip()
    if not raw:
        return (ML_SERVICE_ROOT / "artifacts").resolve()
    p = Path(raw)
    if p.is_absolute():
        return p
    norm = raw.replace("\\", "/").lstrip("./")
    if norm.startswith("ml-service/"):
        return (REPO_ROOT / norm).resolve()
    return (ML_SERVICE_ROOT / p).resolve()

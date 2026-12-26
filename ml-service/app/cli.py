import argparse
import json
import os
from pathlib import Path

import mysql.connector
import pandas as pd

from .config import get_artifact_dir
from .pipeline import (
    evaluate_recommendations,
    load_model_artifact,
    train_and_evaluate,
    validate_reviews_dataframe,
)
from .schemas import RecommendRequest

DEFAULT_ARTIFACT_DIR = get_artifact_dir()


def _db_connect():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "career_atlas"),
    )


def cmd_import_reviews(args):
    df = pd.read_csv(args.csv)
    clean = validate_reviews_dataframe(df)
    conn = _db_connect()
    cur = conn.cursor()
    sql = """
        INSERT INTO counselor_reviews (
            anonymous_student_id, career_slug, feature_snapshot_date,
            skills_score, aptitude_score, interests_score, subjects_goals_score,
            evidence_coverage, reviewed_label, reviewer_source, review_date
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            skills_score = VALUES(skills_score),
            aptitude_score = VALUES(aptitude_score),
            interests_score = VALUES(interests_score),
            subjects_goals_score = VALUES(subjects_goals_score),
            evidence_coverage = VALUES(evidence_coverage),
            reviewed_label = VALUES(reviewed_label),
            reviewer_source = VALUES(reviewer_source),
            review_date = VALUES(review_date)
    """
    rows = []
    for _, r in clean.iterrows():
        rows.append((
            str(r["anonymous_student_id"]),
            str(r["career_slug"]),
            str(r["feature_snapshot_date"]),
            None if pd.isna(r["skills_score"]) else float(r["skills_score"]),
            None if pd.isna(r["aptitude_score"]) else float(r["aptitude_score"]),
            None if pd.isna(r["interests_score"]) else float(r["interests_score"]),
            None if pd.isna(r["subjects_goals_score"]) else float(r["subjects_goals_score"]),
            float(r["evidence_coverage"]),
            None if pd.isna(r["reviewed_label"]) else int(r["reviewed_label"]),
            str(r["reviewer_source"]),
            None if pd.isna(r["review_date"]) or str(r["review_date"]).strip() == "" else str(r["review_date"]),
        ))
    cur.executemany(sql, rows)
    conn.commit()
    labeled_count = int(clean["reviewed_label"].notna().sum())
    print(json.dumps({
        "imported_rows": len(rows),
        "labeled_rows": labeled_count,
        "unlabeled_rows": len(rows) - labeled_count,
    }, indent=2))
    cur.close()
    conn.close()


def _load_reviews_source(csv_path: str | None) -> pd.DataFrame:
    if csv_path:
        return pd.read_csv(csv_path)
    conn = _db_connect()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute(
            """
            SELECT anonymous_student_id, career_slug, feature_snapshot_date,
                   skills_score, aptitude_score, interests_score, subjects_goals_score,
                   evidence_coverage, reviewed_label, reviewer_source, review_date
            FROM counselor_reviews
            """
        )
        return pd.DataFrame(cur.fetchall())
    finally:
        cur.close()
        conn.close()


def cmd_train(args):
    df = _load_reviews_source(args.csv)
    artifact_dir = Path(args.artifact_dir).resolve()
    metadata = train_and_evaluate(
        df_raw=df,
        artifact_dir=artifact_dir,
        seed=args.seed,
        model_version=args.model_version,
    )
    print(json.dumps(metadata, indent=2))


def cmd_evaluate(args):
    artifact_dir = Path(args.artifact_dir).resolve()
    pipe, meta, err = load_model_artifact(artifact_dir)
    if pipe is None or meta is None:
        print(json.dumps({"status": "unavailable", "reason": err}, indent=2))
        return
    print(json.dumps({
        "model_version": meta["model_version"],
        "data_provenance": meta["data_provenance"],
        "split_summary": meta["split_summary"],
        "evaluation_summary": meta["evaluation_summary"],
    }, indent=2))


def cmd_predict(args):
    payload = RecommendRequest.model_validate_json(Path(args.input_json).read_text(encoding="utf-8"))
    artifact_dir = Path(args.artifact_dir).resolve()
    result = evaluate_recommendations(
        student=payload.student_snapshot,
        careers=payload.careers,
        config=payload.scoring_config,
        artifact_dir=artifact_dir,
    )
    print(json.dumps(result, indent=2))


def main():
    parser = argparse.ArgumentParser(description="Career Atlas ML pipeline CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_imp = sub.add_parser("import-reviews", help="Import counselor reviews CSV into MySQL")
    p_imp.add_argument("--csv", required=True, help="Path to counselor reviews CSV")
    p_imp.set_defaults(func=cmd_import_reviews)

    p_train = sub.add_parser("train", help="Train logistic regression pipeline using student-grouped splits")
    p_train.add_argument("--csv", default=None, help="Optional CSV path (defaults to MySQL counselor_reviews)")
    p_train.add_argument("--artifact-dir", default=str(DEFAULT_ARTIFACT_DIR))
    p_train.add_argument("--seed", type=int, default=42)
    p_train.add_argument("--model-version", default="logreg-demo-v1")
    p_train.set_defaults(func=cmd_train)

    p_eval = sub.add_parser("evaluate", help="Display held-out evaluation metrics for trained model")
    p_eval.add_argument("--artifact-dir", default=str(DEFAULT_ARTIFACT_DIR))
    p_eval.set_defaults(func=cmd_evaluate)

    p_pred = sub.add_parser("predict", help="Run recommendation prediction on a JSON snapshot")
    p_pred.add_argument("--input-json", required=True, help="Path to RecommendRequest JSON")
    p_pred.add_argument("--artifact-dir", default=str(DEFAULT_ARTIFACT_DIR))
    p_pred.set_defaults(func=cmd_predict)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()

import inspect
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .baseline import evaluate_catalog_baseline
from .next_question import detect_tied_careers, select_next_useful_question
from .schemas import CareerCatalogInput, ScoringConfigInput, StudentSnapshotInput

REQUIRED_CSV_COLUMNS = [
    "anonymous_student_id",
    "career_slug",
    "feature_snapshot_date",
    "skills_score",
    "aptitude_score",
    "interests_score",
    "subjects_goals_score",
    "evidence_coverage",
    "reviewed_label",
    "reviewer_source",
    "review_date",
]

DISALLOWED_DEMOGRAPHIC_COLUMNS = {
    "name",
    "full_name",
    "email",
    "caste",
    "religion",
    "gender",
    "sex",
    "phone",
}

FEATURE_COLUMNS = [
    "skills_score",
    "aptitude_score",
    "interests_score",
    "subjects_goals_score",
    "evidence_coverage",
]

BASELINE_WEIGHTS = {
    "skills_score": 0.40,
    "aptitude_score": 0.25,
    "interests_score": 0.20,
    "subjects_goals_score": 0.15,
}


def validate_reviews_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    lower_cols = {c.strip().lower() for c in df.columns}
    forbidden = lower_cols.intersection(DISALLOWED_DEMOGRAPHIC_COLUMNS)
    if forbidden:
        raise ValueError(
            f"Privacy violation: disallowed demographic/PII columns found: {sorted(forbidden)}"
        )

    missing = [c for c in REQUIRED_CSV_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"CSV missing required columns: {missing}")

    clean = df[REQUIRED_CSV_COLUMNS].copy()
    for col in FEATURE_COLUMNS:
        clean[col] = pd.to_numeric(clean[col], errors="coerce")

    clean["reviewed_label"] = pd.to_numeric(clean["reviewed_label"], errors="coerce")
    valid_labels = clean["reviewed_label"].dropna()
    if not valid_labels.isin([0, 1]).all():
        raise ValueError("reviewed_label must be blank (unlabeled), 0, or 1.")

    return clean


def _catalog_baseline_row_score(row: pd.Series) -> float:
    available_w = 0.0
    weighted = 0.0
    for col, w in BASELINE_WEIGHTS.items():
        val = row[col]
        if pd.notna(val):
            available_w += w
            weighted += w * float(val)
    if available_w <= 0:
        return 0.0
    return weighted / available_w


def _dcg_at_k(relevances: List[int], k: int = 3) -> float:
    dcg = 0.0
    for i, rel in enumerate(relevances[:k], start=1):
        if rel > 0:
            dcg += float(rel) / np.log2(i + 1)
    return float(dcg)


def compute_ranking_metrics(
    df_eval: pd.DataFrame, score_col: str, k: int = 3
) -> Dict[str, Any]:
    """Compute Precision@3 and NDCG@3 grouped by student with explicit zero-positive handling."""
    total_students = 0
    students_with_positives = 0
    students_without_positives = 0
    candidate_counts: List[int] = []
    prec_all: List[float] = []
    prec_pos: List[float] = []
    ndcg_pos: List[float] = []

    for _, group in df_eval.groupby("anonymous_student_id", sort=True):
        total_students += 1
        candidate_counts.append(len(group))
        ranked = group.sort_values(
            by=[score_col, "career_slug"], ascending=[False, True]
        ).reset_index(drop=True)
        labels = [int(x) for x in ranked["reviewed_label"].tolist()]
        top_k = labels[:k]
        denom = max(1, min(k, len(labels)))
        p_at_k = sum(top_k) / float(denom)
        prec_all.append(p_at_k)

        if sum(labels) > 0:
            students_with_positives += 1
            prec_pos.append(p_at_k)
            ideal_labels = sorted(labels, reverse=True)
            idcg = _dcg_at_k(ideal_labels, k=k)
            dcg = _dcg_at_k(labels, k=k)
            ndcg_pos.append(dcg / idcg if idcg > 0 else 0.0)
        else:
            students_without_positives += 1

    return {
        "k": k,
        "student_count": total_students,
        "students_with_positives": students_with_positives,
        "students_without_positives": students_without_positives,
        "zero_positive_handling": (
            "Students with 0 positive reviewed roles are counted in student_count and "
            "precision_at_3_all_students (contributing 0.0), and excluded from "
            "ndcg_at_3 and precision_at_3_with_positives because IDCG@3 is 0."
        ),
        "candidate_coverage": {
            "total_reviewed_pairs": int(len(df_eval)),
            "mean_candidates_per_student": round(float(np.mean(candidate_counts)) if candidate_counts else 0.0, 2),
            "min_candidates_per_student": int(min(candidate_counts)) if candidate_counts else 0,
            "max_candidates_per_student": int(max(candidate_counts)) if candidate_counts else 0,
        },
        "precision_at_3": round(float(np.mean(prec_pos)) if prec_pos else 0.0, 4),
        "precision_at_3_all_students": round(float(np.mean(prec_all)) if prec_all else 0.0, 4),
        "ndcg_at_3": round(float(np.mean(ndcg_pos)) if ndcg_pos else 0.0, 4),
    }


def _make_pipeline(c_value: float, seed: int) -> Pipeline:
    lr_params = inspect.signature(LogisticRegression).parameters
    reg_kwargs = {"alpha": 1.0 / c_value} if "alpha" in lr_params else {"C": c_value}
    return Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
            ("scaler", StandardScaler()),
            (
                "clf",
                LogisticRegression(
                    **reg_kwargs,
                    max_iter=1000,
                    random_state=seed,
                    solver="lbfgs",
                ),
            ),
        ]
    )


def train_and_evaluate(
    df_raw: pd.DataFrame,
    artifact_dir: Path,
    seed: int = 42,
    model_version: str = "logreg-demo-v1",
) -> Dict[str, Any]:
    df_clean = validate_reviews_dataframe(df_raw)
    total_rows = int(len(df_clean))
    labeled = df_clean[df_clean["reviewed_label"].notna()].copy()
    unlabeled_count = total_rows - int(len(labeled))

    if len(labeled) < 18:
        raise ValueError("Insufficient labeled review pairs to train and split cleanly.")

    labeled["reviewed_label"] = labeled["reviewed_label"].astype(int)
    unique_students = labeled["anonymous_student_id"].nunique()
    if unique_students < 9:
        raise ValueError("Need at least 9 independent student groups to split train/val/test.")

    gss_test = GroupShuffleSplit(n_splits=1, test_size=0.22, random_state=seed)
    trainval_idx, test_idx = next(
        gss_test.split(labeled, labeled["reviewed_label"], groups=labeled["anonymous_student_id"])
    )
    df_trainval = labeled.iloc[trainval_idx].reset_index(drop=True)
    df_test = labeled.iloc[test_idx].reset_index(drop=True)

    gss_val = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed + 1)
    train_idx, val_idx = next(
        gss_val.split(
            df_trainval,
            df_trainval["reviewed_label"],
            groups=df_trainval["anonymous_student_id"],
        )
    )
    df_train = df_trainval.iloc[train_idx].reset_index(drop=True)
    df_val = df_trainval.iloc[val_idx].reset_index(drop=True)

    train_students = set(df_train["anonymous_student_id"].unique())
    val_students = set(df_val["anonymous_student_id"].unique())
    test_students = set(df_test["anonymous_student_id"].unique())

    assert train_students.isdisjoint(val_students), "Train/val student leakage detected"
    assert train_students.isdisjoint(test_students), "Train/test student leakage detected"
    assert val_students.isdisjoint(test_students), "Val/test student leakage detected"

    for split_name, split_df in [("train", df_train), ("validation", df_val), ("test", df_test)]:
        classes = set(split_df["reviewed_label"].unique())
        if classes != {0, 1}:
            raise ValueError(
                f"Inadequate class support in {split_name} split: found classes {sorted(classes)}"
            )

    X_train = df_train[FEATURE_COLUMNS].to_numpy(dtype=float)
    y_train = df_train["reviewed_label"].to_numpy(dtype=int)
    X_val = df_val[FEATURE_COLUMNS].to_numpy(dtype=float)
    y_val = df_val["reviewed_label"].to_numpy(dtype=int)
    X_test = df_test[FEATURE_COLUMNS].to_numpy(dtype=float)
    y_test = df_test["reviewed_label"].to_numpy(dtype=int)

    candidate_cs = [0.05, 0.1, 0.5, 1.0, 2.0, 5.0]
    best_c = 1.0
    best_score = (-1.0, -1.0)
    best_pipeline: Optional[Pipeline] = None
    tuning_results = []

    for c_val in candidate_cs:
        pipe = _make_pipeline(c_val, seed)
        pipe.fit(X_train, y_train)
        val_probs = pipe.predict_proba(X_val)[:, 1]
        val_eval_df = df_val.copy()
        val_eval_df["pred_score"] = val_probs
        val_metrics = compute_ranking_metrics(val_eval_df, "pred_score", k=3)
        val_auc = float(roc_auc_score(y_val, val_probs))
        tuning_results.append({
            "C": c_val,
            "val_ndcg_at_3": val_metrics["ndcg_at_3"],
            "val_precision_at_3": val_metrics["precision_at_3"],
            "val_roc_auc": round(val_auc, 4),
        })
        key = (val_metrics["ndcg_at_3"], val_auc)
        if key > best_score:
            best_score = key
            best_c = c_val
            best_pipeline = pipe

    assert best_pipeline is not None

    test_eval_df = df_test.copy()
    test_eval_df["learned_score"] = best_pipeline.predict_proba(X_test)[:, 1]
    test_eval_df["baseline_score"] = test_eval_df.apply(_catalog_baseline_row_score, axis=1)

    learned_test_metrics = compute_ranking_metrics(test_eval_df, "learned_score", k=3)
    baseline_test_metrics = compute_ranking_metrics(test_eval_df, "baseline_score", k=3)

    learned_test_metrics["roc_auc"] = round(float(roc_auc_score(y_test, test_eval_df["learned_score"])), 4)
    baseline_test_metrics["roc_auc"] = round(
        float(roc_auc_score(y_test, test_eval_df["baseline_score"] / 100.0)), 4
    )

    ndcg_diff = round(learned_test_metrics["ndcg_at_3"] - baseline_test_metrics["ndcg_at_3"], 4)
    prec_diff = round(learned_test_metrics["precision_at_3"] - baseline_test_metrics["precision_at_3"], 4)
    auc_diff = round(learned_test_metrics["roc_auc"] - baseline_test_metrics["roc_auc"], 4)
    if ndcg_diff > 0 or prec_diff > 0:
        comparison_note = f"Learned model exceeded baseline on synthetic held-out fixture (NDCG@3 diff {ndcg_diff:+.4f}, Precision@3 diff {prec_diff:+.4f})."
    else:
        comparison_note = (
            f"On this synthetic held-out fixture, the learned model did not outperform the catalog baseline "
            f"(NDCG@3 diff {ndcg_diff:+.4f}, Precision@3 diff {prec_diff:+.4f}, ROC-AUC diff {auc_diff:+.4f}). "
            f"Keep the catalog matcher as default until real counselor-reviewed data shows a verified gain."
        )

    imputer = best_pipeline.named_steps["imputer"]
    clf = best_pipeline.named_steps["clf"]
    transformed_feature_names = list(imputer.get_feature_names_out(FEATURE_COLUMNS))

    artifact_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = artifact_dir / "model_artifact.joblib"
    metadata_path = artifact_dir / "model_metadata.json"

    sources = sorted(df_clean["reviewer_source"].dropna().astype(str).unique().tolist())
    is_synthetic = any("synthetic" in s.lower() or "demo" in s.lower() for s in sources)

    metadata = {
        "model_version": model_version,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "random_seed": seed,
        "feature_schema": {
            "input_features": FEATURE_COLUMNS,
            "transformed_features": transformed_feature_names,
            "excluded_identifiers_and_demographics": [
                "anonymous_student_id (grouping only)",
                "career_slug (pair join only)",
                "names, email, caste, religion, gender (never collected or used)",
            ],
            "preprocessing": "SimpleImputer(strategy='median', add_indicator=True) + StandardScaler()",
            "estimator": f"LogisticRegression(C={best_c})",
        },
        "data_provenance": {
            "total_rows": total_rows,
            "labeled_rows": int(len(labeled)),
            "unlabeled_rows_excluded": unlabeled_count,
            "reviewer_sources": sources,
            "is_synthetic_fixture": is_synthetic,
            "disclosure": (
                "Synthetic metrics describe the labeled local fixture only. Activating a learned model "
                "for genuine student guidance requires reviewed real counselor data and documented held-out evaluation."
                if is_synthetic
                else "Trained on reviewed counselor suitability records."
            ),
        },
        "split_summary": {
            "grouping_column": "anonymous_student_id",
            "disjoint_student_groups_verified": True,
            "train_students": len(train_students),
            "train_rows": int(len(df_train)),
            "validation_students": len(val_students),
            "validation_rows": int(len(df_val)),
            "test_students": len(test_students),
            "test_rows": int(len(df_test)),
        },
        "tuning_summary": {
            "selected_C": best_c,
            "candidates": tuning_results,
        },
        "evaluation_summary": {
            "held_out_learned": learned_test_metrics,
            "held_out_catalog_baseline": baseline_test_metrics,
            "comparison_note": comparison_note,
        },
        "model_coefficients": {
            name: round(float(coef), 4)
            for name, coef in zip(transformed_feature_names, clf.coef_[0])
        },
        "intercept": round(float(clf.intercept_[0]), 4),
    }

    joblib.dump(best_pipeline, artifact_path)
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


def load_model_artifact(artifact_dir: Path) -> Tuple[Optional[Pipeline], Optional[Dict[str, Any]], Optional[str]]:
    artifact_path = artifact_dir / "model_artifact.joblib"
    metadata_path = artifact_dir / "model_metadata.json"

    if not artifact_path.exists() or not metadata_path.exists():
        return None, None, "Learned model artifact not found; falling back to catalog baseline."

    try:
        pipe = joblib.load(artifact_path)
        meta = json.loads(metadata_path.read_text(encoding="utf-8"))
        if meta.get("feature_schema", {}).get("input_features") != FEATURE_COLUMNS:
            return None, None, "Learned model feature schema mismatch; falling back to catalog baseline."
        return pipe, meta, None
    except Exception as exc:
        return None, None, f"Failed to load learned model artifact ({exc}); falling back to catalog baseline."


def evaluate_recommendations(
    student: StudentSnapshotInput,
    careers: List[CareerCatalogInput],
    config: ScoringConfigInput,
    artifact_dir: Path,
) -> Dict[str, Any]:
    baseline_result = evaluate_catalog_baseline(student, careers, config)
    hidden_set = set(student.hidden_career_slugs or [])

    if config.requested_method != "learned_demo":
        baseline_result["tie_info"] = detect_tied_careers(baseline_result["ranked_matches"])
        baseline_result["next_question"] = select_next_useful_question(
            student, careers, config, baseline_result
        )
        return baseline_result

    pipe, meta, err = load_model_artifact(artifact_dir)
    if pipe is None or meta is None:
        baseline_result["requested_method"] = config.requested_method
        baseline_result["fallback_triggered"] = True
        baseline_result["fallback_reason"] = err
        baseline_result["tie_info"] = detect_tied_careers(baseline_result["ranked_matches"])
        baseline_result["next_question"] = select_next_useful_question(
            student, careers, config, baseline_result
        )
        return baseline_result

    try:
        imputer = pipe.named_steps["imputer"]
        scaler = pipe.named_steps["scaler"]
        clf = pipe.named_steps["clf"]
        transformed_names = list(imputer.get_feature_names_out(FEATURE_COLUMNS))

        learned_evals: List[Dict[str, Any]] = []
        for ev in baseline_result["all_evaluations"]:
            factor_by_key = {f["key"]: f for f in ev["factors"]}
            row_vals = np.array([[
                factor_by_key["skills"]["score"] if factor_by_key["skills"]["observed"] else np.nan,
                factor_by_key["aptitude"]["score"] if factor_by_key["aptitude"]["observed"] else np.nan,
                factor_by_key["interests"]["score"] if factor_by_key["interests"]["observed"] else np.nan,
                factor_by_key["subjects_goals"]["score"] if factor_by_key["subjects_goals"]["observed"] else np.nan,
                ev["evidence_coverage"],
            ]], dtype=float)

            prob = float(pipe.predict_proba(row_vals)[:, 1][0])
            fit_score = round(prob * 100.0, 2)

            X_imp = imputer.transform(row_vals)
            X_scaled = scaler.transform(X_imp)
            raw_contribs = clf.coef_[0] * X_scaled[0]

            learned_factors: List[Dict[str, Any]] = []
            base_map = {
                "skills_score": ("skills", "Demonstrated skills", factor_by_key["skills"]),
                "aptitude_score": ("aptitude", "Aptitude", factor_by_key["aptitude"]),
                "interests_score": ("interests", "Interests", factor_by_key["interests"]),
                "subjects_goals_score": ("subjects_goals", "Subjects and goals", factor_by_key["subjects_goals"]),
                "evidence_coverage": ("evidence_coverage", "Evidence coverage", None),
            }
            contrib_by_name = {name: float(c) for name, c in zip(transformed_names, raw_contribs)}

            for col_name, (fkey, label, baseline_f) in base_map.items():
                val = (
                    ev["evidence_coverage"] * 100.0
                    if fkey == "evidence_coverage"
                    else (baseline_f["score"] if baseline_f and baseline_f["observed"] else None)
                )
                observed = True if fkey == "evidence_coverage" else bool(baseline_f and baseline_f["observed"])
                c_val = contrib_by_name.get(col_name, 0.0)
                ind_contrib = contrib_by_name.get(f"missingindicator_{col_name}", 0.0)
                total_contrib = round(c_val + ind_contrib, 3)

                learned_factors.append({
                    "key": fkey,
                    "label": label,
                    "score": round(val, 2) if val is not None else None,
                    "display_score": round(val) if val is not None else None,
                    "observed": observed,
                    "imputed_used": not observed,
                    "log_odds_contribution": total_contrib,
                    "direction": "supports" if total_contrib >= 0 else "lowers",
                    "source_label": (
                        "Combined role evidence"
                        if fkey == "evidence_coverage"
                        else (baseline_f["source_label"] if baseline_f else "Not assessed yet")
                    ),
                })

            top_positive = max(learned_factors, key=lambda item: item["log_odds_contribution"])
            top_negative = min(learned_factors, key=lambda item: item["log_odds_contribution"])

            explanation_summary = (
                f"Scored by logistic regression in demonstration mode (intercept {meta.get('intercept', 0)}). "
                f"Strongest positive push: {top_positive['label']} "
                f"({'+' if top_positive['log_odds_contribution'] >= 0 else ''}{top_positive['log_odds_contribution']} log-odds). "
                + (
                    f"Downward push: {top_negative['label']} ({top_negative['log_odds_contribution']} log-odds)."
                    if top_negative["log_odds_contribution"] < 0
                    else "All observed inputs contributed positively."
                )
            )

            learned_evals.append({
                **ev,
                "fit_score": fit_score,
                "display_fit_score": round(fit_score),
                "explanation_mode": "learned_demo",
                "explanation_summary": explanation_summary,
                "factors": learned_factors,
                "model_intercept": meta.get("intercept", 0.0),
            })

        eligible_all = [e for e in learned_evals if e["eligible_for_ranking"]]
        eligible_all.sort(
            key=lambda e: (-e["fit_score"], -e["evidence_coverage"], e["career_slug"])
        )
        model_ranking = [e["career_slug"] for e in eligible_all]
        for idx, item in enumerate(eligible_all, start=1):
            item["model_rank_position"] = idx

        visible_eligible = [e for e in eligible_all if e["career_slug"] not in hidden_set]
        displayed_ranking = [e["career_slug"] for e in visible_eligible]
        for idx, item in enumerate(visible_eligible, start=1):
            item["rank_position"] = idx

        for item in learned_evals:
            if not item["eligible_for_ranking"]:
                item["model_rank_position"] = None
                item["rank_position"] = None
            elif item["career_slug"] in hidden_set:
                item["rank_position"] = None

        ranked_matches = visible_eligible[:3]
        result = {
            "active_method": "learned_demo",
            "requested_method": config.requested_method,
            "fallback_triggered": False,
            "fallback_reason": None,
            "model_version": meta.get("model_version", "logreg-demo-v1"),
            "catalog_version": config.catalog_version,
            "status": "ranked" if ranked_matches else "insufficient_evidence",
            "top_career_slug": ranked_matches[0]["career_slug"] if ranked_matches else None,
            "model_ranking": model_ranking,
            "displayed_ranking": displayed_ranking,
            "hidden_career_slugs": sorted(hidden_set),
            "recommended_action": baseline_result["recommended_action"] if not ranked_matches else None,
            "ranked_matches": ranked_matches,
            "all_evaluations": sorted(
                learned_evals,
                key=lambda e: (
                    0 if (e["eligible_for_ranking"] and not e["hidden_by_feedback"]) else 1,
                    e["rank_position"] if e["rank_position"] is not None else 999,
                    e["model_rank_position"] if e["model_rank_position"] is not None else 999,
                    -e["fit_score"],
                    e["career_slug"],
                ),
            ),
        }
        result["tie_info"] = detect_tied_careers(ranked_matches)
        result["next_question"] = select_next_useful_question(student, careers, config, baseline_result)
        return result
    except Exception as exc:
        baseline_result["requested_method"] = config.requested_method
        baseline_result["fallback_triggered"] = True
        baseline_result["fallback_reason"] = f"Learned prediction error ({exc}); using catalog baseline."
        baseline_result["tie_info"] = detect_tied_careers(baseline_result["ranked_matches"])
        baseline_result["next_question"] = select_next_useful_question(
            student, careers, config, baseline_result
        )
        return baseline_result

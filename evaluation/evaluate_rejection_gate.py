"""
Evaluate the active ONNX Runtime DiseasePredictor (including quality, human,
plant-foliage, centroid OOD, and confidence rejection gates) across all held-out
crop images in data/yolo/test/.

Usage:
    py -3.11 evaluation/evaluate_rejection_gate.py
"""

from collections import Counter, defaultdict
import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
import time

import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
ML_SERVICE_ROOT = REPO_ROOT / "backend" / "ml_service"
if str(ML_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_SERVICE_ROOT))

from app.model import DiseasePredictor, UnsupportedImageError


def categorize_rejection(message: str) -> str:
    msg = message.lower()
    if "resolution" in msg or "blank" in msg:
        return "resolution_or_blank"
    if "dark" in msg or "overexposed" in msg or "color" in msg:
        return "exposure_or_saturation"
    if "human" in msg or "person" in msg or "not appear to be a crop" in msg:
        return "human_detector"
    if "foliage" in msg or "plant tissue" in msg:
        return "plant_fraction"
    if "does not match any supported crop" in msg:
        return "centroid_ood"
    if "sufficient confidence" in msg:
        return "low_confidence"
    return "other"


def main():
    test_root = REPO_ROOT / "data" / "yolo" / "test"
    if not test_root.exists():
        raise SystemExit(f"Held-out test dataset not found at {test_root}")

    predictor = DiseasePredictor()
    if predictor.model is None:
        raise SystemExit(f"Model failed to load from {predictor.model_path}")

    out_dir = REPO_ROOT / "evaluation" / "all_classes"
    out_dir.mkdir(parents=True, exist_ok=True)

    total = 0
    accepted = 0
    accepted_correct = 0
    rejected_total = 0
    rejection_reasons = Counter()
    latencies_ms = []

    per_class = defaultdict(lambda: {
        "total": 0,
        "accepted": 0,
        "accepted_correct": 0,
        "rejected": 0,
        "reasons": Counter(),
    })

    class_dirs = sorted(p for p in test_root.iterdir() if p.is_dir())
    for cls_dir in class_dirs:
        true_label = cls_dir.name
        for img_path in sorted(cls_dir.iterdir()):
            if not img_path.is_file():
                continue
            total += 1
            stats = per_class[true_label]
            stats["total"] += 1

            t0 = time.perf_counter()
            try:
                with Image.open(img_path) as im:
                    pred = predictor.predict(im)
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                latencies_ms.append(elapsed_ms)

                accepted += 1
                stats["accepted"] += 1
                if pred["disease_name"] == true_label:
                    accepted_correct += 1
                    stats["accepted_correct"] += 1
            except UnsupportedImageError as exc:
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                latencies_ms.append(elapsed_ms)

                reason = categorize_rejection(str(exc))
                rejected_total += 1
                rejection_reasons[reason] += 1
                stats["rejected"] += 1
                stats["reasons"][reason] += 1

    per_class_rows = []
    for cls_name in sorted(per_class):
        s = per_class[cls_name]
        acc_rate = (s["accepted_correct"] / s["accepted"]) if s["accepted"] else 0.0
        rej_rate = (s["rejected"] / s["total"]) if s["total"] else 0.0
        top_reason = s["reasons"].most_common(1)[0][0] if s["reasons"] else ""
        per_class_rows.append({
            "class_name": cls_name,
            "total": s["total"],
            "accepted": s["accepted"],
            "rejected": s["rejected"],
            "false_rejection_rate": round(rej_rate, 4),
            "accepted_accuracy": round(acc_rate, 4),
            "top_rejection_reason": top_reason,
            "reason_breakdown": json.dumps(dict(s["reasons"]), sort_keys=True),
        })

    csv_path = out_dir / "gate_per_class.csv"
    with open(csv_path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(per_class_rows[0].keys()))
        writer.writeheader()
        writer.writerows(per_class_rows)

    summary = {
        "evaluated_at_utc": datetime.now(timezone.utc).isoformat(),
        "model_path": str(predictor.model_path),
        "total_images": total,
        "accepted_images": accepted,
        "rejected_images": rejected_total,
        "overall_false_rejection_rate": round(rejected_total / total, 4) if total else 0.0,
        "accepted_accuracy": round(accepted_correct / accepted, 4) if accepted else 0.0,
        "end_to_end_correct_rate": round(accepted_correct / total, 4) if total else 0.0,
        "rejection_reasons": dict(rejection_reasons),
        "mean_latency_ms": round(float(np.mean(latencies_ms)), 2) if latencies_ms else 0.0,
        "p95_latency_ms": round(float(np.percentile(latencies_ms, 95)), 2) if latencies_ms else 0.0,
        "worst_false_rejection_classes": sorted(
            per_class_rows,
            key=lambda r: r["false_rejection_rate"],
            reverse=True,
        )[:6],
    }

    summary_path = out_dir / "gate_audit_summary.json"
    summary_path.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print(f"Total images: {total}")
    print(f"Accepted: {accepted} ({accepted/total:.2%}) | False rejections: {rejected_total} ({rejected_total/total:.2%})")
    print(f"Accuracy on accepted images: {accepted_correct/accepted:.2%}")
    print(f"End-to-end correct rate: {accepted_correct/total:.2%}")
    print(f"Mean latency: {summary['mean_latency_ms']} ms | P95: {summary['p95_latency_ms']} ms")
    print(f"Rejection reasons: {dict(rejection_reasons)}")
    print("Top false-rejection classes:")
    for row in summary["worst_false_rejection_classes"]:
        print(
            f"  {row['class_name']:28s} rejected={row['rejected']:3d}/{row['total']:3d} "
            f"({row['false_rejection_rate']:.1%}) | top={row['top_rejection_reason']} | acc={row['accepted_accuracy']:.1%}"
        )


if __name__ == "__main__":
    main()

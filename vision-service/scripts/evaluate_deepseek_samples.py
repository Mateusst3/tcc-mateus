"""Call the configured vision API through FastAPI with manually reviewed public photos.

Run from vision-service. Images must already exist locally; this script never downloads
or edits them. Each sample incurs one external provider request. References are an
exploratory convenience sample, not an independent benchmark or bounding-box evaluation.
"""

import argparse
import json
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from time import monotonic

from fastapi.testclient import TestClient

from app.config import get_settings
from app.dependencies import get_detector
from app.detectors import build_detector
from app.main import app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--only", nargs="+", help="Evaluate only these sample IDs")
    parser.add_argument("--model", help="Override the model for this evaluation only")
    args = parser.parse_args()
    manifest = Path(__file__).resolve().parents[1] / "tests/fixtures/real_tables.json"
    samples = json.loads(manifest.read_text())
    if args.only:
        known = {sample["id"] for sample in samples}
        if not set(args.only) <= known:
            parser.error(f"Unknown sample IDs; choose from {sorted(known)}")
        samples = [sample for sample in samples if sample["id"] in args.only]
    settings = get_settings()
    overrides = {}
    if args.model:
        overrides["deepseek_model"] = args.model
    settings = settings.model_copy(update=overrides)
    if settings.detector_backend != "deepseek" or not settings.api_key:
        parser.error("Configure the DeepSeek backend and API key in .env")
    for sample in samples:
        if not (args.images / sample["file"]).is_file():
            parser.error(f"Missing input: {sample['file']}")
    report = {
        "created_at": datetime.now(UTC).isoformat(),
        "configured_model": settings.deepseek_model,
        "scope": "Exploratory sample; partial references; no bounding-box/hero-role scoring",
        "results": [],
    }
    # Reuse the compatible HTTP adapter; no network transport is mocked.
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_detector] = lambda: build_detector(settings)
    with TestClient(app) as client:
        for sample in samples:
            started = monotonic()
            response = client.post(
                "/v1/card-detections",
                files={"image": (sample["file"], (args.images / sample["file"]).read_bytes(),
                                  "image/jpeg")},
            )
            result = {"id": sample["id"], "source": sample["source"],
                      "status": response.status_code, "seconds": round(monotonic() - started, 2)}
            payload = response.json()
            result["response"] = payload
            if response.status_code == 200:
                expected = Counter(tuple(card) for card in sample["cards"])
                actual = Counter((card["rank"], card["suit"]) for card in payload["detections"])
                correct = sum((actual & expected).values())
                context = payload["table_context"]
                result.update({
                    "reference_complete": sample["reference_complete"],
                    "correct_reference_cards": correct,
                    "reference_cards": sum(expected.values()),
                    "missing": list((expected - actual).elements()),
                    "extra_or_unverified": list((actual - expected).elements()),
                    "exact_cards": actual == expected if sample["reference_complete"] else None,
                    "street_correct": context["street"] == sample["street"]
                    if sample["street"] else None,
                    "unreadable_amounts_left_null": context["pot_size"] is None
                    and context["amount_to_call"] is None,
                })
            report["results"].append(result)
            # Save after every call so partial results survive interruption; no config secrets.
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
            summary = {key: value for key, value in result.items() if key != "response"}
            print(json.dumps(summary, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()

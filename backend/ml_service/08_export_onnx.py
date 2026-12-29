"""
Export trained YOLOv8 classification weights (.pt) to a dual-output ONNX model
that returns both class probabilities and the 1280-dim penultimate embedding
used for out-of-distribution (OOD) centroid rejection.

Usage:
    py -3.11 backend/ml_service/08_export_onnx.py
"""

import argparse
import json
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import torch
import torch.nn as nn
from PIL import Image
from ultralytics import YOLO


class DualOutputYOLOv8Classifier(nn.Module):
    """Wraps a YOLOv8 ClassificationModel to output (probs, embedding)."""

    def __init__(self, base_model):
        super().__init__()
        self.base = base_model

    def forward(self, x: torch.Tensor):
        y = []
        for module in self.base.model[:-1]:
            if module.f != -1:
                x = (
                    y[module.f]
                    if isinstance(module.f, int)
                    else [x if j == -1 else y[j] for j in module.f]
                )
            x = module(x)
            y.append(x if module.i in self.base.save else None)

        head = self.base.model[-1]
        if head.f != -1:
            x = (
                y[head.f]
                if isinstance(head.f, int)
                else [x if j == -1 else y[j] for j in head.f]
            )
        embedding = head.pool(head.conv(x)).flatten(1)
        logits = head.linear(embedding)
        probs = torch.softmax(logits, dim=1)
        return probs, embedding


def preprocess_pil(image: Image.Image, size: int = 224) -> np.ndarray:
    """Match Ultralytics classify_transforms: shortest-edge bilinear resize -> center crop -> [0, 1] NCHW."""
    rgb = image.convert("RGB")
    width, height = rgb.size
    if width < height:
        new_w = size
        new_h = int(round(height * (size / width)))
    else:
        new_h = size
        new_w = int(round(width * (size / height)))

    resized = rgb.resize((new_w, new_h), Image.Resampling.BILINEAR)
    left = (new_w - size) // 2
    top = (new_h - size) // 2
    cropped = resized.crop((left, top, left + size, top + size))

    arr = np.asarray(cropped, dtype=np.float32) / 255.0
    chw = np.transpose(arr, (2, 0, 1))
    return np.expand_dims(chw, axis=0)


def export_onnx(weights_path: Path, output_path: Path, imgsz: int = 224) -> None:
    yolo = YOLO(str(weights_path))
    base_model = yolo.model.float().eval()
    wrapper = DualOutputYOLOv8Classifier(base_model).eval()

    dummy_input = torch.randn(1, 3, imgsz, imgsz, dtype=torch.float32)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with torch.no_grad():
        pt_probs, pt_emb = wrapper(dummy_input)

    torch.onnx.export(
        wrapper,
        dummy_input,
        str(output_path),
        input_names=["images"],
        output_names=["probs", "embedding"],
        dynamic_axes={
            "images": {0: "batch"},
            "probs": {0: "batch"},
            "embedding": {0: "batch"},
        },
        opset_version=17,
        do_constant_folding=True,
        dynamo=False,
    )

    # Embed class names into ONNX metadata so best.onnx is self-contained
    names = yolo.names
    class_list = (
        [names[idx] for idx in sorted(names)]
        if isinstance(names, dict)
        else list(names)
    )
    model_proto = onnx.load(str(output_path))
    meta = model_proto.metadata_props.add()
    meta.key = "class_names"
    meta.value = json.dumps(class_list)
    meta_size = model_proto.metadata_props.add()
    meta_size.key = "imgsz"
    meta_size.value = str(imgsz)
    onnx.save(model_proto, str(output_path))

    # Numerical parity verification against PyTorch wrapper
    session = ort.InferenceSession(str(output_path), providers=["CPUExecutionProvider"])
    ort_probs, ort_emb = session.run(None, {"images": dummy_input.numpy()})
    max_prob_diff = float(np.max(np.abs(pt_probs.numpy() - ort_probs)))
    max_emb_diff = float(np.max(np.abs(pt_emb.numpy() - ort_emb)))

    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"Exported ONNX model to: {output_path} ({size_mb:.2f} MB)")
    print(f"Classes embedded: {len(class_list)}")
    print(f"Dummy parity -> max_prob_diff={max_prob_diff:.2e}, max_emb_diff={max_emb_diff:.2e}")
    if max_prob_diff > 1e-4 or max_emb_diff > 1e-3:
        raise RuntimeError("ONNX export numerical divergence exceeded tolerance!")


def main():
    repo_root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--weights",
        type=Path,
        default=repo_root / "runs" / "classify" / "models" / "yolov8" / "train" / "weights" / "best.pt",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=repo_root / "runs" / "classify" / "models" / "yolov8" / "train" / "weights" / "best.onnx",
    )
    parser.add_argument("--imgsz", type=int, default=224)
    args = parser.parse_args()
    export_onnx(args.weights, args.output, args.imgsz)


if __name__ == "__main__":
    main()

"""
Export the production checkpoint to the ONNX file the API serves.

    python -m ml.models.export_onnx

Run it after every promotion: the API reads emotion.onnx, not best_model.pt.
"""

import json
from pathlib import Path

import onnx
import torch

from ml.inference.predictor import EmotionPredictor

FINAL_DIR = Path(__file__).resolve().parent / "checkpoints" / "final"


class _Exported(torch.nn.Module):
    """Takes 0-255 grayscale faces; returns probabilities averaged over each face and its mirror image."""

    def __init__(self, model: torch.nn.Module):
        super().__init__()
        self.model = model

    def forward(self, face: torch.Tensor) -> torch.Tensor:
        x = face / 127.5 - 1
        return (self.model(x).softmax(1) + self.model(x.flip(3)).softmax(1)) / 2


def export(checkpoint: Path = FINAL_DIR / "best_model.pt", output: Path = FINAL_DIR / "emotion.onnx") -> Path:
    predictor = EmotionPredictor(checkpoint)
    torch.onnx.export(
        _Exported(predictor.model).eval(), (torch.zeros(1, 1, 48, 48),), str(output),
        input_names=["face"], output_names=["probabilities"],
        dynamic_axes={"face": {0: "n"}, "probabilities": {0: "n"}}, dynamo=False,
    )
    graph = onnx.load(output)
    onnx.helper.set_model_props(graph, {
        "labels": json.dumps(list(predictor.class_names)),
        "model_version": predictor.model_version,
    })
    onnx.save(graph, output)
    return output


if __name__ == "__main__":
    print(f"Exported {export()}")

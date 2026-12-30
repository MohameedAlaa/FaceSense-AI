"""
FaceSense AI - ONNX Emotion Predictor
Serves the exported model without PyTorch, so the API fits on a small server.
"""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Union

import cv2
import numpy as np
import onnxruntime as ort


def _open(model_path: Union[str, Path]) -> ort.InferenceSession:
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    options.enable_cpu_mem_arena = False  # give memory back after each face; the server has 512 MB
    return ort.InferenceSession(str(model_path), options, providers=["CPUExecutionProvider"])


class EfficientNetExpressions:
    """
    EmotiEffLib's EfficientNet-B0, see ml/models/pretrained/README.md. It reads colour, which the FER2013 model cannot.
    Its eighth expression, contempt, is left out.
    """

    VERSION = "EfficientNetB0-vgaf"
    LABELS = ("angry", "contempt", "disgust", "fear", "happy", "neutral", "sad", "surprise")
    MEAN = np.array([0.485, 0.456, 0.406], np.float32)
    SPREAD = np.array([0.229, 0.224, 0.225], np.float32)

    def __init__(self, model_path: Union[str, Path], class_names: Sequence[str]):
        self.session = _open(model_path)
        self.input_name = self.session.get_inputs()[0].name
        self.order = [self.LABELS.index(name) for name in class_names]

    def scores(self, face: np.ndarray) -> np.ndarray:
        """Probabilities in the order of class_names, for one face."""
        rgb = cv2.cvtColor(face, cv2.COLOR_GRAY2RGB if face.ndim == 2 else cv2.COLOR_BGR2RGB)
        shrink = face.shape[0] > 224
        rgb = cv2.resize(rgb, (224, 224), interpolation=cv2.INTER_AREA if shrink else cv2.INTER_LINEAR)
        x = (rgb.astype(np.float32) / 255 - self.MEAN) / self.SPREAD
        out = self.session.run(None, {self.input_name: x.transpose(2, 0, 1)[None]})[0][0][self.order]
        out = np.exp(out - out.max())
        return out / out.sum()


class OnnxEmotionPredictor:
    """
    Classifies face crops. Results have the same shape as EmotionPredictor's.
    Scores are averaged over each face and its mirror image inside the model file, then with the second model's, if given.
    """

    def __init__(
        self,
        model_path: Union[str, Path],
        confidence_threshold: float = 0.0,
        second_model_path: Optional[Union[str, Path]] = None,
    ):
        self.session = _open(model_path)
        self.confidence_threshold = float(confidence_threshold)
        # Label order and version travel inside the model file, so they cannot drift from the weights.
        meta = self.session.get_modelmeta().custom_metadata_map
        self.class_names: List[str] = json.loads(meta["labels"])
        self.model_version: str = meta["model_version"]
        self.second = EfficientNetExpressions(second_model_path, self.class_names) if second_model_path else None
        if self.second:
            self.model_version += f" + {self.second.VERSION}"

    @staticmethod
    def preprocess(face: np.ndarray) -> np.ndarray:
        gray = face if face.ndim == 2 else cv2.cvtColor(face, cv2.COLOR_BGR2GRAY)
        return cv2.resize(gray, (48, 48), interpolation=cv2.INTER_AREA)

    def predict_batch(
        self, faces: Sequence[np.ndarray], confidence_threshold: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        if not faces:
            return []
        threshold = self.confidence_threshold if confidence_threshold is None else float(confidence_threshold)
        batch = np.stack([self.preprocess(face) for face in faces]).astype(np.float32)[:, None]
        rows = self.session.run(None, {"face": batch})[0]
        if self.second:
            rows = [(row + self.second.scores(face)) / 2 for row, face in zip(rows, faces)]
        results = []
        for row in rows:
            scores = dict(zip(self.class_names, map(float, row)))
            top = max(scores, key=scores.get)
            uncertain = scores[top] < threshold
            results.append({
                "predicted_emotion": "uncertain" if uncertain else top,
                "raw_predicted_emotion": top,
                "confidence": scores[top],
                "probabilities": scores,
                "is_uncertain": uncertain,
                "model_version": self.model_version,
            })
        return results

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


class OnnxEmotionPredictor:
    """
    Classifies face crops. Results have the same shape as EmotionPredictor's.
    Scores are averaged over each face and its mirror image inside the model file.
    """

    def __init__(self, model_path: Union[str, Path], confidence_threshold: float = 0.0):
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        self.session = ort.InferenceSession(str(model_path), options, providers=["CPUExecutionProvider"])
        self.confidence_threshold = float(confidence_threshold)
        # Label order and version travel inside the model file, so they cannot drift from the weights.
        meta = self.session.get_modelmeta().custom_metadata_map
        self.class_names: List[str] = json.loads(meta["labels"])
        self.model_version: str = meta["model_version"]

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
        results = []
        for row in self.session.run(None, {"face": batch})[0]:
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

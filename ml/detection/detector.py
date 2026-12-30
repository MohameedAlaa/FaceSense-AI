"""
FaceSense AI - Face Detection Module
Multi-face detection with OpenCV's Res10 SSD network, loaded from ml/detection/weights/.
"""

import threading
from pathlib import Path
from typing import Iterator, List, Tuple

import cv2
import numpy as np

WEIGHTS_DIR = Path(__file__).resolve().parent / "weights"
MAX_NETWORK_SIDE = 1200

Box = Tuple[int, int, int, int]


def _overlap(a: Box, b: Box) -> float:
    """Shared area as a fraction of the smaller box."""
    width = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])
    height = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1])
    return max(0, width) * max(0, height) / min(a[2] * a[3], b[2] * b[3])


class FaceDetector:
    """
    Detects faces in BGR, BGRA or grayscale images.
    Returns (x, y, w, h) boxes in the pixels of the input image, largest first.
    """

    def __init__(self, min_confidence: float = 0.7):
        self.min_confidence = float(min_confidence)
        self._net = cv2.dnn.readNetFromCaffe(
            str(WEIGHTS_DIR / "detector.prototxt"), str(WEIGHTS_DIR / "detector.caffemodel")
        )
        # cv2.dnn networks keep their input between calls, so they are not safe to share between threads.
        self._lock = threading.Lock()

    def _scan(self, frame: np.ndarray, short_side: int) -> Iterator[Box]:
        h, w = frame.shape[:2]
        scale = short_side / min(h, w)
        size = tuple(max(1, min(round(side * scale), MAX_NETWORK_SIDE)) for side in (w, h))
        with self._lock:
            self._net.setInput(cv2.dnn.blobFromImage(frame, 1.0, size, (104, 177, 123)))
            found = self._net.forward()[0, 0]
        for _, _, confidence, x1, y1, x2, y2 in found:
            if confidence < self.min_confidence:
                continue
            x1, x2 = np.clip([x1 * w, x2 * w], 0, w).astype(int).tolist()
            y1, y2 = np.clip([y1 * h, y2 * h], 0, h).astype(int).tolist()
            box_w, box_h = x2 - x1, y2 - y1
            # Slivers cut off by the image border are not faces.
            if min(box_w, box_h) >= 12 and 0.4 <= box_w / box_h <= 1.6:
                yield x1, y1, box_w, box_h

    def _confirm(self, frame: np.ndarray, box: Box) -> bool:
        """
        Looks again at just this place. Beside a large face the network can be 97% sure of an empty wall or ceiling;
        on its own that place scores nothing, while a real face is found again.
        """
        close = self.crop_face(frame, box, margin_ratio=0.75)
        _, _, w, h = box
        side = close.shape[0]
        middle = ((side - w) // 2, (side - h) // 2, w, h)
        return any(_overlap(found, middle) > 0.5 for found in self._scan(close, 300))

    def detect_faces(self, frame: np.ndarray) -> List[Box]:
        if frame is None or frame.size == 0:
            return []
        if frame.ndim == 2:
            frame = cv2.cvtColor(frame, cv2.COLOR_GRAY2BGR)
        elif frame.ndim == 3 and frame.shape[2] == 4:
            frame = cv2.cvtColor(frame, cv2.COLOR_BGRA2BGR)
        elif frame.ndim != 3 or frame.shape[2] != 3:
            return []

        faces = [box for box in self._scan(frame, 300) if self._confirm(frame, box)]
        # A finer pass finds small faces the first one misses, but repeats large ones, so only new places count.
        if min(frame.shape[:2]) >= 450:
            for box in self._scan(frame, 600):
                if all(_overlap(box, face) < 0.2 for face in faces) and self._confirm(frame, box):
                    faces.append(box)
        return sorted(faces, key=lambda b: -b[2] * b[3])

    def crop_face(self, frame: np.ndarray, bbox: Box, margin_ratio: float = 0.0) -> np.ndarray:
        """
        Square crop centred on the face, the framing FER2013 uses.
        The longer side of the box sets the size; past the image border the edge pixels are repeated.
        """
        if frame is None or frame.size == 0:
            raise ValueError("Input frame is empty.")
        x, y, w, h = bbox
        h_img, w_img = frame.shape[:2]
        if w <= 0 or h <= 0 or x >= w_img or y >= h_img or x + w <= 0 or y + h <= 0:
            raise ValueError(f"Box {bbox} is outside the {w_img}x{h_img} image.")

        side = round(max(w, h) * (1 + 2 * margin_ratio))
        left, top = x + w // 2 - side // 2, y + h // 2 - side // 2
        right, bottom = left + side, top + side
        inside = frame[max(0, top):min(h_img, bottom), max(0, left):min(w_img, right)]
        return cv2.copyMakeBorder(
            inside,
            max(0, -top), max(0, bottom - h_img), max(0, -left), max(0, right - w_img),
            cv2.BORDER_REPLICATE,
        )

"""Face detector tests that need neither the dataset nor PyTorch, so they run everywhere."""

import unittest
from pathlib import Path

import cv2
import numpy as np

from ml.detection.detector import FaceDetector

PROJECT_ROOT = Path(__file__).resolve().parent.parent


class TestFaceDetector(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.detector = FaceDetector()

    def test_detector_initialization(self):
        """Verify FaceDetector loads its network."""
        self.assertFalse(self.detector._net.empty())

    def test_empty_and_invalid_frame_handling(self):
        """Verify detector handles None, empty arrays, or invalid dimensions without crashing."""
        self.assertEqual(self.detector.detect_faces(None), [])
        self.assertEqual(self.detector.detect_faces(np.array([])), [])
        self.assertEqual(self.detector.detect_faces(np.zeros((0, 0, 3), dtype=np.uint8)), [])
        self.assertEqual(self.detector.detect_faces(np.zeros((10, 10, 5), dtype=np.uint8)), [])

    def test_no_face_image_returns_empty_list(self):
        """Verify an image without faces returns an empty list."""
        blank = np.zeros((720, 1280, 3), dtype=np.uint8)
        bboxes = self.detector.detect_faces(blank)
        self.assertEqual(bboxes, [])

    def test_small_and_tilted_faces_are_found_once(self):
        """The Haar cascade this replaced found none of these."""
        photo = cv2.imread(str(PROJECT_ROOT / "frontend" / "public" / "multi_face_sample.jpg"))
        small = np.full((900, 1600, 3), 150, np.uint8)
        small[300:480, 200:520] = cv2.resize(photo, (320, 180), interpolation=cv2.INTER_AREA)
        self.assertEqual(len(self.detector.detect_faces(small)), 2)

        h, w = photo.shape[:2]
        for angle in (-20, 20):
            turn = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 0.8)
            tilted = cv2.warpAffine(photo, turn, (w, h), borderMode=cv2.BORDER_REPLICATE)
            self.assertEqual(len(self.detector.detect_faces(tilted)), 2, f"tilt {angle}")

    def test_empty_wall_beside_a_large_face_is_not_a_face(self):
        """The fine pass alone reports extra faces in every one of these scenes."""
        portrait = cv2.imread(str(PROJECT_ROOT / "frontend" / "public" / "demo" / "portrait.jpg"))
        for width, height, left in ((1091, 609, 190), (1280, 720, 500), (960, 720, 150)):
            scene = np.full((height, width, 3), 150, np.uint8)
            scene[-600:, left:left + 512] = portrait
            self.assertEqual(len(self.detector.detect_faces(scene)), 1, f"{width}x{height}")

    def test_crop_is_square_even_at_the_border(self):
        frame = np.zeros((100, 200, 3), np.uint8)
        for box in ((0, 0, 40, 60), (170, 50, 30, 50), (80, 10, 90, 90)):
            crop = self.detector.crop_face(frame, box, margin_ratio=0.05)
            self.assertEqual(crop.shape[0], crop.shape[1])

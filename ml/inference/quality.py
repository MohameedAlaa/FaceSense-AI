"""
Says what about a face photo makes the reading less reliable.

The limits were measured, not guessed: 145 colour photos were damaged step by step until the model stopped giving the
answer it gave for the clean photo. Around each limit, a third to a half of the answers had changed. That was the FER2013
model alone. The pair now served is as easily fooled by blur but steadier in the dark, so there the advice comes early.
On undamaged photos about 1 in 80 gets a warning. A face cut by the photo's lower edge changed its answer in 7 of 19 tries.
"""

from typing import List

import cv2
import numpy as np

MIN_SIDE = 40  # the model reads 48 x 48; at 32 pixels 30% of the FER2013 model's answers changed, at 48 only 4%
MIN_LIGHT = 50  # average brightness, 0 to 255
MAX_WHITE = 0.3  # share of the face burnt out to white
MIN_CONTRAST = 14  # spread of brightness
MIN_DETAIL = 0.06  # edges left at the size the model reads, relative to contrast


def find_problems(face: np.ndarray, cut_off: bool = False) -> List[str]:
    """Problems of one face crop: "small", "cut_off", "dark", "bright", "flat", "blurry". Empty when it is fine."""
    gray = face if face.ndim == 2 else cv2.cvtColor(face, cv2.COLOR_BGR2GRAY)
    seen = cv2.resize(gray, (48, 48), interpolation=cv2.INTER_AREA).astype(np.float32)
    middle = seen[5:43, 5:43]  # the corners are background

    problems = []
    if min(gray.shape) < MIN_SIDE:
        problems.append("small")
    if cut_off:
        problems.append("cut_off")
    if middle.mean() < MIN_LIGHT:
        problems.append("dark")
    elif (middle > 250).mean() > MAX_WHITE:
        problems.append("bright")
    elif middle.std() < MIN_CONTRAST:
        problems.append("flat")
    if cv2.Laplacian(seen, cv2.CV_32F).var() < MIN_DETAIL * (seen.var() + 1):
        problems.append("blurry")
    return problems

"""
FaceSense AI - Backend Application Package
"""

import os

# OpenCV reads this limit once, when it is first imported. It stops small files that unpack into huge images.
os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", str(25_000_000))

__version__ = "1.0.0"

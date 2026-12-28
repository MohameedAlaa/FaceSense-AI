<p align="center">
  <img src="docs/banner.svg" alt="FaceSense AI — Biometric Expression Telemetry Banner" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PyTorch-ResidualCNN-EE4C2C?style=flat-square&logo=pytorch&logoColor=white" alt="PyTorch" />
  <img src="https://img.shields.io/badge/OpenCV-Haar%20%2B%20CLAHE-5C3EE8?style=flat-square&logo=opencv&logoColor=white" alt="OpenCV" />
  <img src="https://img.shields.io/badge/FastAPI-REST%20API-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white" alt="SQLAlchemy" />
  <img src="https://img.shields.io/badge/Alembic-Migrations-6BA81E?style=flat-square" alt="Alembic" />
  <img src="https://img.shields.io/badge/PostgreSQL-Persistence-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Auth-Argon2id%20%2B%20JWT-F59E0B?style=flat-square" alt="Argon2id and JWT" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0B1020" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Three.js-3D%20Biometric%20Mesh-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/GSAP-ScrollTrigger-88CE02?style=flat-square&logo=greensock&logoColor=0B1020" alt="GSAP" />
  <img src="https://img.shields.io/badge/Tests-302%20Functions-10B981?style=flat-square" alt="302 Test Functions" />
</p>

# FaceSense AI

End-to-end facial expression recognition system combining a custom lightweight PyTorch Residual CNN (`1,259,751` parameters), a security-hardened FastAPI REST backend, a human-in-the-loop feedback review store with rollback-protected model promotion, and an interactive React 19 + Three.js + GSAP web dashboard.

> **Responsible AI & Scope Notice**  
> FaceSense AI classifies visible morphological facial expressions into the 7 discrete FER2013 categories (*Angry, Disgust, Fear, Happy, Neutral, Sad, Surprise*). Facial expressions do not have an invariant one-to-one mapping to internal human emotional states. This system is engineered for transparent, human-in-the-loop visual analysis and does **not** perform biometric identification, affective mind-reading, or covert surveillance.

---

## System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite 8 + Tailwind 4\n(Three.js 3D Mesh, GSAP, Canvas Capture)"]
    API["FastAPI Security Gate\n(Argon2id, PyJWT, Rate Limit, 10MB MIME Check)"]
    DET["OpenCV FaceDetector\n(Haar Cascade, 640px Downscale, CLAHE, 48x48)"]
    CNN["ResidualEmotionCNN\n(PyTorch, 1,259,751 Params, Batched Inference)"]
    GATE["Confidence Gate\n(Default Threshold tau = 0.50)"]
    PRED["7-Class Probabilities\nor Explicit Uncertain State"]
    STORE["Feedback Review Store\n(PostgreSQL + JSONL Audit Logs)"]
    ADMIN["Admin Review & Retraining Gate\n(Approve/Reject, Promotion + Backup Rollback)"]

    UI -->|"Multipart Upload / JPEG Q=0.85"| API
    API --> DET
    DET --> CNN
    CNN --> GATE
    GATE --> PRED
    PRED -->|"Bounding Boxes + Scores"| UI
    UI -->|"Per-Face Corrections"| API
    API --> STORE
    STORE --> ADMIN
    ADMIN -.->|"Promoted Checkpoint"| CNN
```

---

## Verified Model Evaluation & Results

The active production checkpoint (`ResidualEmotionCNN-Candidate-epoch39`, **1,259,751 parameters**) was evaluated on the full **FER2013 test split (7,178 images)** out of **35,887 total FER2013 images** (`28,709` train / `7,178` test) across **7 expression classes**.

### Production Checkpoint vs. Earlier Epoch-24 Run

> **Important Comparison Clarification**  
> The comparison checkpoint scoring `55.63%` test accuracy / `50.58%` macro F1 (`model_backup_epoch24_residualemotioncnn_*`) was an **earlier epoch-24 training run of the same `ResidualEmotionCNN` architecture**, **not** a separate plain-CNN baseline. The separate plain-CNN baseline (`BaselineEmotionCNN`, `1,206,567` parameters) scored **19.07% accuracy after 5 epochs** in [`notebooks/03_baseline_training_analysis.ipynb`](notebooks/03_baseline_training_analysis.ipynb). Consequently, the **+10.85 Macro F1** improvement reflects extended 39-epoch training with cosine annealing, regularization, and training schedule refinements on `ResidualEmotionCNN` rather than residual skip connections alone.

| Evaluation Metric | Earlier `ResidualEmotionCNN` (Epoch 24) | Active `ResidualEmotionCNN` (Epoch 39) | Net Delta | Gate Status |
|---|:---:|:---:|:---:|:---:|
| **Test Accuracy** (7,178 images) | 55.63% | **62.84%** | **+7.22%** | **PASSED** |
| **Test Macro F1** | 50.58% | **61.43%** | **+10.85%** | **PASSED** |
| **Test Weighted F1** | 53.69% | **62.25%** | **+8.56%** | **PASSED** |
| **Test Loss** | 1.1653 | **1.0020** | **-0.1633** | **PASSED** |

*Verified directly from [`ml/models/checkpoints/final/model_metadata.json`](ml/models/checkpoints/final/model_metadata.json) and [`notebooks/02_model_training.ipynb`](notebooks/02_model_training.ipynb).*

### Per-Class Test Performance (7,178 FER2013 Test Images)

| Expression Class | Earlier Epoch-24 F1 | Active Epoch-39 F1 | Absolute Delta |
|---|:---:|:---:|:---:|
| **Happy** | 79.22% | **84.18%** | +4.96% |
| **Surprise** | 71.47% | **76.35%** | +4.89% |
| **Disgust** | 44.13% | **67.54%** | +23.42% |
| **Neutral** | 54.05% | **60.25%** | +6.20% |
| **Angry** | 46.36% | **55.49%** | +9.14% |
| **Sad** | 41.56% | **48.75%** | +7.19% |
| **Fear** | 17.29% | **37.43%** | +20.14% |

- **Strongest Class:** `Happy` (`84.18%` F1) due to clear geometric smile cues and strong class support.
- **Hardest Class:** `Fear` (`37.43%` F1) due to visual overlap with `Surprise` and `Sad` at `48×48` grayscale resolution; low-confidence frames below `τ = 0.50` route cleanly to the explicit `Uncertain` state.
- **Model Capacity:** `ResidualEmotionCNN` contains **1,259,751 trainable parameters** (compared to `1,206,567` parameters in `BaselineEmotionCNN`, a `+4.4%` architectural footprint for 4 residual stages + Global Average Pooling).

### Transparent Note on Human-in-the-Loop Feedback & Promotion Gate

- **What is implemented:** End-to-end per-face feedback submission (`upload`, `camera`, and `live_snapshot` sources), PostgreSQL + JSONL audit storage, an administrative approve/reject review queue, retraining dataset assembly, and an automated promotion gate with timestamped rollback backups.
- **Current empirical scope:** The currently promoted Epoch-39 checkpoint incorporated **1 validated feedback sample** during its retraining run—so the **62.84% / 61.43%** scores are driven by FER2013 training and schedule optimization, **not** by large-scale feedback volume.
- **Evaluation split transparency:** The current automated promotion gate evaluates candidate checkpoints directly on the FER2013 test split (`test_accuracy`, `test_macro_f1`). Moving automated gating strictly to a dedicated held-out validation split to eliminate test-split selection bias is tracked in the Roadmap below.

---

## Key Engineering Highlights

- **3D Biometric Optical Frontend (`frontend/`):** React 19 + Vite 8 + Tailwind CSS v4 interface featuring an interactive Three.js 3D biometric facial-landmark neural mesh with laser latitude scanning and mouse parallax, GSAP + ScrollTrigger choreography, `ThemeContext` dark/light mode, and lazy-loaded workspace routes (`React.lazy` / `Suspense`).
- **3 Live Vision Input Modes:** Multi-face image upload, single-frame webcam capture (JPEG `Q=0.85` compression), and throttled live webcam streaming (`~250ms` interval with in-flight request lock; streaming never auto-submits feedback).
- **Batched Inference & Detector Downscaling:** High-resolution frames are proportionally scaled to `640px` max-dimension before Haar Cascade detection + CLAHE contrast normalization, then all detected crops are evaluated in a single PyTorch `predict_batch` forward pass.
- **Confidence Thresholding (`Uncertain` State):** Predictions with top softmax probability `< 0.50` explicitly surface as `Uncertain` instead of forcing noisy low-confidence labels.
- **Defense-in-Depth Security (`backend/`):**
  - **Argon2id** password hashing (`argon2-cffi`) and HMAC-SHA256 **PyJWT** bearer tokens.
  - Zero-trust startup check rejecting missing or placeholder `JWT_SECRET_KEY`.
  - One-time `ADMIN_BOOTSTRAP_KEY` disabled permanently once an administrator exists.
  - Per-IP sliding-window rate limiting (`/predict`: 30/min, `/feedback`: 60/min, `/auth`: 10/min) with bounded eviction (`RATE_LIMIT_MAX_KEYS=10000`).
  - Strict 10MB payload cap, MIME whitelist (`image/jpeg`, `image/png`, `image/webp`), OpenCV byte decoding verification, strict CORS validation, and OWASP HTTP security headers.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Deep Learning & ML** | PyTorch, torchvision, NumPy, SciPy, scikit-learn |
| **Computer Vision** | OpenCV (`cv2`), Haar Cascade Classifiers, CLAHE |
| **Backend & API** | FastAPI, Pydantic v2, Starlette, Uvicorn, Python 3.11 |
| **Database & Migrations** | PostgreSQL, SQLAlchemy 2.0, Alembic, psycopg (with JSONL fallback) |
| **Security & Auth** | Argon2id (`argon2-cffi`), PyJWT, HTTP Bearer Auth, OWASP Middleware |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router v7, Three.js, GSAP (`ScrollTrigger`), Canvas API |
| **Testing & Quality** | `pytest` (ML + Backend), Node.js native test runner (`node:test`), Oxlint |

---

## Project Structure

```text
FaceSense-AI/
├── backend/                     # FastAPI REST API, Auth, Rate Limiting & Alembic
│   ├── alembic/                 # PostgreSQL schema migrations
│   ├── app/
│   │   ├── api/v1/endpoints/    # auth, predict, feedback, model endpoints
│   │   ├── core/                # config, security, rate_limit, dependencies
│   │   ├── db/                  # SQLAlchemy session & engine pooling
│   │   ├── models/              # User & Feedback ORM models
│   │   ├── schemas/             # Pydantic v2 request/response schemas
│   │   ├── services/            # prediction, feedback & auth orchestrators
│   │   └── main.py              # FastAPI app & OWASP security middleware
│   └── tests/                   # 156 backend API, DB & security test functions
├── configs/                     # YAML training & dataloader configurations
├── docs/
│   └── banner.svg               # Animated dark-mode-native optical SVG banner
├── frontend/                    # React 19 + Vite 8 + Tailwind 4 web application
│   ├── src/
│   │   ├── components/          # BiometricMeshCanvas (Three.js), LiveCamera, CameraCapture, UI
│   │   ├── contexts/            # AuthContext & ThemeContext
│   │   ├── data/demo/           # Verified FER2013 telemetry metrics
│   │   ├── pages/               # Landing, Analyze, Dashboard, Admin, Insights, History, Settings
│   │   └── routes/              # AppRoutes with React.lazy code splitting & AdminRoute
│   └── tests/                   # 50 frontend Node.js test functions
├── ml/                          # PyTorch ML core & OpenCV detection
│   ├── data/                    # FER2013 loaders & augmentations
│   ├── detection/               # FaceDetector (Haar Cascade + 640px downscale + CLAHE)
│   ├── evaluation/              # Metrics, confusion matrices & reports
│   ├── feedback/                # Feedback dataset builder & validation
│   ├── inference/               # EmotionPredictor, CLI image & webcam scripts
│   ├── models/                  # ResidualEmotionCNN (1,259,751 params) & BaselineEmotionCNN
│   └── training/                # Trainer, Retrainer & ModelComparator promotion gate
├── notebooks/                   # Training, exploration & 5-epoch baseline notebooks
├── scripts/                     # Performance benchmark runner (benchmark_v2.py)
├── tests/                       # 96 ML pipeline, model & detection test functions
├── .env.example                 # Environment template
└── README.md
```

---

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- PostgreSQL (optional; JSONL / local fallbacks supported for standalone evaluation)

### 1. Environment Configuration
```powershell
git clone https://github.com/MohameedAlaa/FaceSense-AI.git
cd FaceSense-AI

# Create the virtual environment and install the packages
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Copy environment template and generate a strong JWT secret
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
```
Paste the generated hex token into `JWT_SECRET_KEY` inside `.env`.

### 2. Run Backend API
```powershell
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```
- Interactive OpenAPI Docs: `http://127.0.0.1:8000/docs`
- Health Endpoint: `http://127.0.0.1:8000/health`

### 3. Run Frontend Application
```powershell
cd frontend
npm install
npm run dev
```
- Web Application: `http://localhost:5173`

### 4. Standalone CLI Inference
```powershell
# Single-image classification
.\.venv\Scripts\python.exe ml/inference/predict.py --image "path/to/image.jpg"

# Standalone OpenCV webcam stream (Q / ESC to exit, S to snapshot)
.\.venv\Scripts\python.exe ml/inference/webcam.py
```

---

## Automated Testing Suite

The codebase includes **302 test functions** across three dedicated suites:

| Suite | Command | Test Functions |
|---|---|:---:|
| **ML & Vision Pipeline** | `.\.venv\Scripts\python.exe -m pytest tests/ -v` | **96** |
| **Backend API & Security** | `.\.venv\Scripts\python.exe -m pytest backend/tests/ -v` | **156** |
| **Frontend Logic & Routes** | `cd frontend && node --test tests/*.test.mjs` | **50** |
| **Total Codebase Coverage** | | **302** |

---

## Known Limitations & Roadmap

### Known Limitations
1. **FER2013 Imbalance & Low Resolution:** `48×48` grayscale inputs and class imbalance (`Happy` over-represented; `Disgust` has only 111 test images) cap natural micro-expression separation, especially on `Fear` (`37.43%` F1).
2. **Test-Split Promotion Gating:** The current automated promotion comparator evaluates candidate checkpoints on the FER2013 test split; repeated candidate promotions should instead gate exclusively on a held-out validation split.
3. **Minimal Feedback Volume So Far:** Although the human-in-the-loop review queue and retraining gate are built end-to-end, only 1 feedback sample was included in the active Epoch-39 checkpoint.
4. **Haar Cascade Pose Sensitivity:** OpenCV Haar Cascades degrade on steep head tilts, strong side profiles, and harsh directional backlighting compared to modern neural detectors.

### Roadmap
- [ ] **Validation-Only Promotion Gate:** Isolate candidate comparison strictly onto a held-out validation split, reserving the FER2013 test split for one-time final reporting.
- [ ] **Modern Neural Face Detector:** Add an optional ONNX lightweight detector (e.g., UltraFace / YuNet) alongside Haar Cascades for angled-face recall.
- [ ] **Class Re-Weighting / Focal Loss:** Improve minority-class recall (`Fear` and `Sad`) during retraining.
- [ ] **Containerized Deployment & CI:** Add multi-stage Docker Compose deployment and GitHub Actions running all 302 tests on pull requests.

---

## Author

Developed by **Mohamed Alaa** as an end-to-end computer vision, deep learning, backend security, and interactive frontend engineering showcase.

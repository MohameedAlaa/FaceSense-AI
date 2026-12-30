<a href="https://facesense-ai-brown.vercel.app"><img src="docs/banner.svg" alt="FaceSense: a 3D face goes through happy, surprise, angry, sad, fear, disgust and neutral" width="100%"></a>

# FaceSense AI

**[Open the app](https://facesense-ai-brown.vercel.app)**

FaceSense finds every face in a photo, a video or a live camera and scores each one across seven expressions: angry, disgust,
fear, happy, neutral, sad and surprise. People can correct it, an administrator checks the corrections, and the approved
ones can be used to retrain the model.

![The Analyze screen: a portrait with the face marked, and a 3D face copying the expression above its seven scores](docs/analyze.jpg)

> **Scope.** The model reads the expression a face is showing. That is not the same as what the person feels. Do not use
> it to judge, identify or monitor anyone.

## How good is it?

| FER2013 test set | Photos | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Photos that do not also appear in the training set | 6,309 | **62.8%** | **0.59** |
| Full test set | 7,178 | 64.0% | 0.62 |

869 test photos are also in the training set, so the first row is the fair one. `python scripts/evaluate_model.py`
reproduces these numbers in a few minutes.

F1 per expression on the full test set: happy 0.87, surprise 0.74, disgust 0.62, neutral 0.60, angry 0.58, sad 0.53,
fear 0.39. The app's Model page shows what each expression is mistaken for.

FER2013 is small, grey and old, so the models were also compared on 1,015 colour photos, 145 per expression, from a public copy
of RAF-DB:

| Colour photos | Accuracy | Macro F1 |
|---|---:|---:|
| The FER2013 model alone | 40.1% | 0.34 |
| **Both models averaged (what the app uses)** | **57.3%** | **0.54** |

When the pair is at least half sure, which is half of the time, it is right on 75% of them. Disgust (10%) and surprise (33%)
stay weak on these photos, and neutral got worse, from 67% to 59%.

## How it works

```mermaid
flowchart LR
    UI["React app"] -->|photo or frame| API["FastAPI"]
    API --> DET["Face detector (OpenCV SSD)"]
    DET --> CNN["Two expression models, averaged (ONNX Runtime)"]
    CNN -->|boxes and scores| UI
    UI -->|corrected label| API
    API --> DB[("PostgreSQL")]
    DB --> REVIEW["Admin review"]
    REVIEW -.->|approved faces| TRAIN["Retraining (PyTorch)"]
    TRAIN -.->|only if it scores better| CNN
```

- **Detector:** a Res10 SSD network, run at one or two sizes so small faces in large photos are found.
- **Model:** the average of two. A residual CNN with 1,259,751 parameters, trained here on FER2013, reads each face and its
  mirror image in 48 by 48 grey pixels. EfficientNet-B0 from [EmotiEffLib](https://github.com/sb-ai-lab/EmotiEffLib)
  (Apache-2.0) reads it in 224 by 224 colour. A top score under 50% is reported as uncertain. The second model was trained on
  AffectNet, whose photos are licensed for research, so check that before any commercial use.
- **Photo advice:** a face that is blurry, dark, washed out, very small or cut off is still read, with a note to trust it
  less. The limits come from damaging photos step by step until the model changed its answer.
- **Video:** up to 30 moments, spread evenly, are read one at a time. The video file itself never leaves the device. A moment
  that fails is shown as a gap. The timeline follows the largest face, which may not be the same person throughout.
- **Server:** needs no PyTorch. GitHub checks on every push that it stays under 470 MB, even with 24 megapixel photos.
- **Privacy:** photos and video frames are read, then discarded. Only a face that someone labels is stored, and they
  can delete it, or their whole account, at any time.
- **Security:** Argon2id passwords, JWT sign-in, rate limits per visitor and per account, upload size and pixel limits, a
  bounded photo queue, and a refusal to start with a missing or published secret. Row level security closes Supabase's public data API.

## Run it

Needs Python 3.11 and Node.js 20.19 or newer. PostgreSQL is needed for accounts, history and review; analyzing works without.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
```

Put the printed value in `JWT_SECRET_KEY` and your database address in `DATABASE_URL`, both in `.env`. Then:

```powershell
alembic upgrade head
uvicorn backend.app.main:app --reload
```

and in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The app opens at `http://localhost:5173` and the API documentation at `http://127.0.0.1:8000/docs`.

Without the web app:

```powershell
python ml/inference/predict.py --image "photo.jpg"
python ml/inference/webcam.py
```

These two use the PyTorch checkpoint, `ml/models/checkpoints/final/best_model.pt`, which is too large for the repository.

## Create the administrator

Do this before anyone registers: it works only while there are no accounts. Set `ADMIN_BOOTSTRAP_KEY`, restart the API,
open `/docs`, and send `POST /api/v1/auth/admin-bootstrap` with your email, a password and that key.

## Retrain

```powershell
python scripts/pull_feedback.py
python -m ml.training.retrain --feedback-dir outputs/feedback_hosted
```

The first command downloads approved faces from the hosted database. The second trains a candidate and replaces the model,
with a backup, only if the candidate scores better. It then writes the `emotion.onnx` file the server uses. The FER2013
images go in `Data(FER2013)/train` and `Data(FER2013)/test`.

## Deploy

1. **Supabase:** create a project and copy its **Session pooler** address (Connect, port 5432). Render cannot reach the direct
   address, which is IPv6 only on the free plan.
2. **Render:** New, Blueprint, this repository. It reads `render.yaml` and asks for one value: `DATABASE_URL`, the address
   above. Left empty, photos still work and accounts answer 503 until you add it. For your own copy, change the site address in `CORS_ALLOWED_ORIGINS` first. The tables are created on the first start.
3. **Vercel:** import this repository with `frontend` as the root directory. `frontend/vercel.json` passes `/api` on to Render,
   because some networks cannot reach `onrender.com` directly. If your Render address differs, change it there.
4. Create the administrator, as above. `ADMIN_BOOTSTRAP_KEY` is in the Render service's Environment page.

Render's free plan sleeps after 15 minutes without visitors. The app says so while the server wakes, which can take a minute.
After a push, `/health` shows the commit that is really running.

## Test

```powershell
python -m pytest backend/tests
python -m pytest tests
cd frontend; node --test tests/*.test.mjs
```

Most of the `tests` folder needs the FER2013 images and the PyTorch checkpoint, and is skipped without them.

`frontend/tests/browser.mjs` walks through the built site in a real browser. It needs the API running on an **empty**
database with `ADMIN_BOOTSTRAP_KEY` set, and the same key in its own terminal:

```powershell
cd frontend
npm install --no-save playwright-core
npm run build
npx vite preview
```

Leave that running, and in another terminal in the same folder:

```powershell
$env:CHROME = "C:\Program Files\Google\Chrome\Application\chrome.exe"; node tests/browser.mjs
```

GitHub runs all of this on every push, the browser test included, against a real PostgreSQL.

## Known limits

- FER2013 is small, grey and noisily labelled. Fear and sadness are often missed.
- Retraining compares candidates on the test set, so repeated retraining slowly makes that score optimistic. A separate
  validation split would fix this.
- Only one feedback photo was used in the current model, so the scores come from FER2013 alone.

## Credits

Built by Mohamed Alaa. The portrait of Grace Hopper is a US Navy photo in the public domain. The face detector weights are
OpenCV's `res10_300x300_ssd_iter_140000`.

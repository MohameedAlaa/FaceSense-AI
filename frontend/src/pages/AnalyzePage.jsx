import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CameraCapture from '../components/analyze/CameraCapture';
import Correction from '../components/analyze/Correction';
import LiveCamera from '../components/analyze/LiveCamera';
import Ring from '../components/analyze/Ring';
import Scores from '../components/analyze/Scores';
import UploadArea from '../components/analyze/UploadArea';
import Button, { chipClass } from '../components/common/Button';
import Waiting from '../components/common/Waiting';
import FaceMesh from '../components/face/FaceMesh';
import { feedbackApi } from '../lib/api/feedback';
import { predictApi } from '../lib/api/predict';
import { TONES, headline, percent, topEmotion } from '../lib/emotions';
import { preparePhoto } from '../lib/photo';
import { cropFaceAsBase64, normalizeBoundingBox } from '../utils/faceCrop';

export default function AnalyzePage() {
  const [mode, setMode] = useState('upload'); // 'upload' | 'camera' | 'live'
  const [feedbackSource, setFeedbackSource] = useState('upload'); // 'upload' | 'camera' | 'live_snapshot'
  const [photo, setPhoto] = useState(null);
  const [response, setResponse] = useState(null);
  const [selected, setSelected] = useState(0);
  const [saved, setSaved] = useState({});
  const [live, setLive] = useState(null); // the first face in the live camera
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const latest = useRef(0);

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo]);

  function clear() {
    latest.current += 1; // an answer still on its way belongs to the old photo
    setPhoto(null);
    setResponse(null);
    setSelected(0);
    setSaved({});
    setLive(null);
    setBusy(false);
    setError('');
  }

  function switchMode(next) {
    clear();
    setMode(next);
  }

  async function read(target, wholePhoto = false) {
    const run = ++latest.current;
    setBusy(true);
    setError('');
    setResponse(null);
    try {
      const result = await predictApi.predictImage(target.file, { allowFallback: wholePhoto });
      if (run === latest.current) setResponse(result);
    } catch (problem) {
      if (run === latest.current) setError(problem.message);
    } finally {
      if (run === latest.current) setBusy(false);
    }
  }

  async function open(file) {
    clear();
    const run = latest.current;
    try {
      const prepared = await preparePhoto(file);
      if (run !== latest.current) return;
      const next = { ...prepared, url: URL.createObjectURL(prepared.file) };
      setPhoto(next);
      await read(next);
    } catch (problem) {
      if (run === latest.current) setError(problem.message);
    }
  }

  function openUpload(file) {
    setFeedbackSource('upload');
    open(file);
  }

  function openCapture(file) {
    setFeedbackSource('camera');
    open(file);
  }

  function openSnapshot(file) {
    setFeedbackSource('live_snapshot');
    open(file);
  }

  async function openSample() {
    openUpload(await (await fetch('/demo/portrait.jpg')).blob());
  }

  useEffect(() => {
    if (params.has('live')) switchMode('live');
    if (params.has('sample')) openSample();
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveLabel(label, answer) {
    const face = response.predictions[selected];
    const box = normalizeBoundingBox(face.box);
    await feedbackApi.submitFeedback({
      ...answer,
      face_index: selected,
      bounding_box: box,
      image_base64: await cropFaceAsBase64(photo.url, box),
      source: feedbackSource,
    });
    setSaved((all) => ({ ...all, [selected]: label }));
  }

  const faces = response?.predictions;
  const face = faces?.[selected];
  const shown = face || (mode === 'live' && !photo ? live : null);
  // Squared, so the 3D face commits to what stands out instead of averaging everything
  const mood = shown
    ? Object.fromEntries(Object.entries(shown.all_probabilities).map(([name, score]) => [name, score ** 2]))
    : undefined;
  const tone = TONES[shown ? topEmotion(shown.all_probabilities) : 'neutral'];

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <h1>Analyze</h1>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Where the photo comes from">
          <button type="button" className={chipClass} aria-pressed={mode === 'upload'} onClick={() => switchMode('upload')}>Upload</button>
          <button type="button" className={chipClass} aria-pressed={mode === 'camera'} onClick={() => switchMode('camera')}>Take a photo</button>
          <button type="button" className={chipClass} aria-pressed={mode === 'live'} onClick={() => switchMode('live')}>Live camera</button>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <section className="stage grid min-h-[45dvh] place-items-center lg:min-h-[74dvh]" aria-label="Photo" aria-busy={busy}>
          {photo ? (
            <div className={`relative m-4 sm:m-6 ${busy ? 'reading' : ''}`}>
              <img src={photo.url} alt="The photo you chose" className="max-h-[70dvh] max-w-full" />
              {faces?.map((item, index) => (
                <Ring
                  key={index}
                  type="button"
                  box={item.box}
                  width={photo.width}
                  height={photo.height}
                  on={index === selected}
                  tone={TONES[topEmotion(item.all_probabilities)]}
                  aria-pressed={index === selected}
                  aria-label={`Face ${index + 1}: ${headline(item)}`}
                  onClick={() => setSelected(index)}
                />
              ))}
            </div>
          ) : mode === 'live' ? (
            <LiveCamera onSnapshot={openSnapshot} onFace={setLive} />
          ) : mode === 'camera' ? (
            <CameraCapture onCapture={openCapture} />
          ) : (
            <UploadArea
              onFile={openUpload}
              onSample={openSample}
              onStartCamera={() => switchMode('camera')}
              onStartLive={() => switchMode('live')}
            />
          )}
        </section>

        <aside className="panel grid gap-6 p-5 sm:p-6" style={{ '--tone': tone }}>
          <div className="relative -mx-5 -mt-5 h-56 overflow-hidden rounded-t-[13px] bg-film sm:-mx-6 sm:-mt-6 lg:h-64">
            <div className="halo absolute inset-0" />
            <FaceMesh weights={mood} className="size-full" label="A 3D face copying the expression that was read" />
          </div>
          <div aria-live="polite" className="empty:-mt-6">
            {busy && <p className="font-semibold"><Waiting>Reading faces…</Waiting></p>}
            {faces?.length === 0 && (
              <div className="grid justify-items-start gap-4">
                <p className="font-semibold">No face found. Try one that is larger, well lit and turned towards the camera.</p>
                <Button variant="quiet" onClick={() => read(photo, true)}>Read the whole picture as one face</Button>
              </div>
            )}
            {error && (
              <div className="grid justify-items-start gap-4">
                <p className="font-semibold text-alert">{error}</p>
                {photo && <Button variant="quiet" onClick={() => read(photo)}>Try again</Button>}
              </div>
            )}
          </div>

          {!photo && live && (
            <section className="grid gap-5" aria-label="Live scores">
              <h2 className="text-4xl first-letter:uppercase">{headline(live)}</h2>
              <Scores fixed scores={live.all_probabilities} />
            </section>
          )}
          {!photo && !error && !live && (
            <p className="max-w-[45ch] text-soft">
              This face copies whatever the model reads. It reads the expression a face is showing, which is not the same as what the person feels. It is
              often wrong, most of all with fear and sadness.
            </p>
          )}

          {faces?.length > 1 && (
            <div className="flex flex-wrap gap-1" role="group" aria-label="Faces found">
              {faces.map((item, index) => (
                <button key={index} type="button" className={chipClass} aria-pressed={index === selected} onClick={() => setSelected(index)}>
                  {index + 1} <span className="ml-1 inline-block font-normal first-letter:uppercase">{headline(item)}</span>
                </button>
              ))}
            </div>
          )}

          {face && (
            <section key={selected} className="enter grid gap-6" aria-label={`Face ${selected + 1} of ${faces.length}`}>
              <div>
                <h2 className="text-4xl first-letter:uppercase">{headline(face)}</h2>
                <p className="mt-1 text-soft">
                  {face.emotion === 'uncertain' ? 'A close call. No expression stands out.' : `${percent(face.confidence)} sure`}
                </p>
              </div>
              <Scores key={selected} scores={face.all_probabilities} />
              <Correction key={`${latest.current}-${selected}`} face={face} saved={saved[selected]} onSave={saveLabel} />
            </section>
          )}

          {photo && !busy && (
            <Button className="justify-self-start" onClick={clear}>
              {mode === 'live' ? 'Back to live camera' : mode === 'camera' ? 'Take another photo' : 'Choose another photo'}
            </Button>
          )}

          {face && (
            <details className="text-sm text-soft">
              <summary className="min-h-11 content-center">Server response, {Math.round(response.processing_time_ms)} ms</summary>
              <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-film p-4 text-white">{JSON.stringify(response, null, 2)}</pre>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}

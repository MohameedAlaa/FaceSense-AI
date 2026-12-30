import { useEffect, useRef, useState } from 'react';
import Advice from '../components/analyze/Advice';
import Ring from '../components/analyze/Ring';
import Scores from '../components/analyze/Scores';
import Button from '../components/common/Button';
import Waiting from '../components/common/Waiting';
import FaceMesh from '../components/face/FaceMesh';
import Timeline from '../components/video/Timeline';
import { predictApi } from '../lib/api/predict';
import { TONES, headline, moodOf, percent, topEmotion } from '../lib/emotions';
import { grabFrame } from '../lib/photo';
import { MAX_MINUTES, averageScores, clock, mainFace, openVideo, sampleTimes, saveFile, seekTo, toCsv, toRows } from '../lib/video';

const FRAME_SIDE = 640;
const PAUSES_S = [2, 4, 8, 16, 30]; // the server may be waking up, busy, or asking us to slow down
const TEMPORARY = [0, 429, 502, 503, 504];

export default function VideoPage() {
  const [video, setVideo] = useState(null); // { url, name, duration, times }
  const [moments, setMoments] = useState([]);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(null); // seconds
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(0);
  const [exact, setExact] = useState(false); // the player stands on the selected moment
  const [dragging, setDragging] = useState(false);
  const player = useRef(null);
  const picker = useRef(null);
  const source = useRef(null); // the hidden copy frames are taken from
  const run = useRef(0);

  useEffect(() => () => { run.current += 1; }, []);
  useEffect(() => () => video && URL.revokeObjectURL(video.url), [video]);

  function clear() {
    run.current += 1;
    source.current = null;
    setVideo(null);
    setMoments([]);
    setBusy(false);
    setError('');
    setSelected(0);
    setExact(false);
  }

  async function ask(file, current) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await predictApi.predictImage(file);
      } catch (problem) {
        if (!TEMPORARY.includes(problem.status) || attempt === PAUSES_S.length || current !== run.current) throw problem;
        await new Promise((resolve) => setTimeout(resolve, PAUSES_S[attempt] * 1000));
        if (current !== run.current) throw problem;
      }
    }
  }

  /** Reads every moment that is still missing, one at a time. */
  async function read(times, done) {
    const current = ++run.current;
    const found = [...done];
    const missing = times.map((_, index) => index).filter((index) => !found[index]?.predictions);
    setBusy(true);
    setError('');
    setLeft(null);
    const started = performance.now();
    for (const [step, index] of missing.entries()) {
      const time = times[index];
      try {
        await seekTo(source.current, time);
        const { file, width, height } = await grabFrame(source.current, 'video_frame.jpg', FRAME_SIDE);
        const { predictions } = await ask(file, current);
        if (current !== run.current) return;
        found[index] = { time, width, height, predictions };
      } catch (problem) {
        if (current !== run.current) return;
        if (TEMPORARY.includes(problem.status)) {
          setError(problem.message);
          break;
        }
        found[index] = { time, failed: true }; // a gap, not a guess
      }
      setMoments([...found]);
      setLeft(((performance.now() - started) / 1000 / (step + 1)) * (missing.length - step - 1));
    }
    setBusy(false);
  }

  async function open(file) {
    clear();
    const current = run.current;
    const url = URL.createObjectURL(file);
    try {
      const hidden = await openVideo(url);
      if (current !== run.current) {
        URL.revokeObjectURL(url);
        return;
      }
      source.current = hidden;
      const times = sampleTimes(hidden.duration);
      setVideo({ url, name: file.name.replace(/\.[^.]*$/, ''), duration: hidden.duration, times });
      await read(times, []);
    } catch (problem) {
      URL.revokeObjectURL(url);
      if (current === run.current) setError(problem.message);
    }
  }

  function stop() {
    run.current += 1;
    setBusy(false);
  }

  function follow() {
    const { currentTime, paused } = player.current;
    const { times, duration } = video;
    const index = Math.max(0, Math.min(times.length - 1, Math.floor((currentTime / duration) * times.length)));
    setSelected(index);
    setExact(paused && Math.abs(currentTime - times[index]) < 0.05);
  }

  function select(index) {
    player.current.pause();
    player.current.currentTime = video.times[index];
    setSelected(index);
  }

  const moment = moments[selected];
  const face = mainFace(moment);
  const done = moments.filter(Boolean).length;
  const average = averageScores(moments);
  const withFace = moments.filter(mainFace).length;
  const most = Math.max(0, ...moments.map((item) => item?.predictions?.length || 0));
  const tone = TONES[face ? topEmotion(face.all_probabilities) : 'neutral'];
  const rows = toRows(moments);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <h1>Video</h1>
        {video && <Button variant="quiet" onClick={clear}>Choose another video</Button>}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="grid min-w-0 gap-5">
          {video ? (
            <>
              <section className="stage grid place-items-center p-4" aria-label="Your video">
                <div className="relative">
                  <video
                    ref={player}
                    src={video.url}
                    controls
                    playsInline
                    aria-label={video.name}
                    className="max-h-[52dvh] max-w-full rounded-lg"
                    onTimeUpdate={follow}
                    onSeeked={follow}
                    onPlay={() => setExact(false)}
                  />
                  {exact && face && (
                    <div className="pointer-events-none absolute inset-0">
                      <Ring as="div" on tone={tone} box={face.box} width={moment.width} height={moment.height} />
                    </div>
                  )}
                </div>
              </section>
              <Timeline times={video.times} moments={moments} selected={selected} duration={video.duration} onSelect={select} />
            </>
          ) : (
            <section
              aria-label="Choose a video"
              className={`stage grid min-h-[45dvh] place-content-center justify-items-center gap-5 p-6 text-center lg:min-h-[74dvh] ${dragging ? 'border-accent' : ''}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                if (event.dataTransfer.files[0]) open(event.dataTransfer.files[0]);
              }}
            >
              <p className="font-display text-4xl leading-none font-semibold tracking-tight sm:text-6xl">Drop a video here</p>
              <Button onClick={() => picker.current.click()}>Choose a video</Button>
              <p className="max-w-[40ch]">
                MP4 or WebM, up to {MAX_MINUTES} minutes. The video stays on your device. Only the still pictures that are read leave it, and they are
                not kept.
              </p>
              <input
                ref={picker}
                type="file"
                aria-label="Video file"
                accept="video/*"
                hidden
                onChange={(event) => {
                  if (event.target.files[0]) open(event.target.files[0]);
                  event.target.value = '';
                }}
              />
            </section>
          )}
        </div>

        <aside className="panel grid gap-6 p-5 sm:p-6" style={{ '--tone': tone }}>
          <div className="relative -mx-5 -mt-5 h-56 overflow-hidden rounded-t-[13px] bg-film sm:-mx-6 sm:-mt-6 lg:h-64">
            <div className="halo absolute inset-0" />
            <FaceMesh weights={moodOf(face) || undefined} className="size-full" label="A 3D face copying the expression at this moment" />
          </div>

          {!video && !error && (
            <p className="max-w-[45ch] text-soft">
              FaceSense reads up to 30 moments spread evenly over the video and shows how the expression changes. What happens between two moments is
              not read.
            </p>
          )}

          {(busy || error || video) && (
            <div className="grid justify-items-start gap-3">
              {busy && (
                <>
                  <p role="status" className="font-semibold">
                    {done ? `${done} of ${video.times.length} moments read` : <Waiting>Reading the first moment…</Waiting>}
                  </p>
                  <progress className="progress" value={done} max={video.times.length} aria-label="Moments read" />
                  <p className="min-h-6 text-soft">{left > 0 && `About ${left < 90 ? `${Math.ceil(left / 5) * 5} seconds` : `${Math.ceil(left / 60)} minutes`} left`}</p>
                  <Button variant="quiet" onClick={stop}>Stop</Button>
                </>
              )}
              {error && <p role="alert" className="font-semibold text-alert">{error}</p>}
              {video && !busy && moments.filter((item) => item?.predictions).length < video.times.length && (
                <Button onClick={() => read(video.times, moments)}>Read the missing moments</Button>
              )}
            </div>
          )}

          {moment && (
            <section className="grid gap-5" aria-label="Selected moment">
              <div>
                <h2 className="text-4xl first-letter:uppercase">{face ? headline(face) : moment.failed ? 'Not read' : 'No face'}</h2>
                <p className="mt-1 text-soft tabular-nums">
                  At {clock(moment.time, video.duration)}
                  {face && face.emotion !== 'uncertain' && `, ${percent(face.confidence)} sure`}
                  {moment.predictions?.length > 1 && `. Largest of ${moment.predictions.length} faces`}
                </p>
              </div>
              {face && <Scores fixed scores={face.all_probabilities} />}
              <Advice problems={face?.problems} />
            </section>
          )}
        </aside>
      </div>

      {!busy && average && (
        <section className="panel grid gap-6 p-5 sm:p-6 lg:grid-cols-2 lg:gap-12" aria-label="Whole video">
          <div className="grid content-start gap-4">
            <h2>Over the whole video</h2>
            <p className="max-w-[50ch]">
              A face was found in {withFace} of the {done} moments read{most > 1 && `, with up to ${most} faces at once`}. These are the average scores of
              the largest face in each.
              {most > 1 && ' It may not be the same person every time.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="quiet" onClick={() => saveFile(`${video.name}-expressions.csv`, toCsv(rows), 'text/csv')}>Save as CSV</Button>
              <Button
                variant="quiet"
                onClick={() => saveFile(`${video.name}-expressions.json`, JSON.stringify({ duration: video.duration, moments: rows }, null, 2), 'application/json')}
              >
                Save as JSON
              </Button>
            </div>
          </div>
          <Scores scores={average} />
          <details className="lg:col-span-2">
            <summary className="min-h-11 content-center">Every moment as a table</summary>
            <div className="mt-2 max-h-96 overflow-auto">
              <table className="w-full text-left tabular-nums">
                <thead>
                  <tr>{['Time', 'Expression', 'Score', 'Faces'].map((title) => <th key={title} scope="col" className="py-2 pr-4">{title}</th>)}</tr>
                </thead>
                <tbody>
                  {moments.map((item, index) => item && (
                    <tr key={index} className="border-t border-edge">
                      <td className="py-2 pr-4">{clock(item.time, video.duration)}</td>
                      <td className="py-2 pr-4 first-letter:uppercase">{mainFace(item) ? headline(mainFace(item)) : item.failed ? 'Not read' : 'No face'}</td>
                      <td className="py-2 pr-4">{mainFace(item) ? percent(mainFace(item).confidence) : ''}</td>
                      <td className="py-2 pr-4">{item.predictions?.length ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}
    </div>
  );
}

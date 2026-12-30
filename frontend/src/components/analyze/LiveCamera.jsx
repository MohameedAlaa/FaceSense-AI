import { useEffect, useState } from 'react';
import Button from '../common/Button';
import Waiting from '../common/Waiting';
import Ring from './Ring';
import useCamera from '../../hooks/useCamera';
import { TONES, headline, percent, topEmotion } from '../../lib/emotions';
import { grabFrame } from '../../lib/photo';
import { predictApi } from '../../lib/api/predict';

const INTERVAL_MS = 250;
const RETRY_MS = 3000;
const FRAME_SIDE = 640;

/** Reads one frame at a time and never saves anything. Only a snapshot can be corrected and stored. */
export default function LiveCamera({ onSnapshot, onFace }) {
  const { videoRef, ready, problem, retry, onLoadedData } = useCamera();
  const [reading, setReading] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready || problem) return;
    let live = true;
    let timer;
    async function readFrame() {
      let wait = INTERVAL_MS;
      if (videoRef.current?.videoWidth && !document.hidden) {
        try {
          const { file, width, height } = await grabFrame(videoRef.current, 'live_frame.jpg', FRAME_SIDE);
          const { predictions } = await predictApi.predictImage(file);
          if (!live) return;
          setReading({ predictions, width, height });
          onFace(predictions[0] || null);
          setError('');
        } catch (failure) {
          if (!live) return;
          setReading(null);
          onFace(null);
          setError(failure.message);
          wait = RETRY_MS;
        }
      }
      if (live) timer = setTimeout(readFrame, wait);
    }
    readFrame();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [ready, problem, videoRef, onFace]);

  if (problem) {
    return (
      <div className="grid min-h-72 place-content-center justify-items-center gap-4 p-6 text-center" role="alert">
        <p className="max-w-sm">{problem}</p>
        <Button onClick={retry}>Try again</Button>
      </div>
    );
  }

  const count = reading?.predictions.length;
  return (
    <div className="grid w-full justify-items-center gap-4 p-4">
      <div className="relative">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedData={onLoadedData}
          className="max-h-[65dvh] min-h-56 max-w-full -scale-x-100 rounded-lg"
        />
        {reading?.predictions.map((face, index) => (
          <Ring key={index} as="div" mirror on tone={TONES[topEmotion(face.all_probabilities)]} box={face.box} width={reading.width} height={reading.height}>
            <span className="absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded-md bg-(--tone) px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap text-film first-letter:uppercase">
              {headline(face)} {percent(face.confidence)}
            </span>
          </Ring>
        ))}
      </div>
      <p className="min-h-6 text-center">
        {error ||
          (!ready ? 'Opening the camera…' : !reading ? <Waiting>Looking for faces…</Waiting> : count ? '' : 'No face in view.')}
      </p>
      <Button
        disabled={!ready}
        onClick={async () => onSnapshot((await grabFrame(videoRef.current, 'live_snapshot.jpg')).file)}
      >
        Take Snapshot
      </Button>
    </div>
  );
}

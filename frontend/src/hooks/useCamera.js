import { useCallback, useEffect, useRef, useState } from 'react';

const PROBLEMS = {
  NotAllowedError: 'Camera access is blocked. Allow it in your browser, then try again.',
  NotFoundError: 'No camera was found on this device.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
};

export default function useCamera() {
  const videoRef = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let stream;
    let closed = false;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error('This browser cannot use the camera here.');
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (closed) return stop();
        videoRef.current.srcObject = stream;
      } catch (error) {
        if (!closed) setProblem(PROBLEMS[error.name] || error.message);
      }
    })();
    return () => {
      closed = true;
      stop();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setProblem('');
    setReady(false);
    setAttempt((n) => n + 1);
  }, []);

  return { videoRef, ready, problem, retry, onLoadedData: () => setReady(true) };
}

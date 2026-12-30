import { useEffect, useRef, useState } from 'react';
import { createFace, poseFor } from './scene';

const NEUTRAL = { neutral: 1 };

/** The 3D face. `weights` says how much of each expression it wears, for example the model's own scores. */
export default function FaceMesh({ weights = NEUTRAL, className = '', label }) {
  const holder = useRef(null);
  const goal = useRef(poseFor(weights));
  const redraw = useRef(null);
  const [missing, setMissing] = useState(false);
  const key = JSON.stringify(weights);

  useEffect(() => {
    goal.current = poseFor(JSON.parse(key));
    redraw.current?.();
  }, [key]);

  useEffect(() => {
    const box = holder.current;
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 size-full';
    let face = null;
    try {
      face = createFace(canvas);
    } catch (problem) {
      console.error('The 3D face could not start:', problem);
    }
    if (!face) {
      setMissing(true);
      return undefined;
    }
    box.append(canvas);

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = { shape: [...goal.current.shape], tint: [...goal.current.tint], turn: [-0.2, 0.05], gaze: [0, 0] };
    const pointer = [0, 0];
    let time = 0;
    let last = 0;
    let frame = 0;
    let seen = true;

    function settle(rate) {
      const move = (from, to) => from.forEach((value, i) => { from[i] = value + (to[i] - value) * rate; });
      move(now.shape, goal.current.shape);
      move(now.tint, goal.current.tint);
    }
    function paintStill() {
      settle(1);
      face.draw({ ...now, time: 1, scan: 2, reveal: 3, blink: 1 });
    }
    function paint(stamp) {
      frame = requestAnimationFrame(paint);
      const step = Math.min((stamp - (last || stamp)) / 1000, 0.1);
      last = stamp;
      time += step;
      settle(1 - Math.exp(-step * 6));
      const slow = 1 - Math.exp(-step * 3.5);
      now.turn[0] += (Math.sin(time * 0.5) * 0.26 + pointer[0] * 0.42 - now.turn[0]) * slow;
      now.turn[1] += (0.05 + Math.sin(time * 0.37) * 0.04 + pointer[1] * 0.2 - now.turn[1]) * slow;
      now.gaze[0] += (pointer[0] - now.gaze[0]) * slow * 1.6;
      now.gaze[1] += (-pointer[1] - now.gaze[1]) * slow * 1.6;
      const sweep = (time + 2.4) % 5; // the scan line goes down for three seconds, then rests for two
      face.draw({
        ...now,
        time,
        scan: 1.35 - sweep * 0.86,
        reveal: time * 0.85,
        blink: time % 4.3 > 4.14 ? 0.08 : 1,
      });
    }
    function run() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!still && seen && !document.hidden) frame = requestAnimationFrame(paint);
    }

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, box.clientWidth * ratio);
      canvas.height = Math.max(1, box.clientHeight * ratio);
      if (still) paintStill();
    });
    resize.observe(box);
    const sight = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      run();
    });
    sight.observe(box);
    function follow(event) {
      const { left, top, width, height } = box.getBoundingClientRect();
      const limit = (value) => Math.max(-1, Math.min(1, value));
      pointer[0] = limit((event.clientX - left - width / 2) / (innerWidth / 2));
      pointer[1] = limit((event.clientY - top - height / 2) / (innerHeight / 2));
    }
    addEventListener('pointermove', follow, { passive: true });
    document.addEventListener('visibilitychange', run);
    if (still) redraw.current = paintStill;

    return () => {
      cancelAnimationFrame(frame);
      redraw.current = null;
      resize.disconnect();
      sight.disconnect();
      removeEventListener('pointermove', follow);
      document.removeEventListener('visibilitychange', run);
      face.destroy();
      canvas.remove();
    };
  }, []);

  return (
    <div ref={holder} className={`relative ${className}`} role="img" aria-label={label || 'A 3D face showing an expression'}>
      {missing && <img src="/demo/face-mesh.webp" alt="" className="absolute inset-0 size-full object-contain" />}
    </div>
  );
}

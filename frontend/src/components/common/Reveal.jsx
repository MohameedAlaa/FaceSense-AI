import { useEffect, useRef, useState } from 'react';

export function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        watcher.disconnect();
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, []);
  return [ref, seen];
}

/** Rises into place the first time it scrolls into view. */
export default function Reveal({ as: Tag = 'div', delay = 0, className = '', ...props }) {
  const [ref, seen] = useSeen();
  return <Tag ref={ref} data-seen={seen} style={{ '--delay': `${delay}ms` }} className={`reveal ${className}`} {...props} />;
}

/** Counts up to a number once it is visible. */
export function CountUp({ to, format = (value) => Math.round(value).toLocaleString('en') }) {
  const [ref, seen] = useSeen();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!seen) return undefined;
    const length = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1400;
    let frame;
    let start;
    const tick = (now) => {
      start ??= now;
      const part = Math.min(1, (now - start) / length);
      setValue(to * (1 - (1 - part) ** 4));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, to]);
  return (
    <span ref={ref} className="tabular-nums">
      <span aria-hidden="true">{format(value)}</span>
      <span className="sr-only">{format(to)}</span>
    </span>
  );
}

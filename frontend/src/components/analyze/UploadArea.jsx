import { useRef, useState } from 'react';
import Button from '../common/Button';

export default function UploadArea({ onFile, onSample, onStartCamera, onStartLive }) {
  const [dragging, setDragging] = useState(false);
  const picker = useRef(null);

  return (
    <div
      className={`dark relative grid size-full place-content-center justify-items-center gap-5 p-6 text-center text-ink transition-colors ${dragging ? 'bg-accent/15' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (event.dataTransfer.files[0]) onFile(event.dataTransfer.files[0]);
      }}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className={`pointer-events-none absolute inset-6 h-[calc(100%-3rem)] w-[calc(100%-3rem)] overflow-visible transition duration-300 ${dragging ? 'scale-[0.97] text-accent' : 'text-edge'}`} preserveAspectRatio="none">
        <path d="M0 12V0H8M92 0H100V12M100 88V100H92M8 100H0V88" fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="font-display text-4xl leading-none font-semibold tracking-tight sm:text-6xl">Drop a photo here</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => picker.current.click()}>
          Choose a photo
        </Button>
        <Button variant="quiet" onClick={onStartCamera}>Take a photo</Button>
        <Button variant="quiet" onClick={onStartLive}>Live Camera</Button>
      </div>
      <button type="button" className="min-h-11 underline underline-offset-4" onClick={onSample}>
        or try a sample portrait
      </button>
      <input
        ref={picker}
        type="file"
        aria-label="Photo file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          if (event.target.files[0]) onFile(event.target.files[0]);
          event.target.value = '';
        }}
      />
    </div>
  );
}

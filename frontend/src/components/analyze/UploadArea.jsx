import { useRef, useState } from 'react';
import Button from '../common/Button';

export default function UploadArea({ onFile, onSample, onStartCamera, onStartLive }) {
  const [dragging, setDragging] = useState(false);
  const picker = useRef(null);

  return (
    <div
      className={`grid w-full place-content-center justify-items-center gap-5 p-6 text-center ${dragging ? 'bg-white/15' : ''}`}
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
      <p className="text-4xl leading-none font-extrabold [font-stretch:75%] sm:text-5xl">Drop a photo here</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button className="bg-white! text-film! hover:bg-[#ff5a3c]!" onClick={() => picker.current.click()}>
          Choose a photo
        </Button>
        <Button className="bg-white/15! text-white!" onClick={onStartCamera}>Take a photo</Button>
        <Button className="bg-white/15! text-white!" onClick={onStartLive}>Live Camera</Button>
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

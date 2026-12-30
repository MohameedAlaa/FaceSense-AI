import Button from '../common/Button';
import useCamera from '../../hooks/useCamera';
import { grabFrame } from '../../lib/photo';

export default function CameraCapture({ onCapture }) {
  const { videoRef, ready, problem, retry, onLoadedData } = useCamera();

  return (
    <div className="grid w-full justify-items-center gap-4 p-4">
      {problem ? (
        <div className="grid min-h-72 place-content-center justify-items-center gap-4 text-center" role="alert">
          <p className="max-w-sm">{problem}</p>
          <Button className="bg-white! text-film!" onClick={retry}>Try again</Button>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedData={onLoadedData}
            className="max-h-[65dvh] min-h-56 max-w-full -scale-x-100"
          />
          <Button
            className="bg-white! text-film! hover:bg-[#ff5a3c]!"
            disabled={!ready}
            onClick={async () => onCapture((await grabFrame(videoRef.current, 'camera.jpg')).file)}
          >
            {ready ? 'Take photo' : 'Opening the camera…'}
          </Button>
        </>
      )}
    </div>
  );
}

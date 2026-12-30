import { useEffect, useState } from 'react';
import { feedbackApi } from '../../lib/api/feedback';

/** Stored face crops need the sign-in token, so they are fetched rather than linked. */
export default function FeedbackImage({ url, alt }) {
  const [src, setSrc] = useState(null);
  const [missing, setMissing] = useState(!url);

  useEffect(() => {
    if (!url) return;
    let objectUrl;
    let gone = false;
    feedbackApi.getFeedbackImageBlob(url).then(
      (blob) => {
        if (gone) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      },
      () => !gone && setMissing(true),
    );
    return () => {
      gone = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return (
    <div className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-film text-sm text-white">
      {src ? <img src={src} alt={alt} className="size-full object-cover" /> : missing ? 'No picture' : '…'}
    </div>
  );
}

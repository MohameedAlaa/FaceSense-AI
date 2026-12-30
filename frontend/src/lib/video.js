import { EMOTIONS, topEmotion } from './emotions.js';

export const MAX_MOMENTS = 30;
export const MAX_MINUTES = 10;
const MIN_GAP_S = 0.5;

/** Evenly spaced times, each in the middle of its own stretch of the video. */
export function sampleTimes(duration) {
  const count = Math.max(1, Math.min(MAX_MOMENTS, Math.floor(duration / MIN_GAP_S)));
  return Array.from({ length: count }, (_, i) => ((i + 0.5) * duration) / count);
}

/** As a player shows it, with tenths when the whole video is so short that two moments share a second. */
export function clock(seconds, duration = Infinity) {
  if (duration < MAX_MOMENTS) return `${seconds.toFixed(1)} s`;
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

/** The largest face of a moment. Null for a moment without a face, not read yet, or lost to an error. */
export const mainFace = (moment) => moment?.predictions?.[0] || null;

/** Average score of each expression over the moments with a face, or null when there are none. */
export function averageScores(moments) {
  const faces = moments.map(mainFace).filter(Boolean);
  if (!faces.length) return null;
  return Object.fromEntries(
    EMOTIONS.map((name) => [name, faces.reduce((sum, face) => sum + face.all_probabilities[name], 0) / faces.length]),
  );
}

/** One row per moment. `faces` is empty for a moment that could not be read, and 0 for one without a face. */
export function toRows(moments) {
  return moments.filter(Boolean).map((moment) => {
    const face = mainFace(moment);
    return {
      seconds: Number(moment.time.toFixed(2)),
      faces: moment.predictions ? moment.predictions.length : '',
      expression: face ? topEmotion(face.all_probabilities) : '',
      ...Object.fromEntries(EMOTIONS.map((name) => [name, face ? Number(face.all_probabilities[name].toFixed(4)) : ''])),
      problems: face?.problems?.join(' ') || '',
    };
  });
}

export function toCsv(rows) {
  if (!rows.length) return '';
  return [Object.keys(rows[0]), ...rows.map(Object.values)].map((row) => row.join(',')).join('\r\n');
}

/** Resolves when the video fires `event`. */
function once(video, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(reject, new Error('The video stopped responding.')), 20000);
    const done = () => finish(resolve);
    const failed = () => finish(reject, new Error('This browser cannot play that video. Try an MP4 (H.264) or WebM file.'));
    function finish(settle, value) {
      clearTimeout(timer);
      video.removeEventListener(event, done);
      video.removeEventListener('error', failed);
      settle(value);
    }
    video.addEventListener(event, done);
    video.addEventListener('error', failed);
  });
}

export async function seekTo(video, time) {
  const arrived = once(video, 'seeked');
  video.currentTime = time;
  await arrived;
  while (video.seeking) await once(video, 'seeked'); // that was an earlier, abandoned move
}

/** A hidden copy of the video to take frames from, so the visible one can be played meanwhile. */
export async function openVideo(url) {
  const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' });
  const known = once(video, 'loadedmetadata');
  video.src = url;
  await known;
  // Recordings made in a browser do not say how long they are until their end is visited
  if (!Number.isFinite(video.duration)) await seekTo(video, 1e9);
  if (!video.videoWidth) throw new Error('That file has no picture in it.');
  if (!(video.duration > 0) || !Number.isFinite(video.duration)) throw new Error('The length of that video could not be read.');
  if (video.duration > MAX_MINUTES * 60 + 1) throw new Error(`That video is too long. The limit is ${MAX_MINUTES} minutes.`);
  return video;
}

export function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

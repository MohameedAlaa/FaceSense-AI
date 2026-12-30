export const EMOTIONS = ['angry', 'disgust', 'fear', 'happy', 'neutral', 'sad', 'surprise'];

export const ranked = (scores) => Object.entries(scores).sort((a, b) => b[1] - a[1]);

export const percent = (value) => `${Math.round(value * 100)}%`;

/** The server answers "uncertain" when no expression reaches half; name the two closest instead. */
export function headline({ emotion, all_probabilities }) {
  if (emotion !== 'uncertain') return emotion;
  const [[first], [second]] = ranked(all_probabilities);
  return `${first} or ${second}`;
}

export const EMOTIONS = ['angry', 'disgust', 'fear', 'happy', 'neutral', 'sad', 'surprise'];

export const TONES = {
  angry: '#ff6b66', disgust: '#5fe08f', fear: '#dc84f5', happy: '#ffbb38', neutral: '#38bdf8', sad: '#6ea3ff', surprise: '#ab90ff',
};

export const ranked = (scores) => Object.entries(scores).sort((a, b) => b[1] - a[1]);

export const percent = (value) => `${Math.round(value * 100)}%`;

export const topEmotion = (scores) => ranked(scores)[0][0];

/** What the 3D face should wear. Squared, so it commits to what stands out instead of averaging everything. */
export const moodOf = (face) => face && Object.fromEntries(Object.entries(face.all_probabilities).map(([name, score]) => [name, score ** 2]));

/** The server answers "uncertain" when no expression reaches half; name the two closest instead. */
export function headline({ emotion, all_probabilities }) {
  if (emotion !== 'uncertain') return emotion;
  const [[first], [second]] = ranked(all_probabilities);
  return `${first} or ${second}`;
}

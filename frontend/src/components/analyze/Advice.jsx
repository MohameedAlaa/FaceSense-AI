const ADVICE = {
  small: 'The face is very small. Move closer.',
  cut_off: 'Part of the face is outside the picture.',
  dark: 'The face is too dark. Turn it towards the light.',
  bright: 'The face is too bright. Move out of the direct light.',
  flat: 'The face has little contrast. Try clearer light.',
  blurry: 'The face is blurry. Hold still, or use a sharper photo.',
};

/** What makes this reading less reliable. It advises and never hides the reading. */
export default function Advice({ problems = [] }) {
  const known = problems.filter((name) => ADVICE[name]);
  if (!known.length) return null;
  return (
    <div role="note" className="rounded-lg bg-well p-4">
      <p className="font-semibold">Trust this reading less</p>
      <ul className="mt-1">
        {known.map((name) => <li key={name}>{ADVICE[name]}</li>)}
      </ul>
    </div>
  );
}

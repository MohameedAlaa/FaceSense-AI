import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../common/Button';
import { useAuth } from '../../hooks/useAuth';
import { EMOTIONS, ranked } from '../../lib/emotions';

const UNSURE = "can't tell";

/** Asks for the right label. The answer becomes "correct", "incorrect" or "uncertain" feedback. */
export default function Correction({ face, saved, onSave }) {
  const { isAuthenticated } = useAuth();
  const [guess, confidence] = ranked(face.all_probabilities)[0];
  const [label, setLabel] = useState(null);
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  if (saved) {
    return (
      <p role="status" className="font-semibold">
        Saved as {saved}. An administrator checks it before it trains the model.
      </p>
    );
  }
  if (!isAuthenticated) {
    return (
      <p>
        Is that wrong? <Link className="link" to="/login" state={{ from: { pathname: '/analyze' } }}>Sign in</Link> to
        correct it and help train the model.
      </p>
    );
  }

  async function save() {
    setState('saving');
    setError('');
    try {
      await onSave(label, {
        feedback_type: label === UNSURE ? 'uncertain' : label === guess ? 'correct' : 'incorrect',
        corrected_emotion: label === UNSURE || label === guess ? undefined : label,
        predicted_emotion: guess,
        confidence,
      });
    } catch (problem) {
      setError(problem.message);
      setState('idle');
    }
  }

  return (
    <fieldset className="grid gap-3" disabled={state === 'saving'}>
      <legend className="mb-3 font-semibold">What would you call it?</legend>
      <div className="flex flex-wrap gap-2">
        {[...EMOTIONS, UNSURE].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={label === name}
            onClick={() => setLabel(name)}
            className="button min-h-11 rounded bg-well px-3.5 capitalize hover:bg-ink hover:text-ground aria-pressed:bg-ink aria-pressed:font-semibold aria-pressed:text-ground"
          >
            {name}
          </button>
        ))}
      </div>
      <Button className="justify-self-start" disabled={!label || state === 'saving'} onClick={save}>
        {state === 'saving' ? 'Saving…' : 'Save label'}
      </Button>
      <p className="text-sm text-soft">This stores the cut-out face with your label. The full photo is never stored.</p>
      {error && <p role="alert" className="font-semibold text-wax">{error}</p>}
    </fieldset>
  );
}

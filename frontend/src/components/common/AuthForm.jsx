import { useState } from 'react';
import FaceMesh from '../face/FaceMesh';
import { TONES } from '../../lib/emotions';
import Button from './Button';
import Input from './Input';
import Waiting from './Waiting';

export default function AuthForm({ title, action, busyText, passwordProps, onSubmit, children }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(event.target));
    setBusy(true);
    setError('');
    try {
      await onSubmit(email, password);
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  // The face reacts to how signing in is going
  const mood = error ? 'sad' : busy ? 'surprise' : 'happy';
  return (
    <div className="panel mx-auto grid max-w-5xl overflow-hidden sm:mt-6 lg:grid-cols-2">
      <div className="relative h-56 bg-film sm:h-72 lg:h-auto lg:min-h-[34rem]" style={{ '--tone': TONES[mood] }}>
        <div className="halo absolute inset-0" />
        <FaceMesh weights={{ [mood]: 1 }} className="size-full" />
      </div>
      <form onSubmit={submit} className="grid content-center gap-5 p-6 sm:p-10">
        <h1>{title}</h1>
        <Input label="Email" name="email" type="email" autoComplete="email" required />
        <Input label="Password" name="password" type="password" required {...passwordProps} />
        {error && <p role="alert" className="font-semibold text-alert">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? <Waiting>{busyText}</Waiting> : action}</Button>
        <p className="text-soft">{children}</p>
      </form>
    </div>
  );
}

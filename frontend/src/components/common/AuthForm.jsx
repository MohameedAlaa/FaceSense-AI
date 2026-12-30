import { useState } from 'react';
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

  return (
    <form onSubmit={submit} className="mx-auto grid w-full max-w-md gap-5 rounded-md bg-sheet p-6 sm:mt-10 sm:p-8">
      <h1>{title}</h1>
      <Input label="Email" name="email" type="email" autoComplete="email" required />
      <Input label="Password" name="password" type="password" required {...passwordProps} />
      {error && <p role="alert" className="font-semibold text-wax">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? <Waiting>{busyText}</Waiting> : action}</Button>
      <p className="text-soft">{children}</p>
    </form>
  );
}

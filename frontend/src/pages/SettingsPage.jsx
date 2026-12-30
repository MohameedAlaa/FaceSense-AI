import { useState } from 'react';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import ThemeSwitcher from '../components/layout/ThemeSwitcher';
import { useAuth } from '../hooks/useAuth';
import { authApi } from '../lib/api/auth';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function deleteAccount(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authApi.deleteMe(new FormData(event.target).get('password'));
      logout();
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  return (
    <div className="grid max-w-2xl gap-5">
      <h1>Account</h1>
      <section className="panel grid p-5 sm:p-6 justify-items-start gap-4">
        <p>
          Signed in as <b className="break-all">{user.email}</b>
          {user.role === 'admin' && ', an administrator'}.
        </p>
        <Button variant="quiet" onClick={logout}>Sign out</Button>
      </section>
      <section className="panel grid p-5 sm:p-6 gap-4">
        <h2>Theme</h2>
        <ThemeSwitcher />
      </section>
      <section className="panel grid p-5 sm:p-6 gap-3">
        <h2>What is stored</h2>
        <p>
          Photos and video frames are read, then discarded. When you save a label, the cut-out face, its label and your
          account are stored so that an administrator can check it and use it to train the model. You can delete any label
          from History.
        </p>
      </section>
      <section className="panel p-5 sm:p-6">
        <form onSubmit={deleteAccount} className="grid justify-items-start gap-4">
          <h2>Delete account</h2>
          <p>
            Removes your account, your labels and their face pictures at once. This cannot be undone. A model already
            trained with an approved label keeps what it learned.
          </p>
          <Input label="Your password" name="password" type="password" autoComplete="current-password" required />
          {error && <p role="alert" className="font-semibold text-alert">{error}</p>}
          <Button type="submit" variant="quiet" disabled={busy}>{busy ? 'Deleting…' : 'Delete my account'}</Button>
        </form>
      </section>
    </div>
  );
}

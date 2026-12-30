import Button from '../components/common/Button';
import ThemeSwitcher from '../components/layout/ThemeSwitcher';
import { useAuth } from '../hooks/useAuth';

export default function SettingsPage() {
  const { user, logout } = useAuth();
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
          account are stored so that an administrator can check it and use it to train the model.
        </p>
      </section>
    </div>
  );
}

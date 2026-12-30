import { Link, useLocation } from 'react-router-dom';
import AuthForm from '../components/common/AuthForm';
import { useAuth } from '../hooks/useAuth';

export default function LoginPage() {
  const { login } = useAuth();
  const { state } = useLocation();
  return (
    <AuthForm
      title="Sign in"
      action="Sign in"
      busyText="Signing in…"
      passwordProps={{ autoComplete: 'current-password' }}
      onSubmit={login}
    >
      No account yet? <Link className="link" to="/register" state={state}>Create one</Link>
    </AuthForm>
  );
}

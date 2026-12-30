import { Link, useLocation } from 'react-router-dom';
import AuthForm from '../components/common/AuthForm';
import { useAuth } from '../hooks/useAuth';

export default function RegisterPage() {
  const { register, login } = useAuth();
  const { state } = useLocation();
  return (
    <AuthForm
      title="Create an account"
      action="Create account"
      busyText="Creating your account…"
      passwordProps={{ autoComplete: 'new-password', minLength: 8, hint: 'At least 8 characters' }}
      onSubmit={async (email, password) => {
        await register(email, password);
        await login(email, password);
      }}
    >
      Already have one? <Link className="link" to="/login" state={state}>Sign in</Link>
    </AuthForm>
  );
}

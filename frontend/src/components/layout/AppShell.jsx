import { Link, NavLink } from 'react-router-dom';
import Logo from '../brand/Logo';
import { useAuth } from '../../hooks/useAuth';

export default function AppShell({ children }) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const links = [
    ['/analyze', 'Analyze'],
    isAuthenticated && ['/history', 'History'],
    ['/insights', 'Model'],
    isAdmin && ['/admin', 'Review'],
    isAuthenticated ? ['/settings', 'Account'] : !isLoading && ['/login', 'Sign in'],
  ].filter(Boolean);

  return (
    <div className="mx-auto grid min-h-dvh max-w-[90rem] grid-rows-[auto_1fr] gap-6 px-4 pt-3 pb-24 sm:px-8 md:pb-10">
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <header className="flex items-center justify-between gap-6">
        <Link to="/" aria-label="FaceSense home" className="flex min-h-11 items-center"><Logo /></Link>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 flex justify-around bg-sheet px-1 pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:bg-transparent md:p-0"
        >
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              className="grid min-h-14 content-center rounded px-2 font-semibold text-soft hover:text-ink aria-[current=page]:text-wax md:min-h-11 md:px-4"
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main" className="min-w-0">{children}</main>
    </div>
  );
}

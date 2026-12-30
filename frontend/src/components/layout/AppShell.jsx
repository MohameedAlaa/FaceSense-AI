import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from '../brand/Logo';
import { useAuth } from '../../hooks/useAuth';

export default function AppShell({ children }) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const { pathname } = useLocation();
  const links = [
    ['/analyze', 'Analyze'],
    ['/video', 'Video'],
    isAuthenticated && ['/history', 'History'],
    ['/insights', 'Model'],
    isAdmin && ['/admin', 'Review'],
    isAuthenticated ? ['/settings', 'Account'] : !isLoading && ['/login', 'Sign in'],
  ].filter(Boolean);

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <header className="border-b border-edge bg-sheet md:sticky md:top-0 md:z-20">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-6 px-4 py-2 sm:px-8">
          <Link to="/" aria-label="FaceSense home" className="flex min-h-11 items-center"><Logo /></Link>
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-edge bg-sheet px-1 pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:border-0 md:p-0"
          >
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className="button grid min-h-14 content-center rounded-lg px-2 font-medium text-soft hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-accent md:min-h-11 md:px-4 md:aria-[current=page]:bg-well"
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" key={pathname} className="enter mx-auto w-full max-w-[90rem] min-w-0 px-4 pt-6 pb-24 sm:px-8 md:pb-12">{children}</main>
    </div>
  );
}

import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getButtonClass } from '../constants/releaseStatus.js';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-base font-bold text-slate-900 no-underline hover:opacity-90"
          >
            <span
              className="h-3 w-3 rounded-[4px] bg-gradient-to-br from-indigo-600 to-cyan-500"
              aria-hidden="true"
            />
            <span>ReleaseDesk</span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500 sm:inline-flex">
              Records deployments only
            </span>
            {user && (
              <>
                <span className="text-sm font-medium text-slate-700">{user.name}</span>
                <button
                  type="button"
                  className={getButtonClass('secondary', 'sm')}
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-7 pb-16">
        <Outlet />
      </main>
    </div>
  );
}

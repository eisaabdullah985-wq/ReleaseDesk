import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ConfirmModal } from './ConfirmModal.jsx';
import { LogoutIcon } from './Icons.jsx';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [logoutOpen, setLogoutOpen] = useState(false);

  function handleConfirmLogout() {
    setLogoutOpen(false);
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

          {user && (
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-xs font-bold tracking-wide text-indigo-700 select-none"
                title={`${user.name} (${user.email})`}
                aria-label={`Signed in as ${user.name}`}
              >
                {getInitials(user.name)}
              </div>
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                aria-label="Log out"
                title="Log out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 transition-colors hover:bg-red-50"
              >
                <LogoutIcon className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-7 pb-16">
        <Outlet />
      </main>

      <ConfirmModal
        isOpen={logoutOpen}
        title="Log out of ReleaseDesk?"
        description="You will need to sign back in to view or update your services and releases."
        confirmLabel="Log out"
        confirmVariant="danger"
        onConfirm={handleConfirmLogout}
        onClose={() => setLogoutOpen(false)}
      />
    </div>
  );
}

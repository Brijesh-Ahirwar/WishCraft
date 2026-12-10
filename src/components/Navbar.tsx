import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';

  const navHref = (hash: string) => (isHome ? hash : `/${hash}`);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080711]/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          WishCraft
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          <Link
            to="/"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Home
          </Link>
          <a
            href={navHref('#templates')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Templates
          </a>
          <a
            href={navHref('#features')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href={navHref('#how-it-works')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          {user ? (
            <Link
              to="/dashboard"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              to="/auth"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              className="text-violet-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Admin
            </Link>
          )}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {user && (
            <button
              type="button"
              onClick={() => void logout()}
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          )}
          <Link
            to={user ? '/create' : '/auth?redirect=/create'}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white shadow-lg shadow-purple-500/20 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
          >
            Create Surprise
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/10 text-slate-200 hover:bg-white/5"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#080711] px-6 py-5 space-y-4">
          <nav className="flex flex-col gap-3 text-sm font-medium text-slate-200">
            <Link to="/" onClick={() => setMobileOpen(false)} className="py-1.5">
              Home
            </Link>
            <a href={navHref('#templates')} onClick={() => setMobileOpen(false)} className="py-1.5">
              Templates
            </a>
            <a href={navHref('#features')} onClick={() => setMobileOpen(false)} className="py-1.5">
              Features
            </a>
            <a href={navHref('#how-it-works')} onClick={() => setMobileOpen(false)} className="py-1.5">
              How It Works
            </a>
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="py-1.5">
                  Dashboard
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)} className="py-1.5 text-violet-300">
                    Admin Panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="text-left py-1.5 text-slate-400"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/auth" onClick={() => setMobileOpen(false)} className="py-1.5">
                Login / Sign Up
              </Link>
            )}
          </nav>
          <Link
            to={user ? '/create' : '/auth?redirect=/create'}
            onClick={() => setMobileOpen(false)}
            className="block w-full text-center px-5 py-3 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-sm font-semibold text-white"
          >
            Create Surprise
          </Link>
        </div>
      )}
    </header>
  );
}

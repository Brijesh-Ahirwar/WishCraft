import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#080711] py-14 px-6">
      <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-white">
            WishCraft
          </Link>
          <p className="mt-2 text-sm text-slate-400">
            Create Moments That Last Forever.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm text-slate-400">
          <a href="/#templates" className="hover:text-white transition-colors">
            Templates
          </a>
          <a href="/#features" className="hover:text-white transition-colors">
            Features
          </a>
          <a href="/#how-it-works" className="hover:text-white transition-colors">
            How It Works
          </a>
          <Link to="/birthday/riya-x82kq" className="hover:text-white transition-colors">
            Live Demo
          </Link>
          <Link to="/auth" className="hover:text-white transition-colors">
            Sign In
          </Link>
        </nav>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} WishCraft. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

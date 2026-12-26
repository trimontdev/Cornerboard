import type { User } from '@supabase/supabase-js';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { RouteView } from '../types/forum';

interface HeaderProps {
  route: RouteView;
  user: User | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigate: (view: RouteView) => void;
}

function SunSvg() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={20}
      height={20}
      aria-hidden="true"
      focusable="false"
      className="block shrink-0"
    >
      <circle cx="50" cy="50" r="22" fill="#FFD700" />
      <g stroke="#FFA500" strokeWidth="5" strokeLinecap="round">
        <line x1="50" y1="8" x2="50" y2="18" />
        <line x1="50" y1="82" x2="50" y2="92" />
        <line x1="8" y1="50" x2="18" y2="50" />
        <line x1="82" y1="50" x2="92" y2="50" />
        <line x1="20.3" y1="20.3" x2="27.4" y2="27.4" />
        <line x1="72.6" y1="72.6" x2="79.7" y2="79.7" />
        <line x1="79.7" y1="20.3" x2="72.6" y2="27.4" />
        <line x1="27.4" y1="72.6" x2="20.3" y2="79.7" />
      </g>
    </svg>
  );
}

function MoonSvg() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={20}
      height={20}
      aria-hidden="true"
      focusable="false"
      className="block shrink-0"
    >
      <path d="M 65 15 A 38 38 0 1 0 85 75 A 28 28 0 1 1 65 15 Z" fill="#F4C430" />
    </svg>
  );
}

export function Header({
  route,
  user,
  darkMode,
  onToggleDarkMode,
  onNavigate,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (view: RouteView) => {
    setMenuOpen(false);
    onNavigate(view);
  };

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm transition-colors duration-150 ${
      active
        ? 'font-semibold text-[var(--color-masthead-ink)] underline underline-offset-4 decoration-2 decoration-[#e8a35c]'
        : 'font-medium text-[var(--color-masthead-muted)] hover:text-[var(--color-masthead-ink)] hover:underline underline-offset-4'
    }`;

  return (
    <header className="bg-[var(--color-masthead)] text-[var(--color-masthead-ink)] border-b-2 border-[#0e1d19]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6 sm:gap-8">
        <button
          type="button"
          onClick={() => navigate({ page: 'board' })}
          className="font-display font-extrabold text-[22px] tracking-tight text-[var(--color-masthead-ink)] hover:text-[#f0c08b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Cornerboard
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          <button
            type="button"
            onClick={() => navigate({ page: 'board' })}
            className={`${navLinkClass(route.page === 'board' || route.page === 'thread')} cursor-pointer`}
          >
            Board
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'game' })}
            className={`${navLinkClass(route.page === 'game')} cursor-pointer`}
          >
            Game
          </button>
          {user && (
            <button
              type="button"
              onClick={() => navigate({ page: 'account' })}
              className={`${navLinkClass(route.page === 'account')} cursor-pointer`}
            >
              Account
            </button>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Light mode' : 'Dark mode'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[3px] border border-[#476f65] bg-[#224039] hover:bg-[#2c5249] transition-colors duration-150 cursor-pointer shrink-0"
          >
            {darkMode ? <SunSvg /> : <MoonSvg />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => navigate({ page: 'new' })}
              className="whitespace-nowrap shrink-0 bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-2 rounded-[3px] border border-[#6e3400] transition-colors duration-150 cursor-pointer"
            >
              New Post
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate({ page: 'register' })}
                className={`whitespace-nowrap shrink-0 text-sm font-medium px-3.5 py-2 rounded-[3px] border transition-colors duration-150 cursor-pointer ${
                  route.page === 'register'
                    ? 'bg-[#284b43] text-[var(--color-masthead-ink)] border-[#789d93]'
                    : 'bg-transparent text-[var(--color-masthead-ink)] border-[#476f65] hover:bg-[#284b43]'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'signin' })}
                className="whitespace-nowrap shrink-0 bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-2 rounded-[3px] border border-[#6e3400] transition-colors duration-150 cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>

        <div className="md:hidden flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Light mode' : 'Dark mode'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-[3px] border border-[#3a6158] bg-[#224039] hover:bg-[#2c5249] transition-colors cursor-pointer shrink-0"
          >
            {darkMode ? <SunSvg /> : <MoonSvg />}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center w-10 h-10 text-[var(--color-masthead-ink)] border border-[#3a6158] rounded-[3px] bg-[#284b43] shrink-0 cursor-pointer"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile"
          className="md:hidden border-t border-[#2d524a] bg-[#18302b] px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => navigate({ page: 'board' })}
            className="text-left px-2 py-2.5 text-sm font-medium text-[var(--color-masthead-ink)] hover:text-[#f0c08b] cursor-pointer"
          >
            Board
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'game' })}
            className="text-left px-2 py-2.5 text-sm font-medium text-[var(--color-masthead-ink)] hover:text-[#f0c08b] cursor-pointer"
          >
            Game
          </button>
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate({ page: 'account' })}
                className="text-left px-2 py-2.5 text-sm font-medium text-[var(--color-masthead-ink)] hover:text-[#f0c08b] cursor-pointer"
              >
                Account
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'new' })}
                className="mt-1 bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-2.5 rounded-[3px] text-center cursor-pointer"
              >
                New Post
              </button>
            </>
          ) : (
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate({ page: 'register' })}
                className="bg-[#284b43] hover:bg-[#325d53] text-[var(--color-masthead-ink)] border border-[#476f65] text-sm font-medium px-4 py-2.5 rounded-[3px] text-center cursor-pointer"
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'signin' })}
                className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-2.5 rounded-[3px] text-center cursor-pointer"
              >
                Sign in
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}

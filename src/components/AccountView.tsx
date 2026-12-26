import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { formatShortDate, validateUsername } from '../lib/format';
import { fetchUserActivityCounts, formatSupabaseError } from '../lib/forumApi';
import { getDisplayName, supabase } from '../lib/supabase';
import { LIMITS, type ForumThreadSummary, type RouteView } from '../types/forum';
import { RoleBadges } from './RoleBadges';

interface AccountViewProps {
  user: User | null;
  isAdmin: boolean;
  threads: ForumThreadSummary[];
  onNavigate: (view: RouteView) => void;
  onUserUpdated: (user: User) => void;
  onSignedOut: () => void;
}

export function AccountView({
  user,
  isAdmin,
  threads,
  onNavigate,
  onUserUpdated,
  onSignedOut,
}: AccountViewProps) {
  const [username, setUsername] = useState(getDisplayName(user));
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);
  const [counts, setCounts] = useState<{ threadCount: number; replyCount: number } | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    setUsername(getDisplayName(user));
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user) {
      return () => {
        active = false;
      };
    }
    fetchUserActivityCounts(user.id)
      .then((result) => {
        if (active) setCounts(result);
      })
      .catch(() => {
        if (active) setCounts(null);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return (
      <section className="max-w-[640px] mx-auto space-y-5">
        <div className="panel-card p-6 space-y-3">
          <h1 className="font-display font-extrabold text-2xl text-[var(--color-ink)]">Account</h1>
          <p className="text-sm text-[var(--color-ink-muted)]">You are not signed in right now.</p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'signin' })}
              className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-2 rounded-[3px] cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'register' })}
              className="bg-[var(--color-row-alt)] hover:bg-[var(--color-bar)] text-[var(--color-ink)] border border-[var(--color-line)] text-sm font-medium px-4 py-2 rounded-[3px] cursor-pointer"
            >
              Register
            </button>
          </div>
        </div>
      </section>
    );
  }

  const myThreads = threads.filter((t) => t.authorId === user.id);

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setNameError(null);
    setNameSaved(false);
    const err = validateUsername(username);
    if (err) {
      setNameError(err);
      return;
    }

    setSavingName(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { username: username.trim() },
      });
      if (error) {
        setNameError(formatSupabaseError(error));
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setNameSaved(true);
    } catch (e2: unknown) {
      setNameError(e2 instanceof Error ? e2.message : 'Could not update username.');
    } finally {
      setSavingName(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setSignOutError(formatSupabaseError(error));
        setSigningOut(false);
        return;
      }
      onSignedOut();
    } catch (e2: unknown) {
      setSignOutError(e2 instanceof Error ? e2.message : 'Could not sign out.');
      setSigningOut(false);
    }
  };

  return (
    <section className="max-w-[820px] mx-auto space-y-5">
      <div className="panel-card">
        <div className="bg-[var(--color-masthead)] text-[var(--color-masthead-ink)] rounded-[2px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-2xl flex items-center gap-2 flex-wrap">
              <span>{getDisplayName(user)}</span>
              {isAdmin && <RoleBadges size={20} />}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-masthead-muted)]">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Joined {formatShortDate(user.created_at)}
              </span>
              {counts && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {counts.threadCount} {counts.threadCount === 1 ? 'post' : 'posts'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {counts.replyCount} {counts.replyCount === 1 ? 'reply' : 'replies'}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="self-start sm:self-auto bg-[#284b43] hover:bg-[#325d53] text-[var(--color-masthead-ink)] border border-[#456d63] text-sm font-medium px-4 py-2 rounded-[3px] disabled:opacity-50 cursor-pointer"
          >
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </div>

      {signOutError && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {signOutError}
        </p>
      )}

      <div className="panel-card overflow-hidden">
        <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] px-4 py-2 text-xs font-bold text-[var(--color-ink)]">
          Display name
        </div>
        <form onSubmit={handleSaveUsername} className="p-4 sm:p-5 space-y-3 max-w-[440px]">
          <label htmlFor="account-username" className="block text-sm text-[var(--color-ink-muted)]">
            Shown next to your new posts and replies.
          </label>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              id="account-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setNameSaved(false);
              }}
              maxLength={LIMITS.USERNAME_MAX}
              className="flex-1 min-w-[200px] h-9 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
            />
            <button
              type="submit"
              disabled={savingName}
              className="h-9 px-4 bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold rounded-[3px] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {savingName ? 'Saving...' : 'Save'}
            </button>
          </div>
          {nameError && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {nameError}
            </p>
          )}
          {nameSaved && (
            <p role="status" className="text-sm text-[var(--color-ok)]">
              Display name updated.
            </p>
          )}
        </form>
      </div>

      <div className="panel-card overflow-hidden">
        <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] px-4 py-2 text-xs font-bold text-[var(--color-ink)]">
          Your threads
        </div>
        {myThreads.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-[var(--color-ink-muted)] space-y-2">
            <p>You have not started any threads yet.</p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'new' })}
              className="font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
            >
              Write your first post
            </button>
          </div>
        ) : (
          <div>
            {myThreads.map((t, index) => (
              <div
                key={t.id}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button, a')) return;
                  if (window.getSelection()?.toString()) return;
                  onNavigate({ page: 'thread', threadId: t.id });
                }}
                className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line-soft)] last:border-b-0 cursor-pointer hover:bg-[var(--color-bar)]/50 transition-colors ${
                  index % 2 === 1 ? 'bg-[var(--color-row-alt)]' : 'bg-[var(--color-sheet)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'thread', threadId: t.id })}
                  className="text-left font-medium text-sm text-[var(--color-accent)] hover:underline cursor-pointer"
                >
                  {t.title}
                </button>
                <div className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)] font-mono tabular-nums">
                  <span>{t.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.replyCount} {t.replyCount === 1 ? 'reply' : 'replies'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

import type { User } from '@supabase/supabase-js';
import { useState } from 'react';
import { formatRelativeTime, formatShortDate, truncateExcerpt } from '../lib/format';
import { createThread } from '../lib/forumApi';
import { getDisplayName } from '../lib/supabase';
import { LIMITS, type ForumThreadSummary, type RouteView } from '../types/forum';
import { RoleBadges } from './RoleBadges';

interface BoardViewProps {
  threads: ForumThreadSummary[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  user: User | null;
  adminIds: Set<string>;
  onRefresh: () => void;
  onNavigate: (view: RouteView) => void;
}

export function BoardView({
  threads,
  loading,
  error,
  isConfigured,
  user,
  adminIds,
  onRefresh,
  onNavigate,
}: BoardViewProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isConfigured) {
      setFormError('Database is not connected yet.');
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (trimmedTitle.length < LIMITS.TITLE_MIN) {
      setFormError(`Title must be at least ${LIMITS.TITLE_MIN} characters.`);
      return;
    }
    if (trimmedBody.length < LIMITS.BODY_MIN) {
      setFormError(`Message must be at least ${LIMITS.BODY_MIN} characters.`);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const created = await createThread({
        title: trimmedTitle,
        body: trimmedBody,
        category: 'Game Ideas',
        authorId: user.id,
        authorName: getDisplayName(user),
      });
      setTitle('');
      setBody('');
      onRefresh();
      onNavigate({ page: 'thread', threadId: created.id });
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not publish your post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[780px] mx-auto space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-[30px] text-[var(--color-ink)]">
          Game Ideas
        </h1>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          Write your ideas for the game or reply to other posts below.
        </p>
      </div>

      {!isConfigured && (
        <div
          role="note"
          className="panel-card bg-[#fffaf2] border-[#d9b98c] dark:bg-[#2b2419] dark:border-[#6e5632] px-4 py-3 text-sm text-[var(--color-ink)]"
        >
          Supabase is not configured yet. Add{' '}
          <span className="font-mono text-xs">VITE_SUPABASE_URL</span> and{' '}
          <span className="font-mono text-xs">VITE_SUPABASE_PUBLISHABLE_KEY</span>.
        </div>
      )}

      <div className="panel-card overflow-hidden">
        <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] px-4 py-2 text-xs font-bold text-[var(--color-ink)]">
          Write a post
        </div>

        {user ? (
          <form onSubmit={handleCreatePost} className="p-4 sm:p-5 space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={LIMITS.TITLE_MAX}
              placeholder="Title"
              aria-label="Post title"
              required
              className="w-full h-10 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              maxLength={LIMITS.BODY_MAX}
              placeholder="Write your idea here..."
              aria-label="Post message"
              required
              className="w-full p-3 text-sm leading-relaxed bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
            />
            {formError && (
              <p role="alert" className="text-sm text-[var(--color-danger)]">
                {formError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)]">
                <span>
                  Posting as{' '}
                  <strong className="text-[var(--color-ink)]">{getDisplayName(user)}</strong>
                </span>
                {adminIds.has(user.id) && <RoleBadges size={16} />}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-5 py-2 rounded-[3px] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Posting...' : 'Post'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-ink-muted)]">
              Sign in or create an account to write a post.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'register' })}
                className="bg-[var(--color-row-alt)] hover:bg-[var(--color-bar)] text-[var(--color-ink)] border border-[var(--color-line)] text-sm font-medium px-4 py-2 rounded-[3px] cursor-pointer"
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'signin' })}
                className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-2 rounded-[3px] cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && (
        <div className="panel-card px-4 py-10 text-center text-sm text-[var(--color-ink-muted)]">
          Loading posts...
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="panel-card px-4 py-8 text-center">
          <p className="text-sm font-medium text-[var(--color-danger)]">{error}</p>
          {isConfigured && (
            <button
              type="button"
              onClick={onRefresh}
              className="mt-3 text-sm text-[var(--color-accent)] hover:underline cursor-pointer"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {!loading && !error && isConfigured && threads.length === 0 && (
        <div className="panel-card px-5 py-10 text-center">
          <p className="text-sm text-[var(--color-ink-muted)]">
            {user
              ? 'No posts yet. Write the first idea above.'
              : 'No posts yet. Sign in or register to write the first idea.'}
          </p>
        </div>
      )}

      {!loading && !error && threads.length > 0 && (
        <div className="space-y-3">
          {threads.map((thread) => {
            const excerpt = truncateExcerpt(thread.body, 150);
            return (
              <article
                key={thread.id}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button, a, [role="tooltip"]')) return;
                  if (window.getSelection()?.toString()) return;
                  onNavigate({ page: 'thread', threadId: thread.id });
                }}
                className="group panel-card p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-[#8fa197] dark:hover:border-[#566b62] transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'thread', threadId: thread.id })}
                    className="text-left font-display font-bold text-[18px] leading-snug text-[var(--color-ink)] group-hover:text-[var(--color-accent)] hover:underline cursor-pointer break-words block"
                  >
                    {thread.title}
                  </button>
                  {excerpt && (
                    <p className="text-sm text-[var(--color-ink-muted)] line-clamp-2">{excerpt}</p>
                  )}
                  <div className="pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-ink-muted)]">
                    {thread.isPinned && (
                      <>
                        <span className="font-semibold text-[var(--color-cta)]">Pinned</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    {thread.isLocked && (
                      <>
                        <span className="font-semibold text-[var(--color-ink)]">Locked</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <span>by</span>
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'user', userId: thread.authorId })}
                        className="font-medium text-[var(--color-ink)] hover:text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        {thread.authorName}
                      </button>
                      {adminIds.has(thread.authorId) && <RoleBadges size={16} />}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatShortDate(thread.createdAt)}
                    </span>
                    {thread.replyCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Last reply {formatRelativeTime(thread.lastActivityAt)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'thread', threadId: thread.id })}
                  className="self-start sm:self-center shrink-0 min-w-[78px] px-3 py-2 bg-[var(--color-row-alt)] hover:bg-[var(--color-bar)] border border-[var(--color-line)] rounded-[3px] text-center cursor-pointer transition-colors"
                >
                  <div className="font-mono tabular-nums font-semibold text-lg leading-none text-[var(--color-ink)]">
                    {thread.replyCount}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--color-ink-muted)] leading-none">
                    {thread.replyCount === 1 ? 'reply' : 'replies'}
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

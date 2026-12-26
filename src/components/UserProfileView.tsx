import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatDateTime,
  formatShortDate,
  isEdited,
  truncateExcerpt,
} from '../lib/format';
import { fetchUserPublicProfile } from '../lib/forumApi';
import type { RouteView, UserPublicProfile } from '../types/forum';
import { FormattedBody } from './FormattedBody';
import { RoleBadges } from './RoleBadges';

interface UserProfileViewProps {
  userId: string;
  adminIds: Set<string>;
  isConfigured: boolean;
  onNavigate: (view: RouteView) => void;
}

export function UserProfileView({
  userId,
  adminIds,
  isConfigured,
  onNavigate,
}: UserProfileViewProps) {
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [loading, setLoading] = useState(isConfigured);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoading(false);
      setError('Supabase is not configured yet.');
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);
    setNotFound(false);

    fetchUserPublicProfile(userId)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setNotFound(true);
          setProfile(null);
        } else {
          setProfile(data);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load this profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, isConfigured]);

  const isUserAdmin = adminIds.has(userId);

  return (
    <section className="max-w-[820px] mx-auto space-y-5">
      <div>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'board' })}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back to Game Ideas
        </button>
      </div>

      {loading && (
        <div className="panel-card px-4 py-12 text-center text-sm text-[var(--color-ink-muted)]">
          Loading profile...
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="panel-card px-4 py-8 text-center">
          <p className="text-sm font-medium text-[var(--color-danger)]">{error}</p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'board' })}
            className="mt-3 text-sm text-[var(--color-accent)] hover:underline cursor-pointer"
          >
            Back to board
          </button>
        </div>
      )}

      {!loading && !error && notFound && (
        <div className="panel-card px-4 py-12 text-center space-y-2">
          <h1 className="font-display font-bold text-xl text-[var(--color-ink)]">
            Profile not found
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)]">
            This user link is not valid.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'board' })}
            className="mt-2 inline-block text-sm font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
          >
            Return to board
          </button>
        </div>
      )}

      {!loading && !error && profile && (
        <>
          <div className="panel-card">
            <div className="bg-[var(--color-masthead)] text-[var(--color-masthead-ink)] rounded-[2px] px-5 py-4 space-y-1.5">
              <h1 className="font-display font-extrabold text-2xl flex items-center gap-2 flex-wrap">
                <span>{profile.displayName}</span>
                {isUserAdmin && <RoleBadges size={20} />}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-masthead-muted)] font-mono tabular-nums">
                <span>
                  {profile.threadCount} {profile.threadCount === 1 ? 'post' : 'posts'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {profile.replyCount} {profile.replyCount === 1 ? 'reply' : 'replies'}
                </span>
              </div>
            </div>
          </div>

          {profile.threadCount === 0 && profile.replyCount === 0 ? (
            <div className="panel-card px-5 py-10 text-center text-sm text-[var(--color-ink-muted)]">
              No posts or replies yet.
            </div>
          ) : (
            <>
              <div className="panel-card overflow-hidden">
                <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] px-4 py-2 text-xs font-bold text-[var(--color-ink)] flex items-center justify-between gap-2">
                  <span>Posts</span>
                  <span className="font-mono tabular-nums text-[var(--color-ink-muted)]">
                    {profile.threadCount}
                  </span>
                </div>

                {profile.threads.length === 0 ? (
                  <div className="px-4 py-6 text-sm text-[var(--color-ink-muted)]">
                    No posts yet.
                  </div>
                ) : (
                  <div>
                    {profile.threads.map((thread, index) => {
                      const excerpt = truncateExcerpt(thread.body, 140);
                      return (
                        <article
                          key={thread.id}
                          onClick={(e) => {
                            const target = e.target as HTMLElement;
                            if (target.closest('button, a, [role="tooltip"]')) return;
                            if (window.getSelection()?.toString()) return;
                            onNavigate({ page: 'thread', threadId: thread.id });
                          }}
                          className={`group px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line-soft)] last:border-b-0 cursor-pointer hover:bg-[var(--color-bar)]/50 transition-colors ${
                            index % 2 === 1 ? 'bg-[var(--color-row-alt)]' : 'bg-[var(--color-sheet)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <button
                              type="button"
                              onClick={() => onNavigate({ page: 'thread', threadId: thread.id })}
                              className="text-left font-display font-bold text-[16px] leading-snug text-[var(--color-ink)] group-hover:text-[var(--color-accent)] hover:underline cursor-pointer break-words block"
                            >
                              {thread.title}
                            </button>
                            {excerpt && (
                              <p className="text-sm text-[var(--color-ink-muted)] line-clamp-2">
                                {excerpt}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-ink-muted)]">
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
                              <span className="font-mono tabular-nums">
                                {formatShortDate(thread.createdAt)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onNavigate({ page: 'thread', threadId: thread.id })}
                            className="self-start sm:self-center shrink-0 font-mono tabular-nums text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-accent)] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {thread.replyCount} {thread.replyCount === 1 ? 'reply' : 'replies'}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="panel-card overflow-hidden">
                <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] px-4 py-2 text-xs font-bold text-[var(--color-ink)] flex items-center justify-between gap-2">
                  <span>Replies</span>
                  <span className="font-mono tabular-nums text-[var(--color-ink-muted)]">
                    {profile.replyCount}
                  </span>
                </div>

                {profile.replies.length === 0 ? (
                  <div className="px-4 py-6 text-sm text-[var(--color-ink-muted)]">
                    No replies yet.
                  </div>
                ) : (
                  <div>
                    {profile.replies.map((reply, index) => (
                      <article
                        key={reply.id}
                        onClick={(e) => {
                          const target = e.target as HTMLElement;
                          if (target.closest('button, a, [role="tooltip"]')) return;
                          if (window.getSelection()?.toString()) return;
                          onNavigate({ page: 'thread', threadId: reply.threadId });
                        }}
                        className={`px-4 py-4 space-y-2 border-b border-[var(--color-line-soft)] last:border-b-0 cursor-pointer hover:bg-[var(--color-bar)]/50 transition-colors ${
                          index % 2 === 1 ? 'bg-[var(--color-row-alt)]' : 'bg-[var(--color-sheet)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)]">
                          <span className="min-w-0 break-words">
                            Replied to{' '}
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ page: 'thread', threadId: reply.threadId })
                              }
                              className="font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                            >
                              {reply.threadTitle}
                            </button>
                          </span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatDateTime(reply.createdAt)}
                            {isEdited(reply.createdAt, reply.updatedAt) ? ' (edited)' : ''}
                          </span>
                        </div>
                        <FormattedBody body={reply.body} />
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

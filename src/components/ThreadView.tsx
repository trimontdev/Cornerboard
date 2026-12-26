import type { User } from '@supabase/supabase-js';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buildQuoteBlock, formatDateTime, formatShortDate, isEdited } from '../lib/format';
import {
  createReply,
  deleteReply,
  deleteThread,
  fetchThreadById,
  updateReply,
  updateThread,
  updateThreadModeration,
} from '../lib/forumApi';
import { getDisplayName } from '../lib/supabase';
import {
  LIMITS,
  type ForumCategory,
  type ForumThreadDetail,
  type RouteView,
} from '../types/forum';
import { FormattedBody } from './FormattedBody';
import { RoleBadges } from './RoleBadges';

interface ThreadViewProps {
  threadId: string;
  user: User | null;
  adminIds: Set<string>;
  isAdmin: boolean;
  isConfigured: boolean;
  onNavigate: (view: RouteView) => void;
  onThreadsChanged: () => void;
}

export function ThreadView({
  threadId,
  user,
  adminIds,
  isAdmin,
  isConfigured,
  onNavigate,
  onThreadsChanged,
}: ThreadViewProps) {
  const [thread, setThread] = useState<ForumThreadDetail | null>(null);
  const [loading, setLoading] = useState(isConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [replyBody, setReplyBody] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [postingReply, setPostingReply] = useState(false);

  const [editingThread, setEditingThread] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<ForumCategory>('Game Ideas');
  const [editBody, setEditBody] = useState('');
  const [threadActionError, setThreadActionError] = useState<string | null>(null);
  const [savingThread, setSavingThread] = useState(false);
  const [confirmDeleteThread, setConfirmDeleteThread] = useState(false);
  const [deletingThread, setDeletingThread] = useState(false);
  const [moderatingThread, setModeratingThread] = useState(false);

  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editReplyBody, setEditReplyBody] = useState('');
  const [replyActionError, setReplyActionError] = useState<string | null>(null);
  const [savingReply, setSavingReply] = useState(false);
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);

  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoading(false);
      setLoadError('Supabase is not configured yet.');
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setLoadError(null);
    setNotFound(false);

    fetchThreadById(threadId)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setNotFound(true);
          setThread(null);
        } else {
          setThread(data);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load this thread.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [threadId, isConfigured]);

  const handleQuote = (authorName: string, body: string) => {
    if (!user) {
      onNavigate({ page: 'signin' });
      return;
    }
    const quote = buildQuoteBlock(authorName, body);
    if (!quote) return;
    setReplyBody((prev) => {
      const next = prev.trim().length === 0 ? quote : `${prev.trimEnd()}\n\n${quote}`;
      return next.slice(0, LIMITS.BODY_MAX);
    });
    setReplyError(null);
    requestAnimationFrame(() => {
      replyTextareaRef.current?.focus();
      replyTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !thread) return;
    const trimmed = replyBody.trim();
    if (trimmed.length < LIMITS.BODY_MIN) {
      setReplyError(`Reply must be at least ${LIMITS.BODY_MIN} characters.`);
      return;
    }
    if (trimmed.length > LIMITS.BODY_MAX) {
      setReplyError(`Reply must be ${LIMITS.BODY_MAX} characters or fewer.`);
      return;
    }

    setPostingReply(true);
    setReplyError(null);
    try {
      const created = await createReply({
        threadId: thread.id,
        body: trimmed,
        authorId: user.id,
        authorName: getDisplayName(user),
      });
      setThread((prev) => (prev ? { ...prev, replies: [...prev.replies, created] } : prev));
      setReplyBody('');
      onThreadsChanged();
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : 'Could not post reply.');
    } finally {
      setPostingReply(false);
    }
  };

  const startEditThread = () => {
    if (!thread) return;
    setEditTitle(thread.title);
    setEditCategory(thread.category);
    setEditBody(thread.body);
    setThreadActionError(null);
    setConfirmDeleteThread(false);
    setEditingThread(true);
  };

  const handleSaveThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !thread) return;
    setSavingThread(true);
    setThreadActionError(null);
    try {
      const updated = await updateThread({
        id: thread.id,
        authorId: user.id,
        title: editTitle,
        body: editBody,
        category: editCategory,
      });
      setThread((prev) => (prev ? { ...prev, ...updated } : prev));
      setEditingThread(false);
      onThreadsChanged();
    } catch (err: unknown) {
      setThreadActionError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSavingThread(false);
    }
  };

  const handleDeleteThread = async () => {
    if (!user || !thread) return;
    setDeletingThread(true);
    setThreadActionError(null);
    try {
      await deleteThread(thread.id, user.id, isAdmin);
      onThreadsChanged();
      onNavigate({ page: 'board' });
    } catch (err: unknown) {
      setThreadActionError(err instanceof Error ? err.message : 'Could not delete thread.');
      setDeletingThread(false);
      setConfirmDeleteThread(false);
    }
  };

  const handleTogglePin = async () => {
    if (!user || !thread || !isAdmin) return;
    setModeratingThread(true);
    setThreadActionError(null);
    try {
      const updated = await updateThreadModeration(thread.id, { isPinned: !thread.isPinned });
      setThread((prev) => (prev ? { ...prev, ...updated } : prev));
      onThreadsChanged();
    } catch (err: unknown) {
      setThreadActionError(err instanceof Error ? err.message : 'Could not update pin status.');
    } finally {
      setModeratingThread(false);
    }
  };

  const handleToggleLock = async () => {
    if (!user || !thread || !isAdmin) return;
    setModeratingThread(true);
    setThreadActionError(null);
    try {
      const updated = await updateThreadModeration(thread.id, { isLocked: !thread.isLocked });
      setThread((prev) => (prev ? { ...prev, ...updated } : prev));
      onThreadsChanged();
    } catch (err: unknown) {
      setThreadActionError(err instanceof Error ? err.message : 'Could not update lock status.');
    } finally {
      setModeratingThread(false);
    }
  };

  const startEditReply = (replyId: string, body: string) => {
    setEditingReplyId(replyId);
    setEditReplyBody(body);
    setReplyActionError(null);
    setConfirmDeleteReplyId(null);
  };

  const handleSaveReply = async (replyId: string) => {
    if (!user) return;
    setSavingReply(true);
    setReplyActionError(null);
    try {
      const updated = await updateReply({
        id: replyId,
        authorId: user.id,
        body: editReplyBody,
      });
      setThread((prev) =>
        prev
          ? {
              ...prev,
              replies: prev.replies.map((r) => (r.id === replyId ? { ...r, ...updated } : r)),
            }
          : prev
      );
      setEditingReplyId(null);
    } catch (err: unknown) {
      setReplyActionError(err instanceof Error ? err.message : 'Could not save reply.');
    } finally {
      setSavingReply(false);
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (!user) return;
    setDeletingReplyId(replyId);
    setReplyActionError(null);
    try {
      await deleteReply(replyId, user.id, isAdmin);
      setThread((prev) =>
        prev ? { ...prev, replies: prev.replies.filter((r) => r.id !== replyId) } : prev
      );
      setConfirmDeleteReplyId(null);
      onThreadsChanged();
    } catch (err: unknown) {
      setReplyActionError(err instanceof Error ? err.message : 'Could not delete reply.');
    } finally {
      setDeletingReplyId(null);
    }
  };

  return (
    <section className="max-w-[820px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-ink-muted)]">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'board' })}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back to Game Ideas
        </button>
      </div>

      {loading && (
        <div className="panel-card px-4 py-12 text-center text-sm text-[var(--color-ink-muted)]">
          Loading thread...
        </div>
      )}

      {!loading && loadError && (
        <div role="alert" className="panel-card px-4 py-8 text-center">
          <p className="text-sm font-medium text-[var(--color-danger)]">{loadError}</p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'board' })}
            className="mt-3 text-sm text-[var(--color-accent)] hover:underline cursor-pointer"
          >
            Back to board
          </button>
        </div>
      )}

      {!loading && !loadError && notFound && (
        <div className="panel-card px-4 py-12 text-center space-y-2">
          <h1 className="font-display font-bold text-xl text-[var(--color-ink)]">
            Thread not found
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)]">
            This post may have been deleted or the link is invalid.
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

      {!loading && !loadError && thread && (
        <>
          <div className="panel-card p-5 space-y-2">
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
              <span className="font-semibold text-[var(--color-accent)]">{thread.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                Started by{' '}
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'user', userId: thread.authorId })}
                  className="font-medium text-[var(--color-ink)] hover:text-[var(--color-accent)] hover:underline cursor-pointer"
                >
                  {thread.authorName}
                </button>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatShortDate(thread.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {thread.replies.length} {thread.replies.length === 1 ? 'reply' : 'replies'}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-[30px] leading-tight text-[var(--color-ink)] break-words">
              {thread.title}
            </h1>
          </div>

          <article className="panel-card">
            <div className="bg-[var(--color-masthead)] text-[var(--color-masthead-ink)] rounded-t-[2px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'user', userId: thread.authorId })}
                  className="font-semibold text-sm hover:text-[#f0c08b] hover:underline cursor-pointer"
                >
                  {thread.authorName}
                </button>
                {adminIds.has(thread.authorId) && <RoleBadges size={18} />}
                <span className="text-[var(--color-masthead-muted)]">· Author</span>
              </div>
              <div className="flex items-center gap-3 font-mono tabular-nums text-[var(--color-masthead-muted)]">
                <span>
                  {formatDateTime(thread.createdAt)}
                  {isEdited(thread.createdAt, thread.updatedAt) ? ' (edited)' : ''}
                </span>
                <span className="text-[var(--color-masthead-ink)] font-medium">#1</span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {editingThread ? (
                <form onSubmit={handleSaveThread} className="space-y-3">
                  <div>
                    <label
                      htmlFor="edit-thread-title"
                      className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                    >
                      Title
                    </label>
                    <input
                      id="edit-thread-title"
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      maxLength={LIMITS.TITLE_MAX}
                      required
                      className="w-full h-10 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-thread-body"
                      className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                    >
                      Post
                    </label>
                    <textarea
                      id="edit-thread-body"
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      rows={7}
                      maxLength={LIMITS.BODY_MAX}
                      required
                      className="w-full p-3 text-sm leading-relaxed bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
                    />
                  </div>
                  {threadActionError && (
                    <p role="alert" className="text-sm text-[var(--color-danger)]">
                      {threadActionError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingThread}
                      className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-1.5 rounded-[3px] disabled:opacity-50 cursor-pointer"
                    >
                      {savingThread ? 'Saving...' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingThread(false);
                        setThreadActionError(null);
                      }}
                      className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] px-3 py-1.5 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <FormattedBody body={thread.body} />

                  {threadActionError && (
                    <p role="alert" className="text-sm text-[var(--color-danger)]">
                      {threadActionError}
                    </p>
                  )}

                  <div className="pt-3 border-t border-[var(--color-line-soft)] flex flex-wrap items-center gap-4 text-xs">
                    {(!thread.isLocked || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleQuote(thread.authorName, thread.body)}
                        className="font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        Quote
                      </button>
                    )}

                    {user?.id === thread.authorId && !confirmDeleteThread && (
                      <button
                        type="button"
                        onClick={startEditThread}
                        className="font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    )}

                    {isAdmin && !confirmDeleteThread && (
                      <>
                        <button
                          type="button"
                          disabled={moderatingThread}
                          onClick={handleTogglePin}
                          className="font-medium text-[var(--color-cta)] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          {thread.isPinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          disabled={moderatingThread}
                          onClick={handleToggleLock}
                          className="font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          {thread.isLocked ? 'Unlock' : 'Lock'}
                        </button>
                      </>
                    )}

                    {(user?.id === thread.authorId || isAdmin) && !confirmDeleteThread && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteThread(true)}
                        className="font-medium text-[var(--color-danger)] hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    )}

                    {(user?.id === thread.authorId || isAdmin) && confirmDeleteThread && (
                      <span className="inline-flex flex-wrap items-center gap-2 text-[var(--color-ink)]">
                        <span>
                          {thread.replies.length > 0
                            ? 'Delete this post and its replies?'
                            : 'Delete this post?'}
                        </span>
                        <button
                          type="button"
                          disabled={deletingThread}
                          onClick={handleDeleteThread}
                          className="font-semibold text-[var(--color-danger)] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          {deletingThread ? 'Deleting...' : 'Yes, delete'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingThread}
                          onClick={() => setConfirmDeleteThread(false)}
                          className="text-[var(--color-ink-muted)] hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </article>

          {thread.replies.length > 0 && (
            <div className="space-y-3">
              {thread.replies.map((reply, idx) => {
                const postNumber = idx + 2;
                const isEditingThis = editingReplyId === reply.id;
                const isConfirmingDelete = confirmDeleteReplyId === reply.id;

                return (
                  <article
                    key={reply.id}
                    id={`post-${postNumber}`}
                    className="panel-card"
                  >
                    <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] rounded-t-[2px] px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap text-[var(--color-ink)]">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'user', userId: reply.authorId })}
                          className="font-semibold text-sm hover:text-[var(--color-accent)] hover:underline cursor-pointer"
                        >
                          {reply.authorName}
                        </button>
                        {adminIds.has(reply.authorId) && <RoleBadges size={17} />}
                        {reply.authorId === thread.authorId && (
                          <span className="text-[var(--color-accent)] font-medium">· Author</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums text-[var(--color-ink-muted)]">
                        <span>
                          {formatDateTime(reply.createdAt)}
                          {isEdited(reply.createdAt, reply.updatedAt) ? ' (edited)' : ''}
                        </span>
                        <span className="text-[var(--color-ink)] font-medium">#{postNumber}</span>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-3">
                      {isEditingThis ? (
                        <div className="space-y-3">
                          <textarea
                            value={editReplyBody}
                            onChange={(e) => setEditReplyBody(e.target.value)}
                            rows={5}
                            maxLength={LIMITS.BODY_MAX}
                            aria-label="Edit reply text"
                            className="w-full p-3 text-sm leading-relaxed bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
                          />
                          {replyActionError && (
                            <p role="alert" className="text-sm text-[var(--color-danger)]">
                              {replyActionError}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={savingReply}
                              onClick={() => handleSaveReply(reply.id)}
                              className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-4 py-1.5 rounded-[3px] disabled:opacity-50 cursor-pointer"
                            >
                              {savingReply ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReplyId(null);
                                setReplyActionError(null);
                              }}
                              className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] px-3 py-1.5 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <FormattedBody body={reply.body} />

                          {replyActionError && isConfirmingDelete && (
                            <p role="alert" className="text-sm text-[var(--color-danger)]">
                              {replyActionError}
                            </p>
                          )}

                          <div className="pt-2.5 border-t border-[var(--color-line-soft)] flex flex-wrap items-center gap-4 text-xs">
                            {(!thread.isLocked || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => handleQuote(reply.authorName, reply.body)}
                                className="font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
                              >
                                Quote
                              </button>
                            )}

                            {user?.id === reply.authorId && !isConfirmingDelete && (
                              <button
                                type="button"
                                onClick={() => startEditReply(reply.id, reply.body)}
                                className="font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                            )}

                            {(user?.id === reply.authorId || isAdmin) && !isConfirmingDelete && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReplyId(null);
                                  setConfirmDeleteReplyId(reply.id);
                                  setReplyActionError(null);
                                }}
                                className="font-medium text-[var(--color-danger)] hover:underline cursor-pointer"
                              >
                                Delete
                              </button>
                            )}

                            {(user?.id === reply.authorId || isAdmin) && isConfirmingDelete && (
                              <span className="inline-flex flex-wrap items-center gap-2 text-[var(--color-ink)]">
                                <span>Delete this reply?</span>
                                <button
                                  type="button"
                                  disabled={deletingReplyId === reply.id}
                                  onClick={() => handleDeleteReply(reply.id)}
                                  className="font-semibold text-[var(--color-danger)] hover:underline disabled:opacity-50 cursor-pointer"
                                >
                                  {deletingReplyId === reply.id ? 'Deleting...' : 'Yes, delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteReplyId(null)}
                                  className="text-[var(--color-ink-muted)] hover:underline cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="panel-card overflow-hidden">
            <div className="bg-[var(--color-bar)] border-b border-[var(--color-line)] px-4 py-2 text-xs font-bold text-[var(--color-ink)]">
              Post a reply
            </div>

            {thread.isLocked && !isAdmin ? (
              <div className="p-5 text-sm text-[var(--color-ink-muted)]">
                This post is locked. New replies are disabled.
              </div>
            ) : user ? (
              <form onSubmit={handlePostReply} className="p-4 sm:p-5 space-y-3">
                <div className="text-xs text-[var(--color-ink-muted)]">
                  Replying as{' '}
                  <span className="font-semibold text-[var(--color-ink)]">
                    {getDisplayName(user)}
                  </span>
                  . Start a line with <span className="font-mono">{'> '}</span> to quote someone.
                </div>

                <textarea
                  ref={replyTextareaRef}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  rows={5}
                  maxLength={LIMITS.BODY_MAX}
                  placeholder="Write your reply..."
                  aria-label="Reply text"
                  className="w-full p-3 text-sm leading-relaxed bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
                />

                {replyError && (
                  <p role="alert" className="text-sm text-[var(--color-danger)]">
                    {replyError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono tabular-nums text-xs text-[var(--color-ink-muted)]">
                    {replyBody.length} / {LIMITS.BODY_MAX}
                  </span>
                  <div className="flex items-center gap-2">
                    {(replyBody.length > 0 || replyError) && (
                      <button
                        type="button"
                        disabled={postingReply}
                        onClick={() => {
                          setReplyBody('');
                          setReplyError(null);
                          replyTextareaRef.current?.blur();
                        }}
                        className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] px-3 py-2 rounded-[3px] hover:bg-[var(--color-row-alt)] disabled:opacity-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={postingReply}
                      className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-5 py-2 rounded-[3px] disabled:opacity-50 cursor-pointer"
                    >
                      {postingReply ? 'Posting...' : 'Post reply'}
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[var(--color-ink-muted)]">
                  You need an account to reply to this thread.
                </p>
                <div className="flex items-center gap-2 shrink-0">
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
            )}
          </div>
        </>
      )}
    </section>
  );
}

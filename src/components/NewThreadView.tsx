import type { User } from '@supabase/supabase-js';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { createThread } from '../lib/forumApi';
import { getDisplayName } from '../lib/supabase';
import { LIMITS, type RouteView } from '../types/forum';

interface NewThreadViewProps {
  user: User | null;
  isConfigured: boolean;
  onNavigate: (view: RouteView) => void;
  onThreadCreated: (threadId: string) => void;
}

export function NewThreadView({
  user,
  isConfigured,
  onNavigate,
  onThreadCreated,
}: NewThreadViewProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <section className="max-w-[640px] mx-auto space-y-5">
        <div className="panel-card p-6 space-y-3">
          <h1 className="font-display font-extrabold text-2xl text-[var(--color-ink)]">
            New Post
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)]">
            You need to be signed in before creating a new post.
          </p>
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
              Create account
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfigured) {
      setError('Supabase is not configured yet. Add your project URL and publishable key first.');
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (trimmedTitle.length < LIMITS.TITLE_MIN) {
      setError(`Title must be at least ${LIMITS.TITLE_MIN} characters.`);
      return;
    }
    if (trimmedBody.length < LIMITS.BODY_MIN) {
      setError(`Post text must be at least ${LIMITS.BODY_MIN} characters.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createThread({
        title: trimmedTitle,
        body: trimmedBody,
        category: 'Game Ideas',
        authorId: user.id,
        authorName: getDisplayName(user),
      });
      onThreadCreated(created.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not publish your post.');
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[760px] mx-auto space-y-5">
      <div className="text-sm text-[var(--color-ink-muted)]">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'board' })}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back to board
        </button>
      </div>

      <div className="panel-card overflow-hidden">
        <div className="bg-[var(--color-masthead)] text-[var(--color-masthead-ink)] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display font-extrabold text-xl">New Post</h1>
          <span className="text-xs text-[var(--color-masthead-muted)]">
            Posting as {getDisplayName(user)}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div>
            <label
              htmlFor="new-thread-title"
              className="block text-sm font-semibold text-[var(--color-ink)] mb-1"
            >
              Title
            </label>
            <input
              id="new-thread-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={LIMITS.TITLE_MAX}
              placeholder="What do you want to talk about?"
              required
              className="w-full h-10 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
            />
            <div className="mt-1 text-right font-mono tabular-nums text-xs text-[var(--color-ink-muted)]">
              {title.length} / {LIMITS.TITLE_MAX}
            </div>
          </div>

          <div>
            <label
              htmlFor="new-thread-body"
              className="block text-sm font-semibold text-[var(--color-ink)] mb-1"
            >
              Message
            </label>
            <textarea
              id="new-thread-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={9}
              maxLength={LIMITS.BODY_MAX}
              placeholder="Write your message here. Start a line with > to quote text."
              required
              className="w-full p-3 text-sm leading-relaxed bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
            />
            <div className="mt-1 text-right font-mono tabular-nums text-xs text-[var(--color-ink-muted)]">
              {body.length} / {LIMITS.BODY_MAX}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold px-5 py-2 rounded-[3px] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish post'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'board' })}
              className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] px-3 py-2 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

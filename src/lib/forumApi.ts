import {
  LIMITS,
  type ForumCategory,
  type ForumReply,
  type ForumThreadDetail,
  type ForumThreadSummary,
  type UserPublicProfile,
  type UserPublicReply,
} from '../types/forum';
import { isValidCategory, normalizeCategory } from './format';
import { supabase } from './supabase';

interface RawReplyMeta {
  id: string;
  created_at: string;
  author_name: string;
}

interface RawThreadRow {
  id: string;
  title: string;
  body: string;
  category: string;
  author_id: string;
  author_name: string;
  created_at: string;
  updated_at: string;
  is_pinned?: boolean | null;
  is_locked?: boolean | null;
  replies?: RawReplyMeta[] | null;
}

interface RawReplyRow {
  id: string;
  thread_id: string;
  body: string;
  author_id: string;
  author_name: string;
  created_at: string;
  updated_at: string;
}

interface RawReplyWithThreadRow extends RawReplyRow {
  threads?: { id: string; title: string } | { id: string; title: string }[] | null;
}

export class ForumApiError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ForumApiError';
    this.code = code;
  }
}

export function formatSupabaseError(error: { message?: string; code?: string } | null): string {
  if (!error) return 'An unexpected error occurred.';
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();

  if (code === '42P01' || code === 'PGRST205' || msg.includes('could not find the table')) {
    return 'The forum tables (threads and replies) do not exist in your Supabase project yet. Run the SQL setup first.';
  }
  if (code === '42703' || msg.includes('column') && msg.includes('does not exist')) {
    return 'Please run the admin SQL update in Supabase to enable pinning and locking.';
  }
  if (code === '42501' || msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'Permission denied by database rules. Make sure you are signed in and the Supabase policies are set up.';
  }
  if (code === '22P02') {
    return 'The requested post ID is not valid.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email address using the link we sent to your inbox before signing in.';
  }
  if (msg.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('failed to fetch') || msg.includes('networkerror')) {
    return 'Could not reach Supabase. Check your internet connection and Supabase URL.';
  }
  return error.message || 'Something went wrong. Please try again.';
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return code === '42703' || (msg.includes('is_pinned') || msg.includes('is_locked')) && msg.includes('does not exist');
}

function mapThreadSummary(row: RawThreadRow): ForumThreadSummary {
  const replies = Array.isArray(row.replies) ? row.replies : [];
  let lastActivityAt = row.created_at;
  let lastReplyAuthor: string | null = null;
  let latestTime = new Date(row.created_at).getTime();

  for (const r of replies) {
    const t = new Date(r.created_at).getTime();
    if (!Number.isNaN(t) && t >= latestTime) {
      latestTime = t;
      lastActivityAt = r.created_at;
      lastReplyAuthor = r.author_name;
    }
  }

  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: normalizeCategory(row.category),
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    replyCount: replies.length,
    lastActivityAt,
    lastReplyAuthor,
    isPinned: Boolean(row.is_pinned),
    isLocked: Boolean(row.is_locked),
  };
}

function mapReply(row: RawReplyRow): ForumReply {
  return {
    id: row.id,
    threadId: row.thread_id,
    body: row.body,
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function requireClient() {
  if (!supabase) {
    throw new ForumApiError(
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
      'NOT_CONFIGURED'
    );
  }
  return supabase;
}

export async function fetchAdminIds(): Promise<Set<string>> {
  if (!supabase) return new Set();
  const { data, error } = await supabase.from('admins').select('user_id');
  if (error || !Array.isArray(data)) {
    // Gracefully return empty set if the admins table has not been created yet.
    return new Set();
  }
  const ids = new Set<string>();
  for (const row of data) {
    if (typeof row?.user_id === 'string' && row.user_id.length > 0) {
      ids.add(row.user_id);
    }
  }
  return ids;
}

export async function fetchThreads(): Promise<ForumThreadSummary[]> {
  const client = requireClient();
  let { data, error } = await client
    .from('threads')
    .select(
      'id, title, body, category, author_id, author_name, created_at, updated_at, is_pinned, is_locked, replies(id, created_at, author_name)'
    )
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (isMissingColumnError(error)) {
    const fallback = await client
      .from('threads')
      .select(
        'id, title, body, category, author_id, author_name, created_at, updated_at, replies(id, created_at, author_name)'
      )
      .order('created_at', { ascending: false });
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
  return ((data as RawThreadRow[] | null) ?? []).map(mapThreadSummary);
}

export async function fetchThreadById(threadId: string): Promise<ForumThreadDetail | null> {
  const client = requireClient();
  let { data: threadData, error: threadError } = await client
    .from('threads')
    .select(
      'id, title, body, category, author_id, author_name, created_at, updated_at, is_pinned, is_locked'
    )
    .eq('id', threadId)
    .maybeSingle();

  if (isMissingColumnError(threadError)) {
    const fallback = await client
      .from('threads')
      .select('id, title, body, category, author_id, author_name, created_at, updated_at')
      .eq('id', threadId)
      .maybeSingle();
    threadData = fallback.data as typeof threadData;
    threadError = fallback.error;
  }

  if (threadError) {
    if (threadError.code === '22P02') {
      return null;
    }
    throw new ForumApiError(formatSupabaseError(threadError), threadError.code);
  }
  if (!threadData) {
    return null;
  }

  const { data: repliesData, error: repliesError } = await client
    .from('replies')
    .select('id, thread_id, body, author_id, author_name, created_at, updated_at')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true });

  if (repliesError) {
    throw new ForumApiError(formatSupabaseError(repliesError), repliesError.code);
  }

  const row = threadData as RawThreadRow;
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: normalizeCategory(row.category),
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isPinned: Boolean(row.is_pinned),
    isLocked: Boolean(row.is_locked),
    replies: ((repliesData as RawReplyRow[] | null) ?? []).map(mapReply),
  };
}

export async function createThread(input: {
  title: string;
  body: string;
  category: ForumCategory;
  authorId: string;
  authorName: string;
}): Promise<ForumThreadDetail> {
  const client = requireClient();
  const title = input.title.trim();
  const body = input.body.trim();

  if (title.length < LIMITS.TITLE_MIN || title.length > LIMITS.TITLE_MAX) {
    throw new ForumApiError(
      `Title must be between ${LIMITS.TITLE_MIN} and ${LIMITS.TITLE_MAX} characters.`
    );
  }
  if (body.length < LIMITS.BODY_MIN || body.length > LIMITS.BODY_MAX) {
    throw new ForumApiError(
      `Post text must be between ${LIMITS.BODY_MIN} and ${LIMITS.BODY_MAX} characters.`
    );
  }
  if (!isValidCategory(input.category)) {
    throw new ForumApiError('Please pick a valid category.');
  }

  const { data, error } = await client
    .from('threads')
    .insert({
      title,
      body,
      category: input.category,
      author_id: input.authorId,
      author_name: input.authorName.trim() || 'Member',
    })
    .select('id, title, body, category, author_id, author_name, created_at, updated_at')
    .single();

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
  const row = data as RawThreadRow;
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: normalizeCategory(row.category),
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isPinned: false,
    isLocked: false,
    replies: [],
  };
}

export async function updateThread(input: {
  id: string;
  authorId: string;
  title: string;
  body: string;
  category: ForumCategory;
}): Promise<{ title: string; body: string; category: ForumCategory; updatedAt: string }> {
  const client = requireClient();
  const title = input.title.trim();
  const body = input.body.trim();

  if (title.length < LIMITS.TITLE_MIN || title.length > LIMITS.TITLE_MAX) {
    throw new ForumApiError(
      `Title must be between ${LIMITS.TITLE_MIN} and ${LIMITS.TITLE_MAX} characters.`
    );
  }
  if (body.length < LIMITS.BODY_MIN || body.length > LIMITS.BODY_MAX) {
    throw new ForumApiError(
      `Post text must be between ${LIMITS.BODY_MIN} and ${LIMITS.BODY_MAX} characters.`
    );
  }
  if (!isValidCategory(input.category)) {
    throw new ForumApiError('Please pick a valid category.');
  }

  const updatedAt = new Date().toISOString();
  const { data, error } = await client
    .from('threads')
    .update({ title, body, category: input.category, updated_at: updatedAt })
    .eq('id', input.id)
    .eq('author_id', input.authorId)
    .select('title, body, category, updated_at')
    .single();

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
  return {
    title: data.title,
    body: data.body,
    category: normalizeCategory(data.category),
    updatedAt: data.updated_at,
  };
}

export async function updateThreadModeration(
  threadId: string,
  changes: { isPinned?: boolean; isLocked?: boolean }
): Promise<{ isPinned: boolean; isLocked: boolean }> {
  const client = requireClient();
  const patch: Record<string, boolean> = {};
  if (typeof changes.isPinned === 'boolean') patch.is_pinned = changes.isPinned;
  if (typeof changes.isLocked === 'boolean') patch.is_locked = changes.isLocked;

  const { data, error } = await client
    .from('threads')
    .update(patch)
    .eq('id', threadId)
    .select('is_pinned, is_locked')
    .single();

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
  return {
    isPinned: Boolean(data.is_pinned),
    isLocked: Boolean(data.is_locked),
  };
}

export async function deleteThread(
  threadId: string,
  authorId: string,
  isAdmin = false
): Promise<void> {
  const client = requireClient();
  let query = client.from('threads').delete().eq('id', threadId);
  if (!isAdmin) {
    query = query.eq('author_id', authorId);
  }
  const { error } = await query;

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
}

export async function createReply(input: {
  threadId: string;
  body: string;
  authorId: string;
  authorName: string;
}): Promise<ForumReply> {
  const client = requireClient();
  const body = input.body.trim();

  if (body.length < LIMITS.BODY_MIN || body.length > LIMITS.BODY_MAX) {
    throw new ForumApiError(
      `Reply must be between ${LIMITS.BODY_MIN} and ${LIMITS.BODY_MAX} characters.`
    );
  }

  const { data, error } = await client
    .from('replies')
    .insert({
      thread_id: input.threadId,
      body,
      author_id: input.authorId,
      author_name: input.authorName.trim() || 'Member',
    })
    .select('id, thread_id, body, author_id, author_name, created_at, updated_at')
    .single();

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
  return mapReply(data as RawReplyRow);
}

export async function updateReply(input: {
  id: string;
  authorId: string;
  body: string;
}): Promise<{ body: string; updatedAt: string }> {
  const client = requireClient();
  const body = input.body.trim();

  if (body.length < LIMITS.BODY_MIN || body.length > LIMITS.BODY_MAX) {
    throw new ForumApiError(
      `Reply must be between ${LIMITS.BODY_MIN} and ${LIMITS.BODY_MAX} characters.`
    );
  }

  const updatedAt = new Date().toISOString();
  const { data, error } = await client
    .from('replies')
    .update({ body, updated_at: updatedAt })
    .eq('id', input.id)
    .eq('author_id', input.authorId)
    .select('body, updated_at')
    .single();

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
  return {
    body: data.body,
    updatedAt: data.updated_at,
  };
}

export async function deleteReply(
  replyId: string,
  authorId: string,
  isAdmin = false
): Promise<void> {
  const client = requireClient();
  let query = client.from('replies').delete().eq('id', replyId);
  if (!isAdmin) {
    query = query.eq('author_id', authorId);
  }
  const { error } = await query;

  if (error) {
    throw new ForumApiError(formatSupabaseError(error), error.code);
  }
}

export async function fetchUserActivityCounts(
  authorId: string
): Promise<{ threadCount: number; replyCount: number }> {
  const client = requireClient();
  const [threadsRes, repliesRes] = await Promise.all([
    client.from('threads').select('id', { count: 'exact', head: true }).eq('author_id', authorId),
    client.from('replies').select('id', { count: 'exact', head: true }).eq('author_id', authorId),
  ]);

  if (threadsRes.error) {
    throw new ForumApiError(formatSupabaseError(threadsRes.error), threadsRes.error.code);
  }
  if (repliesRes.error) {
    throw new ForumApiError(formatSupabaseError(repliesRes.error), repliesRes.error.code);
  }

  return {
    threadCount: threadsRes.count ?? 0,
    replyCount: repliesRes.count ?? 0,
  };
}

export async function fetchUserPublicProfile(userId: string): Promise<UserPublicProfile | null> {
  const client = requireClient();

  const loadUserThreads = async () => {
    let { data, error } = await client
      .from('threads')
      .select(
        'id, title, body, category, author_id, author_name, created_at, updated_at, is_pinned, is_locked, replies(id, created_at, author_name)'
      )
      .eq('author_id', userId)
      .order('created_at', { ascending: false });

    if (isMissingColumnError(error)) {
      const fallback = await client
        .from('threads')
        .select(
          'id, title, body, category, author_id, author_name, created_at, updated_at, replies(id, created_at, author_name)'
        )
        .eq('author_id', userId)
        .order('created_at', { ascending: false });
      data = fallback.data as typeof data;
      error = fallback.error;
    }

    return { data, error };
  };

  const loadUserReplies = () =>
    client
      .from('replies')
      .select('id, thread_id, body, author_id, author_name, created_at, updated_at, threads(id, title)')
      .eq('author_id', userId)
      .order('created_at', { ascending: false });

  const [threadsRes, repliesRes] = await Promise.all([loadUserThreads(), loadUserReplies()]);

  if (threadsRes.error?.code === '22P02' || repliesRes.error?.code === '22P02') {
    return null;
  }
  if (threadsRes.error) {
    throw new ForumApiError(formatSupabaseError(threadsRes.error), threadsRes.error.code);
  }
  if (repliesRes.error) {
    throw new ForumApiError(formatSupabaseError(repliesRes.error), repliesRes.error.code);
  }

  const threads = ((threadsRes.data as RawThreadRow[] | null) ?? []).map(mapThreadSummary);
  const replies: UserPublicReply[] = ((repliesRes.data as RawReplyWithThreadRow[] | null) ?? []).map(
    (row) => {
      const embedded = Array.isArray(row.threads) ? row.threads[0] : row.threads;
      return {
        id: row.id,
        threadId: row.thread_id,
        threadTitle: embedded?.title?.trim() || 'View post',
        body: row.body,
        authorName: row.author_name,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    }
  );

  // Use the most recent author_name across posts and replies so name changes show up cleanly.
  const latestThread = threads[0];
  const latestReply = replies[0];
  let displayName = 'Member';
  if (latestThread && latestReply) {
    const threadTime = new Date(latestThread.createdAt).getTime();
    const replyTime = new Date(latestReply.createdAt).getTime();
    displayName = replyTime > threadTime ? latestReply.authorName : latestThread.authorName;
  } else if (latestThread) {
    displayName = latestThread.authorName;
  } else if (latestReply) {
    displayName = latestReply.authorName;
  }

  return {
    userId,
    displayName: displayName.trim() || 'Member',
    threads,
    replies,
    threadCount: threads.length,
    replyCount: replies.length,
  };
}

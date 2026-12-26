export const FORUM_CATEGORIES = ['Game Ideas'] as const;

export type ForumCategory = (typeof FORUM_CATEGORIES)[number];

export interface ForumThreadSummary {
  id: string;
  title: string;
  body: string;
  category: ForumCategory;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  replyCount: number;
  lastActivityAt: string;
  lastReplyAuthor: string | null;
  isPinned: boolean;
  isLocked: boolean;
}

export interface ForumReply {
  id: string;
  threadId: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ForumThreadDetail {
  id: string;
  title: string;
  body: string;
  category: ForumCategory;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  isPinned: boolean;
  isLocked: boolean;
  replies: ForumReply[];
}

export interface UserPublicReply {
  id: string;
  threadId: string;
  threadTitle: string;
  body: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPublicProfile {
  userId: string;
  displayName: string;
  threads: ForumThreadSummary[];
  replies: UserPublicReply[];
  threadCount: number;
  replyCount: number;
}

export type RouteView =
  | { page: 'board' }
  | { page: 'thread'; threadId: string }
  | { page: 'user'; userId: string }
  | { page: 'new' }
  | { page: 'game' }
  | { page: 'signin' }
  | { page: 'register' }
  | { page: 'reset' }
  | { page: 'account' };

export const LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 120,
  BODY_MIN: 2,
  BODY_MAX: 5000,
  USERNAME_MIN: 3,
  USERNAME_MAX: 24,
  PASSWORD_MIN: 6,
} as const;

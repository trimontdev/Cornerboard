import { FORUM_CATEGORIES, LIMITS, type ForumCategory } from '../types/forum';

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const time = date.getTime();
  if (Number.isNaN(time)) return '';

  const diffSeconds = Math.floor((Date.now() - time) / 1000);
  if (diffSeconds < 0) return formatShortDate(iso);
  if (diffSeconds < 60) return 'just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatShortDate(iso);
}

export function isEdited(createdAt: string, updatedAt: string): boolean {
  const created = new Date(createdAt).getTime();
  const updated = new Date(updatedAt).getTime();
  if (Number.isNaN(created) || Number.isNaN(updated)) return false;
  return updated - created > 5000;
}

export function isValidCategory(value: string): value is ForumCategory {
  return (FORUM_CATEGORIES as readonly string[]).includes(value);
}

export function normalizeCategory(value: unknown): ForumCategory {
  if (typeof value === 'string' && isValidCategory(value)) {
    return value;
  }
  return 'Game Ideas';
}

export function validateUsername(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < LIMITS.USERNAME_MIN) {
    return `Username must be at least ${LIMITS.USERNAME_MIN} characters.`;
  }
  if (trimmed.length > LIMITS.USERNAME_MAX) {
    return `Username must be ${LIMITS.USERNAME_MAX} characters or fewer.`;
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return 'Username can only contain letters, numbers, underscores, and hyphens.';
  }
  return null;
}

export function validateEmail(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return 'Please enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function buildQuoteBlock(authorName: string, body: string): string {
  const cleanLines = body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('>'))
    .slice(0, 3);

  const snippet = cleanLines.join(' ');
  const clipped = snippet.length > 220 ? `${snippet.slice(0, 217).trimEnd()}...` : snippet;
  if (!clipped) return '';
  return `> @${authorName}: ${clipped}\n\n`;
}

export function truncateExcerpt(body: string, maxLength = 120): string {
  const firstLine = body
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('>'));
  if (!firstLine) return '';
  if (firstLine.length <= maxLength) return firstLine;
  return `${firstLine.slice(0, maxLength - 3).trimEnd()}...`;
}

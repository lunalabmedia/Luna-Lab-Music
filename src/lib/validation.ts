import type { AudioFormat, RepeatMode } from '../types/music';

// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const BLUEPRINT_LIMITS = {
  id: { max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  displayName: { min: 1, max: 120 },
  email: { min: 3, max: 254 },
  photoURL: { max: 1000, pattern: /^https:\/\/.+$/ },
  serverUrl: { min: 8, max: 500, pattern: /^https?:\/\/.+$/ },
  serverName: { min: 1, max: 120 },
  username: { min: 1, max: 120 },
  subsonicSalt: { min: 6, max: 64, pattern: /^[a-zA-Z0-9_-]+$/ },
  subsonicToken: { min: 32, max: 64, pattern: /^[a-f0-9]+$/ },
  serverVersion: { max: 64 },
  title: { min: 1, max: 300 },
  pinTitle: { min: 1, max: 200 },
  artist: { max: 200 },
  album: { max: 200 },
  subtitle: { max: 200 },
  coverArt: { max: 128 },
  suffix: { max: 24 },
} as const;

export function sanitizeText(value: string | undefined | null, maxLength: number): string {
  const cleaned = (value ?? '').trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function sanitizeId(value: string | undefined | null, fallback = 'item'): string {
  const cleaned = (value ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, BLUEPRINT_LIMITS.id.max);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizePhotoUrl(value: string | undefined | null): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.length > BLUEPRINT_LIMITS.photoURL.max) return '';
  return BLUEPRINT_LIMITS.photoURL.pattern.test(trimmed) ? trimmed : '';
}

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function normalizeRepeatMode(value: unknown): RepeatMode {
  return value === 'all' || value === 'one' ? value : 'off';
}

export function normalizeAudioFormat(value: unknown): AudioFormat {
  return value === 'mp3' || value === 'opus' || value === 'aac' ? value : 'raw';
}

export function normalizeServerUrlInput(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function formatDuration(seconds?: number): string {
  if (!Number.isFinite(seconds) || (seconds ?? 0) <= 0) return '0:00';
  const total = Math.floor(seconds ?? 0);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatRelativeTime(value: unknown): string {
  if (!value) return 'Just now';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

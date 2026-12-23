import { auth } from './firebase';
import type {
  AudioFormat,
  NavidromeAlbum,
  NavidromeArtist,
  NavidromeLyrics,
  NavidromeOverview,
  NavidromePlaylist,
  NavidromeScanStatus,
  NavidromeSearchResults,
  NavidromeSessionInfo,
  NavidromeSong,
} from '../types/music';

export interface ActiveSession extends NavidromeSessionInfo {
  sessionId: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export class NavidromeApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new NavidromeApiError('Please sign in with MyLuLab first.', 401);
  }
  return user.getIdToken();
}

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    sessionId?: string | null;
  } = {}
): Promise<T> {
  const token = await getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (options.sessionId) {
    headers['X-Navidrome-Session'] = options.sessionId;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(apiUrl(path), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new NavidromeApiError(
      data?.error || `Request failed (${res.status}).`,
      res.status,
      data?.code
    );
  }

  return data as T;
}

export async function connectNavidrome(input: {
  serverName?: string;
  username: string;
  password: string;
}): Promise<ActiveSession> {
  return requestJson<ActiveSession>('/api/navidrome/connect', {
    method: 'POST',
    body: input,
  });
}

export async function disconnectNavidrome(sessionId: string): Promise<void> {
  try {
    await requestJson('/api/navidrome/disconnect', {
      method: 'POST',
      sessionId,
    });
  } catch {
    // Best-effort cleanup
  }
}

export function fetchOverview(sessionId: string): Promise<NavidromeOverview> {
  return requestJson<NavidromeOverview>('/api/navidrome/overview', { sessionId });
}

export function fetchAlbums(
  sessionId: string,
  params: { type?: string; size?: number; offset?: number; genre?: string } = {}
): Promise<{ albums: NavidromeAlbum[] }> {
  const qs = new URLSearchParams();
  if (params.type) qs.set('type', params.type);
  if (params.size) qs.set('size', String(params.size));
  if (params.offset) qs.set('offset', String(params.offset));
  if (params.genre) qs.set('genre', params.genre);
  return requestJson<{ albums: NavidromeAlbum[] }>(`/api/navidrome/albums?${qs.toString()}`, {
    sessionId,
  });
}

export function fetchAlbum(sessionId: string, id: string): Promise<{ album: NavidromeAlbum }> {
  return requestJson<{ album: NavidromeAlbum }>(
    `/api/navidrome/album/${encodeURIComponent(id)}`,
    { sessionId }
  );
}

export function fetchArtists(sessionId: string): Promise<{ artists: NavidromeArtist[] }> {
  return requestJson<{ artists: NavidromeArtist[] }>('/api/navidrome/artists', { sessionId });
}

export function fetchArtist(sessionId: string, id: string): Promise<{ artist: NavidromeArtist }> {
  return requestJson<{ artist: NavidromeArtist }>(
    `/api/navidrome/artist/${encodeURIComponent(id)}`,
    { sessionId }
  );
}

export function fetchPlaylists(sessionId: string): Promise<{ playlists: NavidromePlaylist[] }> {
  return requestJson<{ playlists: NavidromePlaylist[] }>('/api/navidrome/playlists', { sessionId });
}

export function fetchPlaylist(
  sessionId: string,
  id: string
): Promise<{ playlist: NavidromePlaylist }> {
  return requestJson<{ playlist: NavidromePlaylist }>(
    `/api/navidrome/playlist/${encodeURIComponent(id)}`,
    { sessionId }
  );
}

export function createPlaylist(
  sessionId: string,
  name: string,
  songIds?: string[]
): Promise<{ playlist: NavidromePlaylist | null }> {
  return requestJson<{ playlist: NavidromePlaylist | null }>('/api/navidrome/playlists', {
    method: 'POST',
    sessionId,
    body: { name, songIds },
  });
}

export function updatePlaylist(
  sessionId: string,
  id: string,
  updates: {
    name?: string;
    comment?: string;
    songIdsToAdd?: string[];
    songIndexesToRemove?: number[];
  }
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/navidrome/playlist/${encodeURIComponent(id)}`, {
    method: 'PUT',
    sessionId,
    body: updates,
  });
}

export function deletePlaylist(sessionId: string, id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/navidrome/playlist/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    sessionId,
  });
}

export function fetchStarred(
  sessionId: string
): Promise<{ artists: NavidromeArtist[]; albums: NavidromeAlbum[]; songs: NavidromeSong[] }> {
  return requestJson<{ artists: NavidromeArtist[]; albums: NavidromeAlbum[]; songs: NavidromeSong[] }>(
    '/api/navidrome/starred',
    { sessionId }
  );
}

export function toggleStar(
  sessionId: string,
  id: string,
  type: 'song' | 'album' | 'artist',
  starred: boolean
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/navidrome/star', {
    method: 'POST',
    sessionId,
    body: { id, type, starred },
  });
}

export function searchLibrary(
  sessionId: string,
  query: string
): Promise<NavidromeSearchResults> {
  return requestJson<NavidromeSearchResults>(
    `/api/navidrome/search?q=${encodeURIComponent(query)}`,
    { sessionId }
  );
}

export function scrobbleTrack(
  sessionId: string,
  id: string,
  submission = true
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/navidrome/scrobble', {
    method: 'POST',
    sessionId,
    body: { id, submission },
  });
}

export function startLibraryScan(
  sessionId: string
): Promise<{ scanStatus: NavidromeScanStatus }> {
  return requestJson<{ scanStatus: NavidromeScanStatus }>('/api/navidrome/scan', {
    method: 'POST',
    sessionId,
  });
}

export function fetchLyrics(
  sessionId: string,
  song: { id: string; artist: string; title: string }
): Promise<{ lyrics: NavidromeLyrics | null }> {
  const qs = new URLSearchParams({
    id: song.id,
    artist: song.artist,
    title: song.title,
  });
  return requestJson<{ lyrics: NavidromeLyrics | null }>(`/api/navidrome/lyrics?${qs.toString()}`, {
    sessionId,
  });
}

export function buildCoverUrl(
  coverArtId: string | undefined,
  streamTicket: string | undefined,
  size = 500
): string | null {
  if (!coverArtId || !streamTicket) return null;
  return apiUrl(
    `/api/navidrome/cover/${encodeURIComponent(coverArtId)}?size=${size}&ticket=${encodeURIComponent(
      streamTicket
    )}`
  );
}

export function buildStreamUrl(
  songId: string,
  streamTicket: string,
  opts: { format: AudioFormat; maxBitRate: number }
): string {
  const qs = new URLSearchParams({
    ticket: streamTicket,
    format: opts.format,
  });
  if (opts.format !== 'raw' && opts.maxBitRate > 0) {
    qs.set('maxBitRate', String(opts.maxBitRate));
  }
  return apiUrl(`/api/navidrome/stream/${encodeURIComponent(songId)}?${qs.toString()}`);
}

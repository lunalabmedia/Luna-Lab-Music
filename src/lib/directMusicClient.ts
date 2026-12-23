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

const LUNA_MUSIC_HOST = 'music.lunalabmedia.dpdns.org';
const LUNA_MUSIC_URL = `https://${LUNA_MUSIC_HOST}`;
const API_VERSION = '1.16.1';
const CLIENT_NAME = 'LunaLabMusic';
const DIRECT_PREFIX = 'direct:';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24;

interface DirectSession {
  id: string;
  serverUrl: string;
  serverName: string;
  username: string;
  salt: string;
  token: string;
  serverVersion: string;
  openSubsonic: boolean;
  lastUsedAt: number;
}

const directSessions = new Map<string, DirectSession>();

export function isDirectSession(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(DIRECT_PREFIX);
}

// Compact RFC 1321 MD5 (UTF-8 safe) for salted auth token generation
function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 8) >> 6) + 1;
  const words = new Int32Array(padLen * 16);

  for (let i = 0; i < bytes.length; i++) {
    words[i >> 2] |= bytes[i] << ((i % 4) * 8);
  }
  words[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8);
  words[padLen * 16 - 2] = bitLen >>> 0;
  words[padLen * 16 - 1] = Math.floor(bitLen / 0x100000000) >>> 0;

  let a = 0x67452301;
  let b = 0xefcdab89;
  let c = 0x98badcfe;
  let d = 0x10325476;

  const add = (x: number, y: number) => (x + y) | 0;
  const rol = (x: number, n: number) => (x << n) | (x >>> (32 - n));
  const cmn = (q: number, x: number, y: number, w: number, s: number, t: number) =>
    add(rol(add(add(x, q), add(w, t)), s), y);
  const ff = (x: number, y: number, z: number, w: number, v: number, s: number, t: number) =>
    cmn((y & z) | (~y & w), x, y, v, s, t);
  const gg = (x: number, y: number, z: number, w: number, v: number, s: number, t: number) =>
    cmn((y & w) | (z & ~w), x, y, v, s, t);
  const hh = (x: number, y: number, z: number, w: number, v: number, s: number, t: number) =>
    cmn(y ^ z ^ w, x, y, v, s, t);
  const ii = (x: number, y: number, z: number, w: number, v: number, s: number, t: number) =>
    cmn(z ^ (y | ~w), x, y, v, s, t);

  for (let i = 0; i < words.length; i += 16) {
    const oa = a;
    const ob = b;
    const oc = c;
    const od = d;

    a = ff(a, b, c, d, words[i + 0], 7, -680876936);
    d = ff(d, a, b, c, words[i + 1], 12, -389564586);
    c = ff(c, d, a, b, words[i + 2], 17, 606105819);
    b = ff(b, c, d, a, words[i + 3], 22, -1044525330);
    a = ff(a, b, c, d, words[i + 4], 7, -176418897);
    d = ff(d, a, b, c, words[i + 5], 12, 1200080426);
    c = ff(c, d, a, b, words[i + 6], 17, -1473231341);
    b = ff(b, c, d, a, words[i + 7], 22, -45705983);
    a = ff(a, b, c, d, words[i + 8], 7, 1770035416);
    d = ff(d, a, b, c, words[i + 9], 12, -1958414417);
    c = ff(c, d, a, b, words[i + 10], 17, -42063);
    b = ff(b, c, d, a, words[i + 11], 22, -1990404162);
    a = ff(a, b, c, d, words[i + 12], 7, 1804603682);
    d = ff(d, a, b, c, words[i + 13], 12, -40341101);
    c = ff(c, d, a, b, words[i + 14], 17, -1502002290);
    b = ff(b, c, d, a, words[i + 15], 22, 1236535329);

    a = gg(a, b, c, d, words[i + 1], 5, -165796510);
    d = gg(d, a, b, c, words[i + 6], 9, -1069501632);
    c = gg(c, d, a, b, words[i + 11], 14, 643717713);
    b = gg(b, c, d, a, words[i + 0], 20, -373897302);
    a = gg(a, b, c, d, words[i + 5], 5, -701558691);
    d = gg(d, a, b, c, words[i + 10], 9, 38016083);
    c = gg(c, d, a, b, words[i + 15], 14, -660478335);
    b = gg(b, c, d, a, words[i + 4], 20, -405537848);
    a = gg(a, b, c, d, words[i + 9], 5, 568446438);
    d = gg(d, a, b, c, words[i + 14], 9, -1019803690);
    c = gg(c, d, a, b, words[i + 3], 14, -187363961);
    b = gg(b, c, d, a, words[i + 8], 20, 1163531501);
    a = gg(a, b, c, d, words[i + 13], 5, -1444681467);
    d = gg(d, a, b, c, words[i + 2], 9, -51403784);
    c = gg(c, d, a, b, words[i + 7], 14, 1735328473);
    b = gg(b, c, d, a, words[i + 12], 20, -1926607734);

    a = hh(a, b, c, d, words[i + 5], 4, -378558);
    d = hh(d, a, b, c, words[i + 8], 11, -2022574463);
    c = hh(c, d, a, b, words[i + 11], 16, 1839030562);
    b = hh(b, c, d, a, words[i + 14], 23, -35309556);
    a = hh(a, b, c, d, words[i + 1], 4, -1530992060);
    d = hh(d, a, b, c, words[i + 4], 11, 1272893353);
    c = hh(c, d, a, b, words[i + 7], 16, -155497632);
    b = hh(b, c, d, a, words[i + 10], 23, -1094730640);
    a = hh(a, b, c, d, words[i + 13], 4, 681279174);
    d = hh(d, a, b, c, words[i + 0], 11, -358537222);
    c = hh(c, d, a, b, words[i + 3], 16, -722521979);
    b = hh(b, c, d, a, words[i + 6], 23, 76029189);
    a = hh(a, b, c, d, words[i + 9], 4, -640364487);
    d = hh(d, a, b, c, words[i + 12], 11, -421815835);
    c = hh(c, d, a, b, words[i + 15], 16, 530742520);
    b = hh(b, c, d, a, words[i + 2], 23, -995338651);

    a = ii(a, b, c, d, words[i + 0], 6, -198630844);
    d = ii(d, a, b, c, words[i + 7], 10, 1126891415);
    c = ii(c, d, a, b, words[i + 14], 15, -1416354905);
    b = ii(b, c, d, a, words[i + 5], 21, -57434055);
    a = ii(a, b, c, d, words[i + 12], 6, 1700485571);
    d = ii(d, a, b, c, words[i + 3], 10, -1894986606);
    c = ii(c, d, a, b, words[i + 10], 15, -1051523);
    b = ii(b, c, d, a, words[i + 1], 21, -2054922799);
    a = ii(a, b, c, d, words[i + 8], 6, 1873313359);
    d = ii(d, a, b, c, words[i + 15], 10, -30611744);
    c = ii(c, d, a, b, words[i + 6], 15, -1560198380);
    b = ii(b, c, d, a, words[i + 13], 21, 1309151649);
    a = ii(a, b, c, d, words[i + 4], 6, -145523070);
    d = ii(d, a, b, c, words[i + 11], 10, -1120210379);
    c = ii(c, d, a, b, words[i + 2], 15, 718787259);
    b = ii(b, c, d, a, words[i + 9], 21, -343485551);

    a = add(a, oa);
    b = add(b, ob);
    c = add(c, oc);
    d = add(d, od);
  }

  return [a, b, c, d]
    .map((word) => {
      let out = '';
      for (let i = 0; i < 4; i++) {
        out += ((word >>> (i * 8)) & 0xff).toString(16).padStart(2, '0');
      }
      return out;
    })
    .join('');
}

function randomHex(byteCount = 12): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getSession(sessionId: string): DirectSession {
  const session = directSessions.get(sessionId);
  if (!session || Date.now() - session.lastUsedAt > SESSION_TTL_MS) {
    directSessions.delete(sessionId);
    throw new Error('Music session expired. Please reconnect your library.');
  }
  session.lastUsedAt = Date.now();
  return session;
}

function buildRestUrl(
  session: Pick<DirectSession, 'username' | 'salt' | 'token'>,
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
  jsonFormat = true,
  extraMultiParams?: Array<[string, string]>
): URL {
  const url = new URL(`/rest/${endpoint}.view`, LUNA_MUSIC_URL);
  url.searchParams.set('u', session.username);
  url.searchParams.set('t', session.token);
  url.searchParams.set('s', session.salt);
  url.searchParams.set('v', API_VERSION);
  url.searchParams.set('c', CLIENT_NAME);
  if (jsonFormat) url.searchParams.set('f', 'json');
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  if (extraMultiParams) {
    for (const [k, v] of extraMultiParams) {
      url.searchParams.append(k, v);
    }
  }
  return url;
}

async function callMusicApi<T>(
  session: Pick<DirectSession, 'username' | 'salt' | 'token'>,
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
  extraMultiParams?: Array<[string, string]>
): Promise<T & { serverVersion?: string; openSubsonic?: boolean }> {
  const targetUrl = buildRestUrl(session, endpoint, params, true, extraMultiParams);
  let res: Response;
  try {
    res = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Unable to reach Luna Lab Music right now. Please try again in a moment.');
  }
  if (!res.ok) {
    throw new Error(`Music library responded with HTTP ${res.status}.`);
  }
  const envelope = (await res.json()) as {
    'subsonic-response'?: T & {
      status?: string;
      serverVersion?: string;
      openSubsonic?: boolean;
      error?: { message?: string };
    };
  };
  const body = envelope?.['subsonic-response'];
  if (!body) {
    throw new Error('Unexpected response from Luna Lab Music.');
  }
  if (body.status !== 'ok') {
    throw new Error(body.error?.message || 'Unable to sign in to your music library.');
  }
  return body;
}

function normalizeSong(raw: Record<string, unknown>): NavidromeSong {
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? 'Untitled Track'),
    artist: String(raw.artist ?? 'Unknown Artist'),
    artistId: raw.artistId ? String(raw.artistId) : undefined,
    album: String(raw.album ?? 'Unknown Album'),
    albumId: raw.albumId ? String(raw.albumId) : undefined,
    track: typeof raw.track === 'number' ? raw.track : undefined,
    discNumber: typeof raw.discNumber === 'number' ? raw.discNumber : undefined,
    year: typeof raw.year === 'number' ? raw.year : undefined,
    genre: raw.genre ? String(raw.genre) : undefined,
    coverArt: raw.coverArt ? String(raw.coverArt) : undefined,
    duration: typeof raw.duration === 'number' ? raw.duration : 0,
    bitRate: typeof raw.bitRate === 'number' ? raw.bitRate : undefined,
    suffix: raw.suffix ? String(raw.suffix) : undefined,
    contentType: raw.contentType ? String(raw.contentType) : undefined,
    size: typeof raw.size === 'number' ? raw.size : undefined,
    playCount: typeof raw.playCount === 'number' ? raw.playCount : undefined,
    starred: raw.starred ? String(raw.starred) : undefined,
    samplingRate: typeof raw.samplingRate === 'number' ? raw.samplingRate : undefined,
    bitDepth: typeof raw.bitDepth === 'number' ? raw.bitDepth : undefined,
  };
}

function normalizeAlbum(raw: Record<string, unknown>): NavidromeAlbum {
  const songsRaw = Array.isArray(raw.song) ? raw.song : [];
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? raw.title ?? 'Untitled Album'),
    artist: String(raw.artist ?? 'Unknown Artist'),
    artistId: raw.artistId ? String(raw.artistId) : undefined,
    coverArt: raw.coverArt ? String(raw.coverArt) : undefined,
    songCount: typeof raw.songCount === 'number' ? raw.songCount : songsRaw.length,
    duration: typeof raw.duration === 'number' ? raw.duration : 0,
    playCount: typeof raw.playCount === 'number' ? raw.playCount : undefined,
    year: typeof raw.year === 'number' ? raw.year : undefined,
    genre: raw.genre ? String(raw.genre) : undefined,
    starred: raw.starred ? String(raw.starred) : undefined,
    created: raw.created ? String(raw.created) : undefined,
    songs: songsRaw.length
      ? songsRaw.map((s) => normalizeSong(s as Record<string, unknown>))
      : undefined,
  };
}

function normalizeArtist(raw: Record<string, unknown>): NavidromeArtist {
  const albumsRaw = Array.isArray(raw.album) ? raw.album : [];
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? 'Unknown Artist'),
    coverArt: raw.coverArt ? String(raw.coverArt) : undefined,
    albumCount: typeof raw.albumCount === 'number' ? raw.albumCount : albumsRaw.length,
    starred: raw.starred ? String(raw.starred) : undefined,
    albums: albumsRaw.length
      ? albumsRaw.map((a) => normalizeAlbum(a as Record<string, unknown>))
      : undefined,
  };
}

function normalizePlaylist(raw: Record<string, unknown>): NavidromePlaylist {
  const entriesRaw = Array.isArray(raw.entry) ? raw.entry : [];
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? 'Untitled Playlist'),
    comment: raw.comment ? String(raw.comment) : undefined,
    owner: raw.owner ? String(raw.owner) : undefined,
    public: typeof raw.public === 'boolean' ? raw.public : undefined,
    songCount: typeof raw.songCount === 'number' ? raw.songCount : entriesRaw.length,
    duration: typeof raw.duration === 'number' ? raw.duration : 0,
    created: raw.created ? String(raw.created) : undefined,
    changed: raw.changed ? String(raw.changed) : undefined,
    coverArt: raw.coverArt ? String(raw.coverArt) : undefined,
    entry: entriesRaw.length
      ? entriesRaw.map((e) => normalizeSong(e as Record<string, unknown>))
      : undefined,
  };
}

export async function directConnect(input: {
  serverName?: string;
  username: string;
  password: string;
}): Promise<NavidromeSessionInfo & { sessionId: string }> {
  const username = input.username.trim();
  const salt = randomHex(12);
  const token = md5Hex(input.password + salt);
  const ping = await callMusicApi<Record<string, unknown>>(
    { username, salt, token },
    'ping'
  );

  const id = `${DIRECT_PREFIX}${randomHex(16)}`;
  const session: DirectSession = {
    id,
    serverUrl: LUNA_MUSIC_URL,
    serverName: input.serverName?.trim() || 'Music Library',
    username,
    salt,
    token,
    serverVersion: String(ping.serverVersion || '1.0'),
    openSubsonic: Boolean(ping.openSubsonic),
    lastUsedAt: Date.now(),
  };
  directSessions.set(id, session);

  return {
    sessionId: id,
    streamTicket: id,
    serverUrl: session.serverUrl,
    serverName: session.serverName,
    username: session.username,
    serverVersion: session.serverVersion,
    openSubsonic: session.openSubsonic,
  };
}

export function directDisconnect(sessionId: string): void {
  directSessions.delete(sessionId);
}

export async function directOverview(sessionId: string): Promise<NavidromeOverview> {
  const session = getSession(sessionId);
  const [newestRes, frequentRes, recentRes, randomRes, starredRes, playlistsRes, genresRes, scanRes] =
    await Promise.all([
      callMusicApi<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
        type: 'newest',
        size: 16,
      }),
      callMusicApi<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
        type: 'frequent',
        size: 12,
      }),
      callMusicApi<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
        type: 'recent',
        size: 12,
      }),
      callMusicApi<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
        type: 'random',
        size: 12,
      }),
      callMusicApi<{
        starred2?: { album?: Record<string, unknown>[]; song?: Record<string, unknown>[] };
      }>(session, 'getStarred2'),
      callMusicApi<{ playlists?: { playlist?: Record<string, unknown>[] } }>(session, 'getPlaylists'),
      callMusicApi<{ genres?: { genre?: Record<string, unknown>[] } }>(session, 'getGenres').catch(
        () => ({ genres: { genre: [] } })
      ),
      callMusicApi<{
        scanStatus?: { scanning?: boolean; count?: number; folderCount?: number; lastScan?: string };
      }>(session, 'getScanStatus').catch(
        (): { scanStatus?: { scanning?: boolean; count?: number; folderCount?: number; lastScan?: string } } => ({
          scanStatus: { scanning: false, count: 0 },
        })
      ),
    ]);

  const scan = scanRes.scanStatus;
  return {
    newest: (newestRes.albumList2?.album ?? []).map(normalizeAlbum),
    frequent: (frequentRes.albumList2?.album ?? []).map(normalizeAlbum),
    recent: (recentRes.albumList2?.album ?? []).map(normalizeAlbum),
    random: (randomRes.albumList2?.album ?? []).map(normalizeAlbum),
    starredAlbums: (starredRes.starred2?.album ?? []).map(normalizeAlbum),
    starredSongs: (starredRes.starred2?.song ?? []).map(normalizeSong),
    playlists: (playlistsRes.playlists?.playlist ?? []).map(normalizePlaylist),
    genres: (genresRes.genres?.genre ?? []).map((g) => ({
      value: String(g.value ?? ''),
      songCount: typeof g.songCount === 'number' ? g.songCount : 0,
      albumCount: typeof g.albumCount === 'number' ? g.albumCount : 0,
    })),
    scanStatus: {
      scanning: Boolean(scan?.scanning),
      count: typeof scan?.count === 'number' ? scan.count : 0,
      folderCount: typeof scan?.folderCount === 'number' ? scan.folderCount : undefined,
      lastScan: scan?.lastScan ? String(scan.lastScan) : undefined,
    },
  };
}

export async function directAlbums(
  sessionId: string,
  params: { type?: string; size?: number; offset?: number; genre?: string } = {}
): Promise<{ albums: NavidromeAlbum[] }> {
  const session = getSession(sessionId);
  const type = params.genre ? 'byGenre' : params.type || 'alphabeticalByName';
  const data = await callMusicApi<{ albumList2?: { album?: Record<string, unknown>[] } }>(
    session,
    'getAlbumList2',
    {
      type,
      size: params.size ?? 48,
      offset: params.offset ?? 0,
      genre: params.genre,
    }
  );
  return { albums: (data.albumList2?.album ?? []).map(normalizeAlbum) };
}

export async function directAlbum(sessionId: string, id: string): Promise<{ album: NavidromeAlbum }> {
  const session = getSession(sessionId);
  const data = await callMusicApi<{ album?: Record<string, unknown> }>(session, 'getAlbum', { id });
  if (!data.album) throw new Error('Album not found.');
  return { album: normalizeAlbum(data.album) };
}

export async function directArtists(sessionId: string): Promise<{ artists: NavidromeArtist[] }> {
  const session = getSession(sessionId);
  const data = await callMusicApi<{
    artists?: { index?: Array<{ artist?: Record<string, unknown>[] }> };
  }>(session, 'getArtists');
  const artists = (data.artists?.index ?? []).flatMap((idx) =>
    (idx.artist ?? []).map(normalizeArtist)
  );
  return { artists };
}

export async function directArtist(
  sessionId: string,
  id: string
): Promise<{ artist: NavidromeArtist }> {
  const session = getSession(sessionId);
  const artistData = await callMusicApi<{ artist?: Record<string, unknown> }>(session, 'getArtist', {
    id,
  });
  if (!artistData.artist) throw new Error('Artist not found.');
  const artist = normalizeArtist(artistData.artist);

  const [infoRes, topRes] = await Promise.all([
    callMusicApi<{ artistInfo2?: { biography?: string } }>(session, 'getArtistInfo2', { id }).catch(
      () => null
    ),
    callMusicApi<{ topSongs?: { song?: Record<string, unknown>[] } }>(session, 'getTopSongs', {
      artist: artist.name,
      count: 10,
    }).catch(() => null),
  ]);

  const rawBio = infoRes?.artistInfo2?.biography;
  const cleanBio = rawBio ? rawBio.replace(/<[^>]+>/g, '').trim() : undefined;

  return {
    artist: {
      ...artist,
      biography: cleanBio || undefined,
      topSongs: (topRes?.topSongs?.song ?? []).map(normalizeSong),
    },
  };
}

export async function directPlaylists(
  sessionId: string
): Promise<{ playlists: NavidromePlaylist[] }> {
  const session = getSession(sessionId);
  const data = await callMusicApi<{ playlists?: { playlist?: Record<string, unknown>[] } }>(
    session,
    'getPlaylists'
  );
  return { playlists: (data.playlists?.playlist ?? []).map(normalizePlaylist) };
}

export async function directPlaylist(
  sessionId: string,
  id: string
): Promise<{ playlist: NavidromePlaylist }> {
  const session = getSession(sessionId);
  const data = await callMusicApi<{ playlist?: Record<string, unknown> }>(session, 'getPlaylist', {
    id,
  });
  if (!data.playlist) throw new Error('Playlist not found.');
  return { playlist: normalizePlaylist(data.playlist) };
}

export async function directCreatePlaylist(
  sessionId: string,
  name: string,
  songIds?: string[]
): Promise<{ playlist: NavidromePlaylist | null }> {
  const session = getSession(sessionId);
  const multi: Array<[string, string]> = (songIds ?? []).map((id) => ['songId', id]);
  const data = await callMusicApi<{ playlist?: Record<string, unknown> }>(
    session,
    'createPlaylist',
    { name },
    multi
  );
  return { playlist: data.playlist ? normalizePlaylist(data.playlist) : null };
}

export async function directUpdatePlaylist(
  sessionId: string,
  id: string,
  updates: {
    name?: string;
    comment?: string;
    songIdsToAdd?: string[];
    songIndexesToRemove?: number[];
  }
): Promise<{ ok: boolean }> {
  const session = getSession(sessionId);
  const multi: Array<[string, string]> = [];
  for (const songId of updates.songIdsToAdd ?? []) multi.push(['songIdToAdd', songId]);
  for (const idx of updates.songIndexesToRemove ?? []) {
    multi.push(['songIndexToRemove', String(idx)]);
  }
  await callMusicApi(
    session,
    'updatePlaylist',
    { playlistId: id, name: updates.name, comment: updates.comment },
    multi
  );
  return { ok: true };
}

export async function directDeletePlaylist(
  sessionId: string,
  id: string
): Promise<{ ok: boolean }> {
  const session = getSession(sessionId);
  await callMusicApi(session, 'deletePlaylist', { id });
  return { ok: true };
}

export async function directStarred(
  sessionId: string
): Promise<{ artists: NavidromeArtist[]; albums: NavidromeAlbum[]; songs: NavidromeSong[] }> {
  const session = getSession(sessionId);
  const data = await callMusicApi<{
    starred2?: {
      artist?: Record<string, unknown>[];
      album?: Record<string, unknown>[];
      song?: Record<string, unknown>[];
    };
  }>(session, 'getStarred2');
  return {
    artists: (data.starred2?.artist ?? []).map(normalizeArtist),
    albums: (data.starred2?.album ?? []).map(normalizeAlbum),
    songs: (data.starred2?.song ?? []).map(normalizeSong),
  };
}

export async function directToggleStar(
  sessionId: string,
  id: string,
  type: 'song' | 'album' | 'artist',
  starred: boolean
): Promise<{ ok: boolean }> {
  const session = getSession(sessionId);
  const endpoint = starred ? 'star' : 'unstar';
  const paramKey = type === 'album' ? 'albumId' : type === 'artist' ? 'artistId' : 'id';
  await callMusicApi(session, endpoint, { [paramKey]: id });
  return { ok: true };
}

export async function directSearch(
  sessionId: string,
  query: string
): Promise<NavidromeSearchResults> {
  const session = getSession(sessionId);
  const trimmed = query.trim();
  if (!trimmed) return { artists: [], albums: [], songs: [] };
  const data = await callMusicApi<{
    searchResult3?: {
      artist?: Record<string, unknown>[];
      album?: Record<string, unknown>[];
      song?: Record<string, unknown>[];
    };
  }>(session, 'search3', { query: trimmed, artistCount: 10, albumCount: 16, songCount: 40 });
  return {
    artists: (data.searchResult3?.artist ?? []).map(normalizeArtist),
    albums: (data.searchResult3?.album ?? []).map(normalizeAlbum),
    songs: (data.searchResult3?.song ?? []).map(normalizeSong),
  };
}

export async function directScrobble(
  sessionId: string,
  id: string,
  submission = true
): Promise<{ ok: boolean }> {
  const session = getSession(sessionId);
  await callMusicApi(session, 'scrobble', { id, submission: String(submission), time: Date.now() });
  return { ok: true };
}

export async function directStartScan(
  sessionId: string
): Promise<{ scanStatus: NavidromeScanStatus }> {
  const session = getSession(sessionId);
  const data = await callMusicApi<{
    scanStatus?: { scanning?: boolean; count?: number; folderCount?: number };
  }>(session, 'startScan');
  return {
    scanStatus: {
      scanning: Boolean(data.scanStatus?.scanning),
      count: typeof data.scanStatus?.count === 'number' ? data.scanStatus.count : 0,
      folderCount:
        typeof data.scanStatus?.folderCount === 'number'
          ? data.scanStatus.folderCount
          : undefined,
    },
  };
}

export async function directLyrics(
  sessionId: string,
  song: { id: string; artist: string; title: string }
): Promise<{ lyrics: NavidromeLyrics | null }> {
  const session = getSession(sessionId);
  if (song.id) {
    const openRes = await callMusicApi<{
      lyricsList?: {
        structuredLyrics?: Array<{
          displayArtist?: string;
          displayTitle?: string;
          synced?: boolean;
          line?: Array<{ start?: number; value?: string }>;
        }>;
      };
    }>(session, 'getLyricsBySongId', { id: song.id }).catch(() => null);

    const first = openRes?.lyricsList?.structuredLyrics?.[0];
    if (first?.line?.length) {
      const syncedLines = first.synced
        ? first.line
            .filter((l) => typeof l.start === 'number')
            .map((l) => ({ startMs: l.start!, value: String(l.value ?? '') }))
        : undefined;
      return {
        lyrics: {
          artist: first.displayArtist || song.artist,
          title: first.displayTitle || song.title,
          text: first.line.map((l) => String(l.value ?? '')).join('\n'),
          syncedLines,
        },
      };
    }
  }

  if (song.artist || song.title) {
    const classicRes = await callMusicApi<{
      lyrics?: { artist?: string; title?: string; value?: string };
    }>(session, 'getLyrics', { artist: song.artist, title: song.title }).catch(() => null);
    if (classicRes?.lyrics?.value) {
      return {
        lyrics: {
          artist: classicRes.lyrics.artist || song.artist,
          title: classicRes.lyrics.title || song.title,
          text: classicRes.lyrics.value,
        },
      };
    }
  }

  return { lyrics: null };
}

export function directCoverUrl(
  coverArtId: string,
  sessionId: string,
  size = 500
): string | null {
  const session = directSessions.get(sessionId);
  if (!session) return null;
  return buildRestUrl(session, 'getCoverArt', { id: coverArtId, size }, false).toString();
}

export function directStreamUrl(
  songId: string,
  sessionId: string,
  opts: { format: AudioFormat; maxBitRate: number }
): string {
  const session = directSessions.get(sessionId);
  if (!session) return '';
  const params: Record<string, string | number | undefined> = {
    id: songId,
    format: opts.format,
  };
  if (opts.format !== 'raw' && opts.maxBitRate > 0) {
    params.maxBitRate = opts.maxBitRate;
  }
  return buildRestUrl(session, 'stream', params, false).toString();
}

import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  projectId: string;
};

if (!firebaseConfig.projectId || firebaseConfig.projectId === 'remixed-project-id') {
  throw new Error('Firebase project configuration is missing or still uses placeholder values.');
}

// Verifying ID tokens with verifyIdToken() requires no IAM role and only projectId.
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const TICKET_SECRET = process.env.STREAM_TICKET_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const TICKET_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const MAX_SESSIONS = 1000;
const SUBSONIC_VERSION = '1.16.1';
const SUBSONIC_CLIENT = 'LunaLabMusic';
const LUNA_MUSIC_HOST = 'music.lunalabmedia.dpdns.org';
const LUNA_MUSIC_URL = `https://${LUNA_MUSIC_HOST}`;

interface NavidromeSession {
  uid: string;
  sessionId: string;
  serverUrl: string;
  serverName: string;
  username: string;
  subsonicSalt: string;
  subsonicToken: string;
  serverVersion: string;
  openSubsonic: boolean;
  createdAt: number;
  lastUsedAt: number;
}

interface AuthedRequest extends Request {
  firebaseUid?: string;
  firebaseEmail?: string;
}

const sessions = new Map<string, NavidromeSession>();

function sessionKey(uid: string, sid: string): string {
  return `${uid}:${sid}`;
}

function pruneSessions(): void {
  const now = Date.now();
  for (const [key, session] of sessions.entries()) {
    if (now - session.lastUsedAt > SESSION_TTL_MS) {
      sessions.delete(key);
    }
  }
  if (sessions.size > MAX_SESSIONS) {
    const sorted = [...sessions.entries()].sort((a, b) => a[1].lastUsedAt - b[1].lastUsedAt);
    const removeCount = sessions.size - MAX_SESSIONS;
    for (let i = 0; i < removeCount; i++) {
      sessions.delete(sorted[i][0]);
    }
  }
}

function createStreamTicket(uid: string, sid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, sid, exp: Date.now() + TICKET_TTL_MS }),
    'utf-8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', TICKET_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifyStreamTicket(ticket: string): { uid: string; sid: string } | null {
  if (typeof ticket !== 'string' || !ticket.includes('.')) return null;
  const parts = ticket.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', TICKET_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid?: unknown;
      sid?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.sid !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, sid: parsed.sid };
  } catch {
    return null;
  }
}

function isBlockedIpv4(ip: string): boolean {
  const octets = ip.split('.').map((n) => Number.parseInt(n, 10));
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().trim();
  const version = net.isIP(ip);
  if (version === 4) {
    return isBlockedIpv4(ip);
  }
  if (version === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      return isBlockedIpv4(ip.slice(7));
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // multicast
    return false;
  }
  return true;
}

async function assertAllowedMusicServer(): Promise<string> {
  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(LUNA_MUSIC_HOST, { all: true, verbatim: true });
  } catch {
    throw new Error('Luna Lab Music is temporarily unreachable. Please try again shortly.');
  }
  if (!records.length || records.some((r) => isBlockedIp(r.address))) {
    throw new Error('Luna Lab Music service endpoint could not be verified.');
  }
  return LUNA_MUSIC_URL;
}

function buildSubsonicUrl(
  baseUrl: string,
  endpoint: string,
  username: string,
  token: string,
  salt: string,
  params: Record<string, string | number | undefined> = {},
  formatJson = true
): URL {
  const url = new URL(`${baseUrl}/rest/${endpoint}.view`);
  url.searchParams.set('u', username);
  url.searchParams.set('t', token);
  url.searchParams.set('s', salt);
  url.searchParams.set('v', SUBSONIC_VERSION);
  url.searchParams.set('c', SUBSONIC_CLIENT);
  if (formatJson) {
    url.searchParams.set('f', 'json');
  }
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }
  return url;
}

function buildSubsonicToken(password: string, salt?: string): { salt: string; token: string } {
  const resolvedSalt = salt && /^[a-zA-Z0-9_-]{6,64}$/.test(salt)
    ? salt
    : crypto.randomBytes(8).toString('hex');
  const token = crypto
    .createHash('md5')
    .update(`${password}${resolvedSalt}`, 'utf8')
    .digest('hex');
  return { salt: resolvedSalt, token };
}

interface SubsonicEnvelope<T = Record<string, unknown>> {
  'subsonic-response'?: {
    status: 'ok' | 'failed';
    version?: string;
    type?: string;
    openSubsonic?: boolean;
    error?: { code?: number; message?: string };
  } & T;
}

async function callSubsonic<T = Record<string, unknown>>(
  session: Pick<NavidromeSession, 'serverUrl' | 'username' | 'subsonicToken' | 'subsonicSalt'>,
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
  method: 'GET' | 'POST' = 'GET',
  extraMultiParams?: Array<[string, string]>
): Promise<NonNullable<SubsonicEnvelope<T>['subsonic-response']>> {
  const targetUrl = buildSubsonicUrl(
    session.serverUrl,
    endpoint,
    session.username,
    session.subsonicToken,
    session.subsonicSalt,
    params,
    true
  );
  if (extraMultiParams) {
    for (const [k, v] of extraMultiParams) {
      targetUrl.searchParams.append(k, v);
    }
  }

  let response: globalThis.Response;
  try {
    response = await fetch(targetUrl, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'LunaLabMusic/1.0',
      },
    });
  } catch {
    throw new Error('Unable to reach Luna Lab Music right now. Please try again in a moment.');
  }

  if (!response.ok) {
    throw new Error(`Music library responded with HTTP ${response.status}.`);
  }

  const data = (await response.json()) as SubsonicEnvelope<T>;
  const body = data?.['subsonic-response'];
  if (!body) {
    throw new Error('Unexpected response from Luna Lab Music.');
  }
  if (body.status !== 'ok') {
    throw new Error(body.error?.message || 'Unable to sign in to your music library.');
  }
  return body;
}

function normalizeSong(raw: Record<string, unknown>) {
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

function normalizeAlbum(raw: Record<string, unknown>) {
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

function normalizeArtist(raw: Record<string, unknown>) {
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

function normalizePlaylist(raw: Record<string, unknown>) {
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

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with MyLuLab.' });
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid authorization token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    req.firebaseEmail = decoded.email;
    next();
  } catch {
    res.status(401).json({ error: 'Your sign-in session expired. Please sign in again.' });
  }
}

function getActiveSession(req: AuthedRequest): NavidromeSession | null {
  const uid = req.firebaseUid;
  const sid = req.header('x-navidrome-session');
  if (!uid || !sid) return null;
  const found = sessions.get(sessionKey(uid, sid));
  if (!found) return null;
  if (Date.now() - found.lastUsedAt > SESSION_TTL_MS) {
    sessions.delete(sessionKey(uid, sid));
    return null;
  }
  found.lastUsedAt = Date.now();
  return found;
}

function requireNavidromeSession(req: AuthedRequest, res: Response): NavidromeSession | null {
  const session = getActiveSession(req);
  if (!session) {
    res.status(409).json({
      error: 'Music session expired. Please reconnect your library.',
      code: 'NAVIDROME_DISCONNECTED',
    });
    return null;
  }
  return session;
}

const idSchema = z.string().min(1).max(160).regex(/^[a-zA-Z0-9_\-:.]+$/);

const connectSchema = z.object({
  serverName: z.string().min(1).max(120).optional(),
  username: z.string().min(2).max(80),
  password: z.string().min(1).max(200),
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '*') return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(normalizeOrigin)
    .filter((origin): origin is string => Boolean(origin))
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');

  if (req.path.startsWith('/api')) {
    const requestOrigin = req.headers.origin?.replace(/\/+$/, '');
    if (requestOrigin && ALLOWED_ORIGINS.has(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization,Content-Type,X-Navidrome-Session,Range'
      );
      res.setHeader('Access-Control-Expose-Headers', 'Content-Range,Accept-Ranges,Content-Length');
    }
    if (req.method === 'OPTIONS') {
      res.status(requestOrigin && ALLOWED_ORIGINS.has(requestOrigin) ? 204 : 403).end();
      return;
    }
  }

  next();
});

app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'luna-lab-music' });
});

// Connect / restore session (strictly locked to music.lunalabmedia.dpdns.org)
app.post('/api/navidrome/connect', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = connectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a valid username and password.' });
    return;
  }

  try {
    pruneSessions();
    const safeUrl = await assertAllowedMusicServer();
    const { salt, token } = buildSubsonicToken(parsed.data.password);

    const ping = await callSubsonic(
      { serverUrl: safeUrl, username: parsed.data.username.trim(), subsonicSalt: salt, subsonicToken: token },
      'ping'
    );

    const serverName = (parsed.data.serverName?.trim() || 'Music Library').slice(0, 120);
    const uid = req.firebaseUid!;
    const sid = crypto.randomBytes(18).toString('base64url');
    const now = Date.now();

    const session: NavidromeSession = {
      uid,
      sessionId: sid,
      serverUrl: safeUrl,
      serverName,
      username: parsed.data.username.trim(),
      subsonicSalt: salt,
      subsonicToken: token,
      serverVersion: String(ping.version ?? SUBSONIC_VERSION).slice(0, 64),
      openSubsonic: Boolean(ping.openSubsonic),
      createdAt: now,
      lastUsedAt: now,
    };

    sessions.set(sessionKey(uid, sid), session);
    const streamTicket = createStreamTicket(uid, sid);

    res.json({
      sessionId: sid,
      streamTicket,
      serverUrl: session.serverUrl,
      serverName: session.serverName,
      username: session.username,
      serverVersion: session.serverVersion,
      openSubsonic: session.openSubsonic,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to connect to Luna Lab Music.',
    });
  }
});

// Disconnect Navidrome session
app.post('/api/navidrome/disconnect', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.firebaseUid;
  const sid = req.header('x-navidrome-session');
  if (uid && sid) {
    sessions.delete(sessionKey(uid, sid));
  }
  res.json({ ok: true });
});

// Overview dashboard fetch
app.get('/api/navidrome/overview', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  try {
    const [newestRes, frequentRes, recentRes, randomRes, starredRes, playlistsRes, genresRes, scanRes] =
      await Promise.all([
        callSubsonic<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
          type: 'newest',
          size: 16,
        }),
        callSubsonic<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
          type: 'frequent',
          size: 12,
        }),
        callSubsonic<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
          type: 'recent',
          size: 12,
        }),
        callSubsonic<{ albumList2?: { album?: Record<string, unknown>[] } }>(session, 'getAlbumList2', {
          type: 'random',
          size: 12,
        }),
        callSubsonic<{
          starred2?: { album?: Record<string, unknown>[]; song?: Record<string, unknown>[] };
        }>(session, 'getStarred2'),
        callSubsonic<{ playlists?: { playlist?: Record<string, unknown>[] } }>(session, 'getPlaylists'),
        callSubsonic<{ genres?: { genre?: Record<string, unknown>[] } }>(session, 'getGenres').catch(
          () => ({ genres: { genre: [] } })
        ),
        callSubsonic<{ scanStatus?: { scanning?: boolean; count?: number; folderCount?: number; lastScan?: string } }>(
          session,
          'getScanStatus'
        ).catch(() => ({ scanStatus: { scanning: false, count: 0 } })),
      ]);

    const scan = (scanRes as { scanStatus?: { scanning?: boolean; count?: number; folderCount?: number; lastScan?: string } }).scanStatus;

    res.json({
      newest: (newestRes.albumList2?.album ?? []).map(normalizeAlbum),
      frequent: (frequentRes.albumList2?.album ?? []).map(normalizeAlbum),
      recent: (recentRes.albumList2?.album ?? []).map(normalizeAlbum),
      random: (randomRes.albumList2?.album ?? []).map(normalizeAlbum),
      starredAlbums: (starredRes.starred2?.album ?? []).map(normalizeAlbum),
      starredSongs: (starredRes.starred2?.song ?? []).map(normalizeSong),
      playlists: (playlistsRes.playlists?.playlist ?? []).map(normalizePlaylist),
      genres: ((genresRes as { genres?: { genre?: Record<string, unknown>[] } }).genres?.genre ?? []).map((g) => ({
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
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load library overview.',
    });
  }
});

// Albums list
app.get('/api/navidrome/albums', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  const allowedTypes = new Set(['newest', 'frequent', 'recent', 'random', 'starred', 'alphabeticalByName', 'alphabeticalByArtist', 'byGenre']);
  const rawType = typeof req.query.type === 'string' ? req.query.type : 'alphabeticalByName';
  const genre = typeof req.query.genre === 'string' ? req.query.genre.slice(0, 120) : undefined;
  const type = genre ? 'byGenre' : allowedTypes.has(rawType) ? rawType : 'alphabeticalByName';
  const size = Math.min(100, Math.max(1, Number.parseInt(String(req.query.size ?? '48'), 10) || 48));
  const offset = Math.max(0, Number.parseInt(String(req.query.offset ?? '0'), 10) || 0);

  try {
    const data = await callSubsonic<{ albumList2?: { album?: Record<string, unknown>[] } }>(
      session,
      'getAlbumList2',
      { type, size, offset, genre }
    );
    res.json({ albums: (data.albumList2?.album ?? []).map(normalizeAlbum) });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load albums.' });
  }
});

// Album detail
app.get('/api/navidrome/album/:id', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;
  const idParsed = idSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid album ID.' });
    return;
  }

  try {
    const data = await callSubsonic<{ album?: Record<string, unknown> }>(session, 'getAlbum', {
      id: idParsed.data,
    });
    if (!data.album) {
      res.status(404).json({ error: 'Album not found.' });
      return;
    }
    res.json({ album: normalizeAlbum(data.album) });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load album.' });
  }
});

// Artists list
app.get('/api/navidrome/artists', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  try {
    const data = await callSubsonic<{
      artists?: { index?: Array<{ name?: string; artist?: Record<string, unknown>[] }> };
    }>(session, 'getArtists');
    const indices = data.artists?.index ?? [];
    const artists = indices.flatMap((idx) => (idx.artist ?? []).map(normalizeArtist));
    res.json({ artists });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load artists.' });
  }
});

// Artist detail
app.get('/api/navidrome/artist/:id', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;
  const idParsed = idSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid artist ID.' });
    return;
  }

  try {
    const artistData = await callSubsonic<{ artist?: Record<string, unknown> }>(session, 'getArtist', {
      id: idParsed.data,
    });
    if (!artistData.artist) {
      res.status(404).json({ error: 'Artist not found.' });
      return;
    }
    const artist = normalizeArtist(artistData.artist);

    const [infoRes, topRes] = await Promise.all([
      callSubsonic<{ artistInfo2?: { biography?: string; largeImageUrl?: string } }>(
        session,
        'getArtistInfo2',
        { id: idParsed.data }
      ).catch(() => null),
      callSubsonic<{ topSongs?: { song?: Record<string, unknown>[] } }>(session, 'getTopSongs', {
        artist: artist.name,
        count: 10,
      }).catch(() => null),
    ]);

    const rawBio = infoRes?.artistInfo2?.biography;
    const cleanBio = rawBio ? rawBio.replace(/<[^>]+>/g, '').trim() : undefined;

    res.json({
      artist: {
        ...artist,
        biography: cleanBio || undefined,
        topSongs: (topRes?.topSongs?.song ?? []).map(normalizeSong),
      },
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load artist.' });
  }
});

// Playlists list
app.get('/api/navidrome/playlists', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  try {
    const data = await callSubsonic<{ playlists?: { playlist?: Record<string, unknown>[] } }>(
      session,
      'getPlaylists'
    );
    res.json({ playlists: (data.playlists?.playlist ?? []).map(normalizePlaylist) });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load playlists.' });
  }
});

// Playlist detail
app.get('/api/navidrome/playlist/:id', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;
  const idParsed = idSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }

  try {
    const data = await callSubsonic<{ playlist?: Record<string, unknown> }>(session, 'getPlaylist', {
      id: idParsed.data,
    });
    if (!data.playlist) {
      res.status(404).json({ error: 'Playlist not found.' });
      return;
    }
    res.json({ playlist: normalizePlaylist(data.playlist) });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load playlist.' });
  }
});

// Create playlist
app.post('/api/navidrome/playlists', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  const schema = z.object({
    name: z.string().trim().min(1).max(160),
    songIds: z.array(idSchema).max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid playlist name.' });
    return;
  }

  try {
    const multi: Array<[string, string]> = (parsed.data.songIds ?? []).map((id) => ['songId', id]);
    const data = await callSubsonic<{ playlist?: Record<string, unknown> }>(
      session,
      'createPlaylist',
      { name: parsed.data.name },
      'POST',
      multi
    );
    res.status(201).json({
      playlist: data.playlist ? normalizePlaylist(data.playlist) : null,
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to create playlist.' });
  }
});

// Update playlist
app.put('/api/navidrome/playlist/:id', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;
  const idParsed = idSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }

  const schema = z.object({
    name: z.string().trim().min(1).max(160).optional(),
    comment: z.string().trim().max(400).optional(),
    songIdsToAdd: z.array(idSchema).max(200).optional(),
    songIndexesToRemove: z.array(z.number().int().min(0).max(5000)).max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid playlist update payload.' });
    return;
  }

  try {
    const multi: Array<[string, string]> = [];
    for (const id of parsed.data.songIdsToAdd ?? []) multi.push(['songIdToAdd', id]);
    for (const idx of parsed.data.songIndexesToRemove ?? []) {
      multi.push(['songIndexToRemove', String(idx)]);
    }
    await callSubsonic(
      session,
      'updatePlaylist',
      {
        playlistId: idParsed.data,
        name: parsed.data.name,
        comment: parsed.data.comment,
      },
      'POST',
      multi
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to update playlist.' });
  }
});

// Delete playlist
app.delete('/api/navidrome/playlist/:id', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;
  const idParsed = idSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }

  try {
    await callSubsonic(session, 'deletePlaylist', { id: idParsed.data }, 'POST');
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to delete playlist.' });
  }
});

// Starred / Favorites
app.get('/api/navidrome/starred', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  try {
    const data = await callSubsonic<{
      starred2?: {
        artist?: Record<string, unknown>[];
        album?: Record<string, unknown>[];
        song?: Record<string, unknown>[];
      };
    }>(session, 'getStarred2');
    res.json({
      artists: (data.starred2?.artist ?? []).map(normalizeArtist),
      albums: (data.starred2?.album ?? []).map(normalizeAlbum),
      songs: (data.starred2?.song ?? []).map(normalizeSong),
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load favorites.' });
  }
});

// Star / unstar toggle
app.post('/api/navidrome/star', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  const schema = z.object({
    id: idSchema,
    type: z.enum(['song', 'album', 'artist']),
    starred: z.boolean(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid favorite request.' });
    return;
  }

  const endpoint = parsed.data.starred ? 'star' : 'unstar';
  const paramKey = parsed.data.type === 'album' ? 'albumId' : parsed.data.type === 'artist' ? 'artistId' : 'id';

  try {
    await callSubsonic(session, endpoint, { [paramKey]: parsed.data.id }, 'POST');
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to update favorite.' });
  }
});

// Search
app.get('/api/navidrome/search', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  const queryStr = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
  if (!queryStr) {
    res.json({ artists: [], albums: [], songs: [] });
    return;
  }

  try {
    const data = await callSubsonic<{
      searchResult3?: {
        artist?: Record<string, unknown>[];
        album?: Record<string, unknown>[];
        song?: Record<string, unknown>[];
      };
    }>(session, 'search3', {
      query: queryStr,
      artistCount: 10,
      albumCount: 16,
      songCount: 40,
    });
    res.json({
      artists: (data.searchResult3?.artist ?? []).map(normalizeArtist),
      albums: (data.searchResult3?.album ?? []).map(normalizeAlbum),
      songs: (data.searchResult3?.song ?? []).map(normalizeSong),
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Search failed.' });
  }
});

// Scrobble / now playing
app.post('/api/navidrome/scrobble', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  const schema = z.object({
    id: idSchema,
    submission: z.boolean().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid scrobble payload.' });
    return;
  }

  try {
    await callSubsonic(
      session,
      'scrobble',
      { id: parsed.data.id, submission: String(parsed.data.submission), time: Date.now() },
      'POST'
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Scrobble failed.' });
  }
});

// Trigger library scan
app.post('/api/navidrome/scan', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  try {
    const data = await callSubsonic<{
      scanStatus?: { scanning?: boolean; count?: number; folderCount?: number };
    }>(session, 'startScan', {}, 'POST');
    res.json({
      scanStatus: {
        scanning: Boolean(data.scanStatus?.scanning),
        count: typeof data.scanStatus?.count === 'number' ? data.scanStatus.count : 0,
        folderCount: typeof data.scanStatus?.folderCount === 'number' ? data.scanStatus.folderCount : undefined,
      },
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Could not trigger library scan.' });
  }
});

// Lyrics (OpenSubsonic synced lyrics fallback to classic getLyrics)
app.get('/api/navidrome/lyrics', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const session = requireNavidromeSession(req, res);
  if (!session) return;

  const id = typeof req.query.id === 'string' && idSchema.safeParse(req.query.id).success ? req.query.id : undefined;
  const artist = typeof req.query.artist === 'string' ? req.query.artist.slice(0, 160) : undefined;
  const title = typeof req.query.title === 'string' ? req.query.title.slice(0, 160) : undefined;

  try {
    if (id) {
      const openRes = await callSubsonic<{
        lyricsList?: {
          structuredLyrics?: Array<{
            displayArtist?: string;
            displayTitle?: string;
            synced?: boolean;
            line?: Array<{ start?: number; value?: string }>;
          }>;
        };
      }>(session, 'getLyricsBySongId', { id }).catch(() => null);

      const first = openRes?.lyricsList?.structuredLyrics?.[0];
      if (first?.line?.length) {
        const syncedLines = first.synced
          ? first.line
              .filter((l) => typeof l.start === 'number')
              .map((l) => ({ startMs: l.start!, value: String(l.value ?? '') }))
          : undefined;
        res.json({
          lyrics: {
            artist: first.displayArtist || artist,
            title: first.displayTitle || title,
            text: first.line.map((l) => String(l.value ?? '')).join('\n'),
            syncedLines,
          },
        });
        return;
      }
    }

    if (artist || title) {
      const classicRes = await callSubsonic<{
        lyrics?: { artist?: string; title?: string; value?: string };
      }>(session, 'getLyrics', { artist, title }).catch(() => null);
      if (classicRes?.lyrics?.value) {
        res.json({
          lyrics: {
            artist: classicRes.lyrics.artist || artist,
            title: classicRes.lyrics.title || title,
            text: classicRes.lyrics.value,
          },
        });
        return;
      }
    }

    res.json({ lyrics: null });
  } catch {
    res.json({ lyrics: null });
  }
});

// Stream audio with Range header forwarding (ticket-authenticated for native <audio>)
app.get('/api/navidrome/stream/:id', async (req: Request, res: Response) => {
  const idParsed = idSchema.safeParse(req.params.id);
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  const verified = verifyStreamTicket(ticket);
  if (!idParsed.success || !verified) {
    res.status(401).json({ error: 'Invalid or expired stream ticket.' });
    return;
  }

  const session = sessions.get(sessionKey(verified.uid, verified.sid));
  if (!session) {
    res.status(404).json({ error: 'Music session is no longer active.' });
    return;
  }
  session.lastUsedAt = Date.now();

  const maxBitRate = Number.parseInt(String(req.query.maxBitRate ?? '0'), 10);
  const format = typeof req.query.format === 'string' && ['raw', 'mp3', 'opus', 'aac'].includes(req.query.format)
    ? req.query.format
    : 'raw';

  const streamUrl = buildSubsonicUrl(
    session.serverUrl,
    'stream',
    session.username,
    session.subsonicToken,
    session.subsonicSalt,
    {
      id: idParsed.data,
      maxBitRate: format === 'raw' || !Number.isFinite(maxBitRate) || maxBitRate <= 0 ? undefined : Math.min(1411, maxBitRate),
      format: format === 'raw' ? undefined : format,
    },
    false
  );

  const forwardHeaders: Record<string, string> = {
    'User-Agent': 'LunaLabMusic/1.0',
  };
  if (typeof req.headers.range === 'string') {
    forwardHeaders.Range = req.headers.range;
  }

  const abortController = new AbortController();
  req.on('close', () => abortController.abort());

  try {
    const upstream = await fetch(streamUrl, {
      redirect: 'error',
      headers: forwardHeaders,
      signal: abortController.signal,
    });

    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).end();
      return;
    }

    res.status(upstream.status);
    const contentType = upstream.headers.get('content-type');
    if (contentType && (contentType.startsWith('audio/') || contentType === 'application/ogg' || contentType === 'application/octet-stream')) {
      res.setHeader('Content-Type', contentType);
    }
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const acceptRanges = upstream.headers.get('accept-ranges');
    res.setHeader('Accept-Ranges', acceptRanges || 'bytes');
    res.setHeader('Cache-Control', 'private, no-store');

    if (upstream.body) {
      await pipeline(Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream), res);
    } else {
      res.end();
    }
  } catch {
    if (!res.headersSent) {
      res.status(502).end();
    } else {
      res.end();
    }
  }
});

// Cover art proxy (ticket-authenticated for native <img>)
app.get('/api/navidrome/cover/:id', async (req: Request, res: Response) => {
  const idParsed = idSchema.safeParse(req.params.id);
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  const verified = verifyStreamTicket(ticket);
  if (!idParsed.success || !verified) {
    res.status(401).end();
    return;
  }

  const session = sessions.get(sessionKey(verified.uid, verified.sid));
  if (!session) {
    res.status(404).end();
    return;
  }
  session.lastUsedAt = Date.now();

  const size = Math.min(1200, Math.max(64, Number.parseInt(String(req.query.size ?? '500'), 10) || 500));
  const coverUrl = buildSubsonicUrl(
    session.serverUrl,
    'getCoverArt',
    session.username,
    session.subsonicToken,
    session.subsonicSalt,
    { id: idParsed.data, size },
    false
  );

  try {
    const upstream = await fetch(coverUrl, {
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'LunaLabMusic/1.0' },
    });

    if (!upstream.ok) {
      res.status(404).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    if (upstream.body) {
      await pipeline(Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream), res);
    } else {
      res.end();
    }
  } catch {
    if (!res.headersSent) res.status(404).end();
  }
});

// Unknown API route handler
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const port = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Luna Lab Music listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Luna Lab Music server:', err);
  process.exit(1);
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Clock,
  Disc3,
  Heart,
  Home,
  ListMusic,
  Loader2,
  Menu,
  Moon,
  Pin,
  PinOff,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shuffle,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  ADMIN_EMAIL,
  clearHistoryEntry,
  DEFAULT_PREFERENCES,
  deleteMusicAuth,
  loadLinkedAccounts,
  loadListeningHistory,
  loadMusicAuth,
  loadMusicService,
  loadMyLuLabAccount,
  loadPinnedItems,
  loadPlayerPreferences,
  pinItem,
  recordListeningHistory,
  resolveAssignedLibrary,
  saveMusicAuth,
  savePlayerPreferences,
  toMusicAuthSummary,
  unpinItem,
  upsertMusicService,
} from './lib/firestoreStore';
import {
  buildCoverUrl,
  buildStreamUrl,
  connectNavidrome,
  createPlaylist,
  deletePlaylist,
  disconnectNavidrome,
  fetchAlbum,
  fetchAlbums,
  fetchArtist,
  fetchArtists,
  fetchLyrics,
  fetchOverview,
  fetchPlaylist,
  fetchPlaylists,
  fetchStarred,
  NavidromeApiError,
  scrobbleTrack,
  searchLibrary,
  startLibraryScan,
  toggleStar,
  updatePlaylist,
  type ActiveSession,
} from './lib/navidromeApi';
import { formatDuration, formatRelativeTime } from './lib/validation';
import type {
  AppView,
  ConnectedServiceDoc,
  LinkedAccountDoc,
  ListeningHistoryEntry,
  MusicAuthDoc,
  MusicAuthSummary,
  MyLuLabAccount,
  NavidromeAlbum,
  NavidromeArtist,
  NavidromeLyrics,
  NavidromeOverview,
  NavidromePlaylist,
  NavidromeSearchResults,
  NavidromeSong,
  PinnedItem,
  PlayerPreferences,
} from './types/music';
import { AuthScreen } from './components/AuthScreen';
import { AccountGateScreen } from './components/AccountGateScreen';
import { NavidromeConnect } from './components/NavidromeConnect';
import { AlbumGrid } from './components/AlbumGrid';
import { Artwork } from './components/Artwork';
import { TrackList } from './components/TrackList';
import { PlayerBar } from './components/PlayerBar';
import { RightPanel } from './components/RightPanel';
import { PlaylistModal } from './components/PlaylistModal';
import { SettingsView } from './components/SettingsView';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

import HERO_BANNER from './assets/images/hero_listening_room_1797982724366.jpg';
import VINYL_DETAIL from './assets/images/lunalab_vinyl_detail_1797982725367.jpg';
const MUSIC_HOST = 'music.lunalabmedia.dpdns.org';
const MUSIC_SERVER_URL = `https://${MUSIC_HOST}`;

export default function App() {
  // Auth & Unified MyLuLab State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<MyLuLabAccount | null>(null);
  const [accountGate, setAccountGate] = useState<'none' | 'missing' | 'pending' | 'rejected' | 'disabled'>('none');
  const [authError, setAuthError] = useState<string | null>(null);
  const [bootstrapTick, setBootstrapTick] = useState(0);

  // Music Library Auth & Session State
  const [musicAuthDoc, setMusicAuthDoc] = useState<MusicAuthDoc | null>(null);
  const [musicAuthSummary, setMusicAuthSummary] = useState<MusicAuthSummary | null>(null);
  const [musicService, setMusicService] = useState<ConnectedServiceDoc | null>(null);
  const [linkedAccounts, setLinkedAccounts] = useState<LinkedAccountDoc[]>([]);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);

  // Synced Firestore Data
  const [preferences, setPreferences] = useState<PlayerPreferences>({
    ownerId: '',
    ...DEFAULT_PREFERENCES,
  });
  const [history, setHistory] = useState<ListeningHistoryEntry[]>([]);
  const [pinned, setPinned] = useState<PinnedItem[]>([]);

  // Library Data
  const [overview, setOverview] = useState<NavidromeOverview | null>(null);
  const [albumsList, setAlbumsList] = useState<NavidromeAlbum[]>([]);
  const [albumsSort, setAlbumsSort] = useState<'alphabeticalByName' | 'newest' | 'recent' | 'frequent' | 'random' | 'starred'>('newest');
  const [albumsGenre, setAlbumsGenre] = useState<string | undefined>(undefined);
  const [artistsList, setArtistsList] = useState<NavidromeArtist[]>([]);
  const [artistsFilter, setArtistsFilter] = useState('');
  const [playlists, setPlaylists] = useState<NavidromePlaylist[]>([]);
  const [starredData, setStarredData] = useState<{
    artists: NavidromeArtist[];
    albums: NavidromeAlbum[];
    songs: NavidromeSong[];
  }>({ artists: [], albums: [], songs: [] });
  const [activeAlbum, setActiveAlbum] = useState<NavidromeAlbum | null>(null);
  const [activeArtist, setActiveArtist] = useState<NavidromeArtist | null>(null);
  const [activePlaylist, setActivePlaylist] = useState<NavidromePlaylist | null>(null);
  const [searchResults, setSearchResults] = useState<NavidromeSearchResults>({
    artists: [],
    albums: [],
    songs: [],
  });
  const [viewLoading, setViewLoading] = useState(false);

  // Navigation & UI
  const [view, setView] = useState<AppView>({ kind: 'home' });
  const [searchInput, setSearchInput] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [confirmDeletePlaylistId, setConfirmDeletePlaylistId] = useState<string | null>(null);
  const [rightPanel, setRightPanel] = useState<'none' | 'queue' | 'lyrics'>('none');
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('luna-music-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#000000' : '#FFFFFF');
    }
    try {
      window.localStorage.setItem('luna-music-theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  // Playback Engine
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<NavidromeSong[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [lyrics, setLyrics] = useState<NavidromeLyrics | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const scrobbledSongKeyRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const prefsSaveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const currentSong = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  const assignedLibraryDefault = useMemo(
    () => resolveAssignedLibrary(account?.accountEmail || user?.email, musicAuthSummary?.assignedLibrary),
    [account?.accountEmail, user?.email, musicAuthSummary?.assignedLibrary]
  );

  const notify = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Test Firestore connectivity on mount
  useEffect(() => {
    void testConnection();
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setAccount(null);
        setAccountGate('none');
        setMusicAuthDoc(null);
        setMusicAuthSummary(null);
        setMusicService(null);
        setLinkedAccounts([]);
        setSession(null);
        setOverview(null);
        setPlaylists([]);
        setHistory([]);
        setPinned([]);
        setQueue([]);
        setQueueIndex(-1);
        setIsPlaying(false);
      }
    });
    return unsub;
  }, []);

  // Load overview helper
  const refreshOverview = useCallback(
    async (sid: string) => {
      try {
        const data = await fetchOverview(sid);
        setOverview(data);
        setPlaylists(data.playlists);
      } catch (err) {
        if (err instanceof NavidromeApiError && err.code === 'NAVIDROME_DISCONNECTED') {
          setSession(null);
        } else {
          notify(err instanceof Error ? err.message : 'Unable to refresh library.', 'error');
        }
      }
    },
    [notify]
  );

  // Hydrate unified MyLuLab account & auto-login to Luna Lab Music
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    const bootstrap = async () => {
      setBootstrapping(true);
      setAccountGate('none');
      try {
        const myLuLab = await loadMyLuLabAccount(user.uid);
        if (cancelled) return;

        const isAdminUser =
          Boolean(user.emailVerified) && (user.email || '').toLowerCase() === ADMIN_EMAIL;

        if (!myLuLab) {
          setAccount(null);
          setAccountGate('missing');
          return;
        }

        setAccount(myLuLab);

        if (!isAdminUser && myLuLab.approvalStatus === 'pending') {
          setAccountGate('pending');
          return;
        }
        if (!isAdminUser && myLuLab.approvalStatus === 'rejected') {
          setAccountGate('rejected');
          return;
        }

        const optionalRead = async <T,>(promise: Promise<T>, fallback: T): Promise<T> => {
          try {
            return await promise;
          } catch {
            return fallback;
          }
        };

        const [serviceDoc, mAuth, links, prefs, hist, pins] = await Promise.all([
          optionalRead(loadMusicService(user.uid), null),
          loadMusicAuth(user.uid),
          optionalRead(loadLinkedAccounts(user.uid), []),
          optionalRead(loadPlayerPreferences(user.uid), {
            ownerId: user.uid,
            ...DEFAULT_PREFERENCES,
          }),
          optionalRead(loadListeningHistory(user.uid), []),
          optionalRead(loadPinnedItems(user.uid), []),
        ]);
        if (cancelled) return;

        setMusicService(serviceDoc);
        setMusicAuthDoc(mAuth);
        setMusicAuthSummary(toMusicAuthSummary(mAuth));
        setLinkedAccounts(links);
        setPreferences(prefs);
        setHistory(hist);
        setPinned(pins);

        if (serviceDoc && serviceDoc.enabled === false) {
          setAccountGate('disabled');
          return;
        }

        if (mAuth?.username && mAuth?.password) {
          const libName = resolveAssignedLibrary(myLuLab.accountEmail, mAuth.assignedLibrary);
          try {
            const active = await connectNavidrome({
              serverName: libName,
              username: mAuth.username,
              password: mAuth.password,
            });
            if (cancelled) return;
            setSession(active);
            void upsertMusicService(user.uid, {
              enabled: serviceDoc?.enabled ?? true,
              syncData: serviceDoc?.syncData ?? true,
              notifications: serviceDoc?.notifications ?? true,
              lastUsedLabel: 'Active in Luna Lab Music',
            })
              .then((updated) => {
                if (!cancelled) setMusicService(updated);
              })
              .catch(() => {});
            await refreshOverview(active.sessionId);
          } catch {
            if (!cancelled) {
              notify('Could not automatically sign in to your music library. Please re-enter your credentials.', 'error');
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          let message = 'Failed to load MyLuLab account.';
          if (err instanceof Error && err.message) {
            try {
              const parsed = JSON.parse(err.message) as { error?: string; path?: string };
              message = parsed.path
                ? `${parsed.error || 'Permission denied.'} (${parsed.path})`
                : parsed.error || err.message;
            } catch {
              message = err.message;
            }
          }
          notify(message, 'error');
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, bootstrapTick, notify, refreshOverview]);

  // Debounced preference persistence to Firestore
  const scheduleSavePreferences = useCallback(
    (next: PlayerPreferences) => {
      if (!user || accountGate !== 'none') return;
      if (prefsSaveTimerRef.current) window.clearTimeout(prefsSaveTimerRef.current);
      prefsSaveTimerRef.current = window.setTimeout(() => {
        void savePlayerPreferences(user.uid, {
          volume: next.volume,
          muted: next.muted,
          shuffle: next.shuffle,
          repeatMode: next.repeatMode,
          maxBitRate: next.maxBitRate,
          format: next.format,
          scrobbleEnabled: next.scrobbleEnabled,
        }).catch(() => {});
      }, 1200);
    },
    [user, accountGate]
  );

  const updatePrefs = useCallback(
    (patch: Partial<Omit<PlayerPreferences, 'ownerId' | 'updatedAt'>>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        scheduleSavePreferences(next);
        return next;
      });
    },
    [scheduleSavePreferences]
  );

  // Sync volume & mute to <audio>
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = preferences.muted ? 0 : preferences.volume;
    audio.muted = preferences.muted;
  }, [preferences.volume, preferences.muted]);

  // Load new track into <audio>
  const currentSongStreamUrl = useMemo(() => {
    if (!currentSong || !session) return null;
    return buildStreamUrl(currentSong.id, session.streamTicket, {
      format: preferences.format,
      maxBitRate: preferences.maxBitRate,
    });
  }, [currentSong, session, preferences.format, preferences.maxBitRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentSongStreamUrl) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    scrobbledSongKeyRef.current = null;
    if (audio.src !== new URL(currentSongStreamUrl, window.location.origin).href) {
      audio.src = currentSongStreamUrl;
      audio.load();
      setCurrentTime(0);
      setDuration(currentSong?.duration ?? 0);
    }

    if (isPlaying) {
      void audio.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [currentSongStreamUrl]);

  // Record history & now-playing when song changes
  useEffect(() => {
    if (!currentSong || !user || !session || accountGate !== 'none') return;
    if (musicService?.syncData !== false) {
      void recordListeningHistory(user.uid, currentSong)
        .then(() => loadListeningHistory(user.uid))
        .then((rows) => setHistory(rows))
        .catch(() => {});
    }

    if (preferences.scrobbleEnabled) {
      void scrobbleTrack(session.sessionId, currentSong.id, false).catch(() => {});
    }
  }, [currentSong?.id]);

  // Update Media Session metadata
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return;
    const cover = buildCoverUrl(currentSong.coverArt, session?.streamTicket, 500);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentSong.title,
      artist: currentSong.artist,
      album: currentSong.album,
      artwork: cover ? [{ src: cover, sizes: '500x500', type: 'image/jpeg' }] : [],
    });
  }, [currentSong, session?.streamTicket]);

  // Fetch lyrics when lyrics panel is open and song changes
  useEffect(() => {
    if (rightPanel !== 'lyrics' || !currentSong || !session) return;
    let cancelled = false;
    setLyricsLoading(true);
    void fetchLyrics(session.sessionId, {
      id: currentSong.id,
      artist: currentSong.artist,
      title: currentSong.title,
    })
      .then((res) => {
        if (!cancelled) setLyrics(res.lyrics);
      })
      .catch(() => {
        if (!cancelled) setLyrics(null);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rightPanel, currentSong?.id, session]);

  // View data loaders
  useEffect(() => {
    if (!session || accountGate !== 'none') return;
    let cancelled = false;
    const sid = session.sessionId;

    const loadView = async () => {
      setViewLoading(true);
      try {
        if (view.kind === 'home') {
          await refreshOverview(sid);
        } else if (view.kind === 'albums') {
          const data = await fetchAlbums(sid, {
            type: albumsSort,
            genre: albumsGenre,
            size: 60,
          });
          if (!cancelled) setAlbumsList(data.albums);
        } else if (view.kind === 'album') {
          const data = await fetchAlbum(sid, view.id);
          if (!cancelled) setActiveAlbum(data.album);
        } else if (view.kind === 'artists') {
          const data = await fetchArtists(sid);
          if (!cancelled) setArtistsList(data.artists);
        } else if (view.kind === 'artist') {
          const data = await fetchArtist(sid, view.id);
          if (!cancelled) setActiveArtist(data.artist);
        } else if (view.kind === 'playlists') {
          const data = await fetchPlaylists(sid);
          if (!cancelled) setPlaylists(data.playlists);
        } else if (view.kind === 'playlist') {
          const data = await fetchPlaylist(sid, view.id);
          if (!cancelled) setActivePlaylist(data.playlist);
        } else if (view.kind === 'favorites') {
          const data = await fetchStarred(sid);
          if (!cancelled) setStarredData(data);
        } else if (view.kind === 'history' && user) {
          const rows = await loadListeningHistory(user.uid);
          if (!cancelled) setHistory(rows);
        } else if (view.kind === 'search') {
          const q = view.query.trim();
          if (q) {
            const res = await searchLibrary(sid, q);
            if (!cancelled) setSearchResults(res);
          } else {
            if (!cancelled) setSearchResults({ artists: [], albums: [], songs: [] });
          }
        }
      } catch (err) {
        if (err instanceof NavidromeApiError && err.code === 'NAVIDROME_DISCONNECTED') {
          setSession(null);
        } else if (!cancelled) {
          notify(err instanceof Error ? err.message : 'Unable to load content.', 'error');
        }
      } finally {
        if (!cancelled) setViewLoading(false);
      }
    };

    void loadView();
    return () => {
      cancelled = true;
    };
  }, [view, session, accountGate, albumsSort, albumsGenre, user, refreshOverview, notify]);

  // Debounced search navigation
  useEffect(() => {
    if (!session) return;
    const trimmed = searchInput.trim();
    if (!trimmed) {
      if (view.kind === 'search') setView({ kind: 'home' });
      return;
    }
    const timer = window.setTimeout(() => {
      setView({ kind: 'search', query: trimmed });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, session]);

  const mapAuthError = (err: unknown, fallback: string): string | null => {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Double-check your MyLuLab credentials and try again.';
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/user-disabled':
        return 'This MyLuLab account has been disabled. Contact your administrator.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Wait a moment and try again.';
      case 'auth/popup-blocked':
        return 'Sign-in popup was blocked by your browser. Allow popups or sign in with email and password.';
      case 'auth/operation-not-allowed':
        return 'This sign-in method is not enabled for your MyLuLab account yet.';
      case 'auth/network-request-failed':
        return 'Network error while signing in. Check your connection and try again.';
      default:
        return err instanceof Error ? err.message : fallback;
    }
  };

  // Auth Actions
  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const friendly = mapAuthError(err, 'Google sign-in failed.');
      if (friendly) setAuthError(friendly);
    }
  };

  const handleSignInWithEmail = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setAuthError('Enter both your email address and password.');
      return false;
    }
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      return true;
    } catch (err) {
      const friendly = mapAuthError(err, 'Sign-in failed.');
      if (friendly) setAuthError(friendly);
      return false;
    }
  };

  const handleResetPassword = async (email: string): Promise<boolean> => {
    setAuthError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setAuthError('Enter your email address first so we can send a reset link.');
      return false;
    }
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      return true;
    } catch (err) {
      const friendly = mapAuthError(err, 'Unable to send password reset email.');
      if (friendly) setAuthError(friendly);
      return false;
    }
  };

  const handleSignOut = async () => {
    if (session) {
      await disconnectNavidrome(session.sessionId);
    }
    await signOut(auth);
  };

  // Music Library Connection Actions (always locked to music.lunalabmedia.dpdns.org)
  const handleConnect = async (input: {
    assignedLibrary: string;
    username: string;
    password: string;
  }) => {
    if (!user) return;
    const assignedLibrary = resolveAssignedLibrary(
      account?.accountEmail || user.email,
      input.assignedLibrary
    );
    const active = await connectNavidrome({
      serverName: assignedLibrary,
      username: input.username,
      password: input.password,
    });
    const summary = await saveMusicAuth(user.uid, {
      serverUrl: MUSIC_SERVER_URL,
      serverHost: MUSIC_HOST,
      username: input.username.trim(),
      password: input.password,
      assignedLibrary,
      source: 'linked',
    });
    setMusicAuthDoc({
      ownerId: user.uid,
      serverUrl: MUSIC_SERVER_URL,
      serverHost: MUSIC_HOST,
      username: input.username.trim(),
      password: input.password,
      assignedLibrary,
      source: 'linked',
    });
    setMusicAuthSummary(summary);
    setSession(active);
    void upsertMusicService(user.uid, {
      enabled: true,
      syncData: musicService?.syncData ?? true,
      notifications: musicService?.notifications ?? true,
      lastUsedLabel: 'Active in Luna Lab Music',
    })
      .then((updated) => setMusicService(updated))
      .catch(() => {});
    setView({ kind: 'home' });
    await refreshOverview(active.sessionId);
    notify(`Connected to ${assignedLibrary}`);
  };

  const handleReconnectSaved = async () => {
    if (!user || !musicAuthDoc) return;
    const libName = resolveAssignedLibrary(
      account?.accountEmail || user.email,
      musicAuthDoc.assignedLibrary
    );
    const active = await connectNavidrome({
      serverName: libName,
      username: musicAuthDoc.username,
      password: musicAuthDoc.password,
    });
    setSession(active);
    void upsertMusicService(user.uid, { lastUsedLabel: 'Active in Luna Lab Music' })
      .then((updated) => setMusicService(updated))
      .catch(() => {});
    await refreshOverview(active.sessionId);
    notify(`Reconnected to ${libName}`);
  };

  const handleDisconnect = async () => {
    if (session) {
      await disconnectNavidrome(session.sessionId);
    }
    if (user) {
      await deleteMusicAuth(user.uid);
    }
    setSession(null);
    setMusicAuthDoc(null);
    setMusicAuthSummary(null);
    setOverview(null);
    setPlaylists([]);
    setQueue([]);
    setQueueIndex(-1);
    setIsPlaying(false);
    setView({ kind: 'home' });
    notify('Unlinked music credentials.');
  };

  const handleUpdateMusicService = async (
    patch: Partial<Pick<ConnectedServiceDoc, 'enabled' | 'syncData' | 'notifications'>>
  ) => {
    if (!user) return;
    try {
      const updated = await upsertMusicService(user.uid, {
        ...patch,
        lastUsedLabel: 'Active in Luna Lab Music',
      });
      setMusicService(updated);
      if (patch.enabled === false) {
        if (session) await disconnectNavidrome(session.sessionId);
        setSession(null);
        setAccountGate('disabled');
      } else if (patch.enabled === true && accountGate === 'disabled') {
        setBootstrapTick((t) => t + 1);
      } else {
        notify('Updated MyLuLab Music preferences.');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update preferences.', 'error');
    }
  };

  // Playback Controls
  const startPlayback = useCallback((songs: NavidromeSong[], startIndex = 0) => {
    if (!songs.length) return;
    setQueue(songs);
    setQueueIndex(Math.max(0, Math.min(songs.length - 1, startIndex)));
    setIsPlaying(true);
  }, []);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => notify('Unable to play this track.', 'error'));
    }
  }, [currentSong, isPlaying, notify]);

  const handleNext = useCallback(() => {
    if (!queue.length) return;
    if (preferences.repeatMode === 'one') {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void audio.play().catch(() => {});
      }
      return;
    }
    if (preferences.shuffle && queue.length > 1) {
      let nextIdx = queueIndex;
      while (nextIdx === queueIndex) {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
      setQueueIndex(nextIdx);
      setIsPlaying(true);
      return;
    }
    if (queueIndex < queue.length - 1) {
      setQueueIndex(queueIndex + 1);
      setIsPlaying(true);
    } else if (preferences.repeatMode === 'all') {
      setQueueIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [queue.length, queueIndex, preferences.repeatMode, preferences.shuffle]);

  const handlePrev = useCallback(() => {
    if (!queue.length) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queueIndex > 0) {
      setQueueIndex(queueIndex - 1);
      setIsPlaying(true);
    } else if (preferences.repeatMode === 'all') {
      setQueueIndex(queue.length - 1);
      setIsPlaying(true);
    } else if (audio) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
  }, [queue.length, queueIndex, preferences.repeatMode]);

  const handleSeek = (time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, time);
    setCurrentTime(Math.max(0, time));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (!isInput && e.code === 'Space' && currentSong) {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentSong, togglePlayPause]);

  // Quick play album
  const handlePlayAlbum = async (albumId: string, shuffleStart = false) => {
    if (!session) return;
    try {
      const { album } = await fetchAlbum(session.sessionId, albumId);
      const songs = album.songs ?? [];
      if (!songs.length) {
        notify('This album has no playable tracks.');
        return;
      }
      if (shuffleStart) {
        startPlayback([...songs].sort(() => Math.random() - 0.5), 0);
      } else {
        startPlayback(songs, 0);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not play album.', 'error');
    }
  };

  // Star / favorite handlers
  const handleToggleSongStar = async (song: NavidromeSong) => {
    if (!session) return;
    const nextStarred = !song.starred;
    try {
      await toggleStar(session.sessionId, song.id, 'song', nextStarred);
      const stamp = nextStarred ? new Date().toISOString() : undefined;

      setQueue((prev) => prev.map((s) => (s.id === song.id ? { ...s, starred: stamp } : s)));
      setActiveAlbum((prev) =>
        prev
          ? {
              ...prev,
              songs: prev.songs?.map((s) => (s.id === song.id ? { ...s, starred: stamp } : s)),
            }
          : prev
      );
      setActivePlaylist((prev) =>
        prev
          ? {
              ...prev,
              entry: prev.entry?.map((s) => (s.id === song.id ? { ...s, starred: stamp } : s)),
            }
          : prev
      );
      setActiveArtist((prev) =>
        prev
          ? {
              ...prev,
              topSongs: prev.topSongs?.map((s) =>
                s.id === song.id ? { ...s, starred: stamp } : s
              ),
            }
          : prev
      );
      setStarredData((prev) => ({
        ...prev,
        songs: nextStarred
          ? [{ ...song, starred: stamp }, ...prev.songs.filter((s) => s.id !== song.id)]
          : prev.songs.filter((s) => s.id !== song.id),
      }));
      setSearchResults((prev) => ({
        ...prev,
        songs: prev.songs.map((s) => (s.id === song.id ? { ...s, starred: stamp } : s)),
      }));
      notify(nextStarred ? `Saved "${song.title}" to favorites` : `Removed "${song.title}" from favorites`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update favorite.', 'error');
    }
  };

  const handleToggleAlbumStar = async (album: NavidromeAlbum) => {
    if (!session) return;
    const nextStarred = !album.starred;
    try {
      await toggleStar(session.sessionId, album.id, 'album', nextStarred);
      const stamp = nextStarred ? new Date().toISOString() : undefined;
      setActiveAlbum((prev) => (prev?.id === album.id ? { ...prev, starred: stamp } : prev));
      setStarredData((prev) => ({
        ...prev,
        albums: nextStarred
          ? [{ ...album, starred: stamp }, ...prev.albums.filter((a) => a.id !== album.id)]
          : prev.albums.filter((a) => a.id !== album.id),
      }));
      notify(nextStarred ? `Saved "${album.name}" to favorites` : `Removed "${album.name}" from favorites`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update favorite.', 'error');
    }
  };

  // Pinning to MyLuLab sidebar
  const isPinned = (itemType: 'album' | 'playlist' | 'artist', itemId: string) =>
    pinned.some((p) => p.itemType === itemType && p.itemId === itemId);

  const handleTogglePin = async (item: {
    itemId: string;
    itemType: 'album' | 'playlist' | 'artist';
    title: string;
    subtitle: string;
    coverArt?: string;
  }) => {
    if (!user) return;
    const existing = pinned.find((p) => p.itemType === item.itemType && p.itemId === item.itemId);
    try {
      if (existing?.id) {
        await unpinItem(user.uid, existing.id);
        setPinned((prev) => prev.filter((p) => p.id !== existing.id));
        notify(`Unpinned "${item.title}"`);
      } else {
        const id = await pinItem(user.uid, item);
        setPinned((prev) => [
          {
            id,
            ownerId: user.uid,
            itemId: item.itemId,
            itemType: item.itemType,
            title: item.title,
            subtitle: item.subtitle,
            coverArt: item.coverArt || '',
          },
          ...prev,
        ]);
        notify(`Pinned "${item.title}" to sidebar`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update pin.', 'error');
    }
  };

  // Playlist actions
  const handleCreatePlaylist = async (name: string) => {
    if (!session) return;
    const { playlist } = await createPlaylist(session.sessionId, name);
    const list = await fetchPlaylists(session.sessionId);
    setPlaylists(list.playlists);
    notify(`Created playlist "${name}"`);
    if (playlist?.id) {
      setView({ kind: 'playlist', id: playlist.id });
    }
  };

  const handleAddToPlaylist = async (playlistId: string, song: NavidromeSong) => {
    if (!session) return;
    try {
      await updatePlaylist(session.sessionId, playlistId, { songIdsToAdd: [song.id] });
      const plName = playlists.find((p) => p.id === playlistId)?.name || 'playlist';
      notify(`Added "${song.title}" to ${plName}`);
      if (activePlaylist?.id === playlistId) {
        const updated = await fetchPlaylist(session.sessionId, playlistId);
        setActivePlaylist(updated.playlist);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add track to playlist.', 'error');
    }
  };

  const handleRemoveFromPlaylist = async (playlistId: string, index: number) => {
    if (!session) return;
    try {
      await updatePlaylist(session.sessionId, playlistId, { songIndexesToRemove: [index] });
      const updated = await fetchPlaylist(session.sessionId, playlistId);
      setActivePlaylist(updated.playlist);
      notify('Removed track from playlist.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove track.', 'error');
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    if (!session) return;
    try {
      await deletePlaylist(session.sessionId, playlistId);
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      setConfirmDeletePlaylistId(null);
      setView({ kind: 'playlists' });
      notify('Playlist deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete playlist.', 'error');
    }
  };

  const handleTriggerScan = async () => {
    if (!session) return;
    try {
      const { scanStatus } = await startLibraryScan(session.sessionId);
      setOverview((prev) => (prev ? { ...prev, scanStatus } : prev));
      notify('Library scan started.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not start scan.', 'error');
    }
  };

  // Filtered artists
  const filteredArtists = useMemo(() => {
    const q = artistsFilter.trim().toLowerCase();
    if (!q) return artistsList;
    return artistsList.filter((a) => a.name.toLowerCase().includes(q));
  }, [artistsList, artistsFilter]);

  const navigate = (next: AppView) => {
    setView(next);
    setMobileNavOpen(false);
    if (next.kind !== 'search') {
      setSearchInput('');
    }
  };

  // Gate 1: Auth loading
  if (!authReady) {
    return (
      <div className="min-h-screen bg-white dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#FA243C]" />
      </div>
    );
  }

  // Gate 2: Unauthenticated MyLuLab Sign-In
  if (!user) {
    return (
      <AuthScreen
        onSignInGoogle={handleSignIn}
        onSignInEmail={handleSignInWithEmail}
        onResetPassword={handleResetPassword}
        error={authError}
        onClearError={() => setAuthError(null)}
      />
    );
  }

  // Gate 3: Account status or SSO disabled
  if (!bootstrapping && accountGate !== 'none') {
    return (
      <AccountGateScreen
        status={accountGate}
        email={account?.accountEmail || user.email || ''}
        onRefresh={() => setBootstrapTick((t) => t + 1)}
        onEnableMusic={() => handleUpdateMusicService({ enabled: true })}
        onSignOut={handleSignOut}
      />
    );
  }

  // Navigation items
  const navItems: Array<{ label: string; kind: AppView['kind']; icon: typeof Home }> = [
    { label: 'Home', kind: 'home', icon: Home },
    { label: 'Albums', kind: 'albums', icon: Disc3 },
    { label: 'Artists', kind: 'artists', icon: Users },
    { label: 'Playlists', kind: 'playlists', icon: ListMusic },
    { label: 'Favorites', kind: 'favorites', icon: Heart },
    { label: 'History', kind: 'history', icon: Clock },
  ];

  const isNavActive = (kind: AppView['kind']) => {
    if (kind === 'albums') return view.kind === 'albums' || view.kind === 'album';
    if (kind === 'artists') return view.kind === 'artists' || view.kind === 'artist';
    if (kind === 'playlists') return view.kind === 'playlists' || view.kind === 'playlist';
    return view.kind === kind;
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#F7F7FA]/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border-r border-black/[0.08] dark:border-white/[0.10] pt-safe">
      <div className="px-4 py-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate({ kind: 'home' })}
          className="flex items-center gap-2.5 min-w-0"
        >
          <img
            src={`${import.meta.env.BASE_URL}apple-touch-icon.png`}
            alt="Luna Lab Music"
            className="w-7 h-7 rounded-lg shadow-xs shrink-0"
          />
          <span className="font-display text-base font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap truncate">
            Luna Lab Music
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="px-2.5 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.kind);
          return (
            <button
              key={item.kind}
              type="button"
              onClick={() => {
                if (item.kind === 'albums') setAlbumsGenre(undefined);
                navigate({ kind: item.kind } as AppView);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#FA243C]/12 dark:bg-[#FA243C]/22 text-[#FA243C] font-semibold'
                  : 'text-[#1D1D1F] dark:text-[#E5E5EA] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FA243C]' : 'text-[#FA243C]/85'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Pinned items synced via MyLuLab */}
      {pinned.length > 0 && (
        <div className="mt-5 px-2.5 space-y-1">
          <div className="px-3 pb-0.5 text-[11px] font-semibold text-[#86868B]">Pinned</div>
          <div className="space-y-0.5 max-h-36 overflow-y-auto">
            {pinned.map((item) => (
              <button
                key={item.id || `${item.itemType}-${item.itemId}`}
                type="button"
                onClick={() => {
                  if (item.itemType === 'album') navigate({ kind: 'album', id: item.itemId });
                  else if (item.itemType === 'playlist') navigate({ kind: 'playlist', id: item.itemId });
                  else navigate({ kind: 'artist', id: item.itemId });
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors truncate text-left"
              >
                <Pin className="w-3 h-3 shrink-0 text-[#FA243C]" />
                <span className="truncate">{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Playlists list */}
      {session && (
        <div className="mt-5 px-2.5 flex-1 min-h-0 flex flex-col">
          <div className="px-3 pb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#86868B]">Playlists</span>
            <button
              type="button"
              onClick={() => setPlaylistModalOpen(true)}
              aria-label="Create playlist"
              className="p-1 text-[#6E6E73] hover:text-[#FA243C] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
            {playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigate({ kind: 'playlist', id: pl.id })}
                className={`w-full px-3 py-1.5 rounded-lg text-xs truncate text-left transition-colors ${
                  view.kind === 'playlist' && view.id === pl.id
                    ? 'bg-black/[0.07] dark:bg-white/[0.10] text-[#1D1D1F] dark:text-white font-semibold'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                {pl.name}
              </button>
            ))}
            {!playlists.length && (
              <p className="px-3 py-1 text-xs text-[#86868B]">No playlists yet</p>
            )}
          </div>
        </div>
      )}

      {/* Footer PWA Install, Library & MyLuLab Account */}
      <div className="mt-auto p-2.5 border-t border-black/[0.08] dark:border-white/[0.10] space-y-1">
        <PWAInstallButton variant="sidebar" />

        <button
          type="button"
          onClick={() => navigate({ kind: 'settings' })}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors ${
            view.kind === 'settings'
              ? 'bg-black/[0.07] dark:bg-white/[0.10] text-[#1D1D1F] dark:text-white font-medium'
              : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
          }`}
        >
          <Settings className="w-3.5 h-3.5 shrink-0 text-[#FA243C]" />
          <span className="truncate flex-1 text-left">
            {session ? session.serverName : assignedLibraryDefault}
          </span>
        </button>

        <div className="px-3 py-1.5 flex items-center gap-2.5">
          {account?.avatarUrl ? (
            <img
              src={account.avatarUrl}
              alt={account.displayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover bg-[#EFEFF4] dark:bg-[#2C2C2E] shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-[#FA243C]/12 text-[#FA243C] text-xs font-bold flex items-center justify-center shrink-0">
              {(account?.displayName || user.email || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              {account?.displayName || 'MyLuLab Account'}
            </div>
            <div className="text-[11px] text-[#86868B] truncate">
              {account?.accountEmail || user.email}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Render active main workspace
  const renderMainContent = () => {
    if (bootstrapping) {
      return (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-[#6E6E73] dark:text-[#98989D]">
          <Loader2 className="w-6 h-6 animate-spin text-[#FA243C]" />
          Signing in to your MyLuLab library...
        </div>
      );
    }

    if (view.kind === 'settings') {
      return (
        <SettingsView
          account={account}
          musicAuth={musicAuthSummary}
          musicService={musicService}
          linkedAccounts={linkedAccounts}
          assignedLibraryDefault={assignedLibraryDefault}
          connected={Boolean(session)}
          scanStatus={overview?.scanStatus ?? null}
          preferences={preferences}
          theme={theme}
          onChangeTheme={setTheme}
          onUpdatePreferences={updatePrefs}
          onUpdateMusicService={handleUpdateMusicService}
          onConnect={handleConnect}
          onReconnectSaved={handleReconnectSaved}
          onDisconnect={handleDisconnect}
          onTriggerScan={handleTriggerScan}
          onSignOut={handleSignOut}
        />
      );
    }

    if (view.kind === 'history') {
      return (
        <div className="space-y-6 pb-8">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">History</h1>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D]">
              Synced across devices through your MyLuLab account.
            </p>
          </div>
          {!history.length ? (
            <div className="py-16 text-center text-sm text-[#6E6E73] dark:text-[#98989D] bg-[#F7F7FA] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] rounded-2xl">
              Tracks you play will appear here.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-t border-black/[0.08] dark:border-white/[0.10]">
              {history.map((entry) => (
                <div
                  key={entry.id || entry.songId}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-black/[0.02] dark:hover:bg-white/[0.04] px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Artwork
                      coverArtId={entry.coverArt}
                      streamTicket={session?.streamTicket}
                      alt={entry.title}
                      size={110}
                      className="w-11 h-11 shadow-xs"
                      rounded="sm"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        disabled={!session}
                        onClick={() =>
                          startPlayback(
                            [
                              {
                                id: entry.songId,
                                title: entry.title,
                                artist: entry.artist,
                                album: entry.album,
                                albumId: entry.albumId || undefined,
                                coverArt: entry.coverArt || undefined,
                                duration: entry.duration,
                                suffix: entry.suffix || undefined,
                                bitRate: entry.bitRate || undefined,
                              },
                            ],
                            0
                          )
                        }
                        className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#FA243C] truncate block text-left disabled:hover:text-[#1D1D1F]"
                      >
                        {entry.title}
                      </button>
                      <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
                        {entry.artist}
                        {entry.album ? ` · ${entry.album}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="hidden sm:inline text-xs text-[#86868B]">
                      {formatRelativeTime(entry.playedAt)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#6E6E73] dark:text-[#98989D] w-12 text-right">
                      {formatDuration(entry.duration)}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user || !entry.id) return;
                        await clearHistoryEntry(user.uid, entry.id);
                        setHistory((prev) => prev.filter((h) => h.id !== entry.id));
                      }}
                      aria-label={`Remove ${entry.title} from history`}
                      className="p-1.5 text-[#86868B] hover:text-[#FA243C] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    // If music library is not linked yet, prompt for credentials (no server URL field)
    if (!session) {
      return (
        <NavidromeConnect
          initialConfig={musicAuthSummary}
          assignedLibraryDefault={assignedLibraryDefault}
          connected={false}
          onConnect={handleConnect}
          onReconnectSaved={musicAuthSummary?.hasPassword ? handleReconnectSaved : undefined}
        />
      );
    }

    if (viewLoading && view.kind !== 'home') {
      return (
        <div className="py-24 flex items-center justify-center gap-2 text-sm text-[#6E6E73] dark:text-[#98989D]">
          <Loader2 className="w-5 h-5 animate-spin text-[#FA243C]" />
          Loading library...
        </div>
      );
    }

    // HOME VIEW
    if (view.kind === 'home') {
      const heroAlbum = overview?.recent[0] || overview?.newest[0];
      return (
        <div className="space-y-9 pb-8">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#FA243C]">
                {session.serverName}
                {overview?.scanStatus.count ? ` · ${overview.scanStatus.count.toLocaleString()} tracks` : ''}
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                Home
              </h1>
            </div>
            <button
              type="button"
              onClick={() => void refreshOverview(session.sessionId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FA243C] bg-[#FA243C]/[0.08] hover:bg-[#FA243C]/[0.14] rounded-xl transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync
            </button>
          </div>

          <section className="relative rounded-3xl overflow-hidden bg-[#F5F5F7] dark:bg-[#1C1C1E] min-h-[240px] flex items-end shadow-[0_12px_32px_rgba(0,0,0,0.10)]">
            <img
              src={HERO_BANNER}
              alt="Luna Lab Music listening studio"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/82 via-black/55 to-black/15" />
            <div className="relative z-10 w-full p-6 md:p-9 flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs font-semibold text-[#FF6478]">
                  Top Pick for {(account?.displayName || 'You').split(' ')[0]}
                </p>
                <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white">
                  {heroAlbum ? heroAlbum.name : `Welcome back, ${(account?.displayName || 'Listener').split(' ')[0]}`}
                </h2>
                <p className="text-sm text-white/80">
                  {heroAlbum
                    ? `${heroAlbum.artist}${heroAlbum.year ? ` · ${heroAlbum.year}` : ''} — ready to stream in lossless quality.`
                    : 'Your library is synced and ready to play.'}
                </p>
              </div>

              {heroAlbum && (
                <button
                  type="button"
                  onClick={() => void handlePlayAlbum(heroAlbum.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-full hover:bg-[#E01831] transition-colors shadow-md whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play Now
                </button>
              )}
            </div>
          </section>

          {overview && overview.recent.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
                <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Recently Played</h2>
                <button
                  type="button"
                  onClick={() => {
                    setAlbumsSort('recent');
                    setAlbumsGenre(undefined);
                    navigate({ kind: 'albums' });
                  }}
                  className="text-xs font-semibold text-[#FA243C] hover:underline transition-colors"
                >
                  See All
                </button>
              </div>
              <AlbumGrid
                albums={overview.recent.slice(0, 5)}
                streamTicket={session.streamTicket}
                onOpenAlbum={(id) => navigate({ kind: 'album', id })}
                onPlayAlbum={(id) => void handlePlayAlbum(id)}
              />
            </section>
          )}

          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
              <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Recently Added</h2>
              <button
                type="button"
                onClick={() => {
                  setAlbumsSort('newest');
                  setAlbumsGenre(undefined);
                  navigate({ kind: 'albums' });
                }}
                className="text-xs font-semibold text-[#FA243C] hover:underline transition-colors"
              >
                See All
              </button>
            </div>
            <AlbumGrid
              albums={overview?.newest.slice(0, 10) ?? []}
              streamTicket={session.streamTicket}
              onOpenAlbum={(id) => navigate({ kind: 'album', id })}
              onPlayAlbum={(id) => void handlePlayAlbum(id)}
              emptyMessage="No albums found in your library yet."
            />
          </section>

          {overview && (overview.frequent.length > 0 || overview.genres.length > 0) && (
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              <div className="xl:col-span-8 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
                  Heavy Rotation
                </h2>
                <AlbumGrid
                  albums={overview.frequent.slice(0, 8)}
                  streamTicket={session.streamTicket}
                  columnsClass="grid-cols-2 sm:grid-cols-4"
                  onOpenAlbum={(id) => navigate({ kind: 'album', id })}
                  onPlayAlbum={(id) => void handlePlayAlbum(id)}
                />
              </div>

              {overview.genres.length > 0 && (
                <div className="xl:col-span-4 space-y-4">
                  <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] border-b border-black/[0.06] dark:border-white/[0.08] pb-2">
                    Genres
                  </h2>
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {overview.genres.slice(0, 10).map((genre) => (
                      <button
                        key={genre.value}
                        type="button"
                        onClick={() => {
                          setAlbumsGenre(genre.value);
                          navigate({ kind: 'albums', genre: genre.value });
                        }}
                        className="w-full py-2.5 px-1 flex items-center justify-between text-sm hover:text-[#FA243C] transition-colors"
                      >
                        <span className="truncate font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{genre.value}</span>
                        <span className="font-mono text-xs tabular-nums text-[#86868B]">
                          {genre.albumCount} albums
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      );
    }

    // ALBUMS VIEW
    if (view.kind === 'albums') {
      const sortOptions: Array<{ id: typeof albumsSort; label: string }> = [
        { id: 'newest', label: 'Newest' },
        { id: 'recent', label: 'Recent' },
        { id: 'frequent', label: 'Frequent' },
        { id: 'alphabeticalByName', label: 'A–Z' },
        { id: 'random', label: 'Shuffle' },
        { id: 'starred', label: 'Favorites' },
      ];
      return (
        <div className="space-y-6 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {albumsGenre ? `Albums · ${albumsGenre}` : 'Albums'}
              </h1>
              {albumsGenre && (
                <button
                  type="button"
                  onClick={() => setAlbumsGenre(undefined)}
                  className="text-xs font-semibold text-[#FA243C] hover:underline"
                >
                  Clear genre filter
                </button>
              )}
            </div>

            {!albumsGenre && (
              <div className="flex items-center gap-1 p-1 bg-[#F2F2F7] dark:bg-[#1C1C1E] rounded-xl overflow-x-auto max-w-full">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAlbumsSort(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      albumsSort === opt.id
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#FA243C] shadow-xs'
                        : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <AlbumGrid
            albums={albumsList}
            streamTicket={session.streamTicket}
            onOpenAlbum={(id) => navigate({ kind: 'album', id })}
            onPlayAlbum={(id) => void handlePlayAlbum(id)}
            emptyMessage="No albums match this filter."
          />
        </div>
      );
    }

    // ALBUM DETAIL VIEW
    if (view.kind === 'album' && activeAlbum) {
      const songs = activeAlbum.songs ?? [];
      const pinnedNow = isPinned('album', activeAlbum.id);
      return (
        <div className="space-y-8 pb-8">
          <button
            type="button"
            onClick={() => navigate({ kind: 'albums' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FA243C] hover:underline transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Albums
          </button>

          <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-start sm:items-end">
            <Artwork
              coverArtId={activeAlbum.coverArt}
              streamTicket={session.streamTicket}
              alt={activeAlbum.name}
              size={600}
              className="w-44 h-44 sm:w-56 sm:h-56 shadow-[0_18px_40px_rgba(0,0,0,0.18)]"
              rounded="lg"
            />
            <div className="space-y-2.5 min-w-0">
              <p className="text-xs font-semibold text-[#FA243C]">Album</p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-tight">
                {activeAlbum.name}
              </h1>
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D]">
                {activeAlbum.artistId ? (
                  <button
                    type="button"
                    onClick={() => navigate({ kind: 'artist', id: activeAlbum.artistId! })}
                    className="text-[#FA243C] hover:underline font-semibold"
                  >
                    {activeAlbum.artist}
                  </button>
                ) : (
                  <span className="text-[#FA243C] font-semibold">{activeAlbum.artist}</span>
                )}
                {activeAlbum.year ? ` · ${activeAlbum.year}` : ''}
                {activeAlbum.genre ? ` · ${activeAlbum.genre}` : ''}
                {` · ${activeAlbum.songCount} tracks · ${formatDuration(activeAlbum.duration)}`}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => startPlayback(songs, 0)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors shadow-xs whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => startPlayback([...songs].sort(() => Math.random() - 0.5), 0)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[#FA243C] rounded-xl transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4" />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleAlbumStar(activeAlbum)}
                  aria-label={activeAlbum.starred ? 'Remove album from favorites' : 'Save album to favorites'}
                  className={`p-2.5 rounded-xl transition-colors ${
                    activeAlbum.starred
                      ? 'text-white bg-[#FA243C]'
                      : 'text-[#6E6E73] dark:text-[#98989D] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:text-[#FA243C]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${activeAlbum.starred ? 'fill-white' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleTogglePin({
                      itemId: activeAlbum.id,
                      itemType: 'album',
                      title: activeAlbum.name,
                      subtitle: activeAlbum.artist,
                      coverArt: activeAlbum.coverArt,
                    })
                  }
                  aria-label={pinnedNow ? 'Unpin album' : 'Pin album to sidebar'}
                  className={`p-2.5 rounded-xl transition-colors ${
                    pinnedNow
                      ? 'text-white bg-[#FA243C]'
                      : 'text-[#6E6E73] dark:text-[#98989D] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:text-[#FA243C]'
                  }`}
                >
                  {pinnedNow ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <TrackList
            songs={songs}
            streamTicket={session.streamTicket}
            currentSongId={currentSong?.id}
            isPlaying={isPlaying}
            showCover={false}
            showAlbum={false}
            playlists={playlists}
            onPlaySong={(_song, idx) => startPlayback(songs, idx)}
            onTogglePlayPause={togglePlayPause}
            onToggleStar={handleToggleSongStar}
            onAddToQueue={(s) => {
              setQueue((prev) => [...prev, s]);
              notify(`Queued "${s.title}"`);
            }}
            onAddToPlaylist={handleAddToPlaylist}
            onOpenArtist={(id) => navigate({ kind: 'artist', id })}
          />
        </div>
      );
    }

    // ARTISTS VIEW
    if (view.kind === 'artists') {
      return (
        <div className="space-y-6 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Artists</h1>
            <input
              type="search"
              placeholder="Filter artists..."
              value={artistsFilter}
              onChange={(e) => setArtistsFilter(e.target.value)}
              className="px-3.5 py-2 text-sm bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:border-[#FA243C] focus:outline-none w-full sm:w-64"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-5">
            {filteredArtists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => navigate({ kind: 'artist', id: artist.id })}
                className="group text-center space-y-2.5 min-w-0"
              >
                <Artwork
                  coverArtId={artist.coverArt}
                  streamTicket={session.streamTicket}
                  alt={artist.name}
                  size={300}
                  rounded="full"
                  className="w-full aspect-square shadow-sm transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#FA243C] truncate transition-colors">
                    {artist.name}
                  </div>
                  <div className="text-xs text-[#86868B] font-mono tabular-nums">
                    {artist.albumCount} {artist.albumCount === 1 ? 'album' : 'albums'}
                  </div>
                </div>
              </button>
            ))}
          </div>
          {!filteredArtists.length && (
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] py-8">No artists matched your filter.</p>
          )}
        </div>
      );
    }

    // ARTIST DETAIL VIEW
    if (view.kind === 'artist' && activeArtist) {
      const topSongs = activeArtist.topSongs ?? [];
      const artistAlbums = activeArtist.albums ?? [];
      const pinnedNow = isPinned('artist', activeArtist.id);
      return (
        <div className="space-y-9 pb-8">
          <button
            type="button"
            onClick={() => navigate({ kind: 'artists' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FA243C] hover:underline transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Artists
          </button>

          <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end">
            <Artwork
              coverArtId={activeArtist.coverArt}
              streamTicket={session.streamTicket}
              alt={activeArtist.name}
              size={480}
              rounded="full"
              className="w-40 h-40 sm:w-44 sm:h-44 shadow-xl"
            />
            <div className="space-y-2.5 min-w-0 max-w-2xl">
              <p className="text-xs font-semibold text-[#FA243C]">Artist</p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {activeArtist.name}
              </h1>
              {activeArtist.biography && (
                <p className="text-sm text-[#6E6E73] dark:text-[#98989D] line-clamp-3 leading-relaxed">
                  {activeArtist.biography}
                </p>
              )}
              <div className="flex items-center gap-2.5 pt-2">
                {topSongs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startPlayback(topSongs, 0)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Play Top Songs
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void handleTogglePin({
                      itemId: activeArtist.id,
                      itemType: 'artist',
                      title: activeArtist.name,
                      subtitle: `${activeArtist.albumCount} albums`,
                      coverArt: activeArtist.coverArt,
                    })
                  }
                  className={`p-2.5 rounded-xl transition-colors ${
                    pinnedNow
                      ? 'text-white bg-[#FA243C]'
                      : 'text-[#6E6E73] dark:text-[#98989D] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:text-[#FA243C]'
                  }`}
                  aria-label={pinnedNow ? 'Unpin artist' : 'Pin artist'}
                >
                  {pinnedNow ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {topSongs.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Top Songs</h2>
              <TrackList
                songs={topSongs}
                streamTicket={session.streamTicket}
                currentSongId={currentSong?.id}
                isPlaying={isPlaying}
                showIndexNumbers={false}
                playlists={playlists}
                onPlaySong={(_s, idx) => startPlayback(topSongs, idx)}
                onTogglePlayPause={togglePlayPause}
                onToggleStar={handleToggleSongStar}
                onAddToQueue={(s) => {
                  setQueue((prev) => [...prev, s]);
                  notify(`Queued "${s.title}"`);
                }}
                onAddToPlaylist={handleAddToPlaylist}
                onOpenAlbum={(id) => navigate({ kind: 'album', id })}
              />
            </section>
          )}

          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Albums</h2>
            <AlbumGrid
              albums={artistAlbums}
              streamTicket={session.streamTicket}
              onOpenAlbum={(id) => navigate({ kind: 'album', id })}
              onPlayAlbum={(id) => void handlePlayAlbum(id)}
            />
          </section>
        </div>
      );
    }

    // PLAYLISTS VIEW
    if (view.kind === 'playlists') {
      return (
        <div className="space-y-6 pb-8">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Playlists</h1>
            <button
              type="button"
              onClick={() => setPlaylistModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Playlist
            </button>
          </div>

          {!playlists.length ? (
            <div className="py-16 text-center space-y-3 bg-[#F7F7FA] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] rounded-2xl">
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D]">You haven&apos;t created any playlists yet.</p>
              <button
                type="button"
                onClick={() => setPlaylistModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831]"
              >
                Create your first playlist
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-7">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => navigate({ kind: 'playlist', id: pl.id })}
                  className="group text-left space-y-2 min-w-0"
                >
                  <Artwork
                    coverArtId={pl.coverArt}
                    streamTicket={session.streamTicket}
                    alt={pl.name}
                    size={420}
                    className="w-full aspect-square shadow-sm transition-transform duration-300 group-hover:scale-[1.03]"
                    rounded="lg"
                  />
                  <div className="min-w-0 space-y-0.5 pt-0.5">
                    <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#FA243C] truncate transition-colors">
                      {pl.name}
                    </div>
                    <div className="text-xs text-[#86868B] font-mono tabular-nums">
                      {pl.songCount} tracks · {formatDuration(pl.duration)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    // PLAYLIST DETAIL VIEW
    if (view.kind === 'playlist' && activePlaylist) {
      const tracks = activePlaylist.entry ?? [];
      const pinnedNow = isPinned('playlist', activePlaylist.id);
      return (
        <div className="space-y-8 pb-8">
          <button
            type="button"
            onClick={() => navigate({ kind: 'playlists' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FA243C] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Playlists
          </button>

          <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-start sm:items-end">
            <Artwork
              coverArtId={activePlaylist.coverArt}
              streamTicket={session.streamTicket}
              alt={activePlaylist.name}
              size={520}
              className="w-44 h-44 sm:w-52 sm:h-52 shadow-[0_18px_40px_rgba(0,0,0,0.18)]"
              rounded="lg"
            />
            <div className="space-y-3 min-w-0">
              <p className="text-xs font-semibold text-[#FA243C]">Playlist</p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {activePlaylist.name}
              </h1>
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
                {activePlaylist.songCount} tracks · {formatDuration(activePlaylist.duration)}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!tracks.length}
                  onClick={() => startPlayback(tracks, 0)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play
                </button>
                <button
                  type="button"
                  disabled={!tracks.length}
                  onClick={() => startPlayback([...tracks].sort(() => Math.random() - 0.5), 0)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[#FA243C] rounded-xl disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4" />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleTogglePin({
                      itemId: activePlaylist.id,
                      itemType: 'playlist',
                      title: activePlaylist.name,
                      subtitle: `${activePlaylist.songCount} tracks`,
                      coverArt: activePlaylist.coverArt,
                    })
                  }
                  className={`p-2.5 rounded-xl transition-colors ${
                    pinnedNow
                      ? 'text-white bg-[#FA243C]'
                      : 'text-[#6E6E73] dark:text-[#98989D] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:text-[#FA243C]'
                  }`}
                  aria-label={pinnedNow ? 'Unpin playlist' : 'Pin playlist'}
                >
                  {pinnedNow ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                </button>

                {confirmDeletePlaylistId === activePlaylist.id ? (
                  <div className="flex items-center gap-2 pl-2">
                    <button
                      type="button"
                      onClick={() => void handleDeletePlaylist(activePlaylist.id)}
                      className="px-3 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831]"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePlaylistId(null)}
                      className="px-2 py-2 text-xs text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeletePlaylistId(activePlaylist.id)}
                    aria-label="Delete playlist"
                    className="p-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#98989D] hover:text-[#FA243C] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <TrackList
            songs={tracks}
            streamTicket={session.streamTicket}
            currentSongId={currentSong?.id}
            isPlaying={isPlaying}
            showIndexNumbers={false}
            playlists={playlists.filter((p) => p.id !== activePlaylist.id)}
            onPlaySong={(_s, idx) => startPlayback(tracks, idx)}
            onTogglePlayPause={togglePlayPause}
            onToggleStar={handleToggleSongStar}
            onAddToQueue={(s) => {
              setQueue((prev) => [...prev, s]);
              notify(`Queued "${s.title}"`);
            }}
            onAddToPlaylist={handleAddToPlaylist}
            onRemoveFromPlaylist={(idx) => void handleRemoveFromPlaylist(activePlaylist.id, idx)}
            onOpenAlbum={(id) => navigate({ kind: 'album', id })}
            onOpenArtist={(id) => navigate({ kind: 'artist', id })}
          />
        </div>
      );
    }

    // FAVORITES VIEW
    if (view.kind === 'favorites') {
      return (
        <div className="space-y-9 pb-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Favorites</h1>
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
                {starredData.songs.length} tracks · {starredData.albums.length} albums
              </p>
            </div>
            {starredData.songs.length > 0 && (
              <button
                type="button"
                onClick={() => startPlayback(starredData.songs, 0)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Favorites
              </button>
            )}
          </div>

          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Favorite Songs</h2>
            <TrackList
              songs={starredData.songs}
              streamTicket={session.streamTicket}
              currentSongId={currentSong?.id}
              isPlaying={isPlaying}
              showIndexNumbers={false}
              playlists={playlists}
              onPlaySong={(_s, idx) => startPlayback(starredData.songs, idx)}
              onTogglePlayPause={togglePlayPause}
              onToggleStar={handleToggleSongStar}
              onAddToQueue={(s) => {
                setQueue((prev) => [...prev, s]);
                notify(`Queued "${s.title}"`);
              }}
              onAddToPlaylist={handleAddToPlaylist}
              onOpenAlbum={(id) => navigate({ kind: 'album', id })}
              onOpenArtist={(id) => navigate({ kind: 'artist', id })}
            />
          </section>

          {starredData.albums.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Favorite Albums</h2>
              <AlbumGrid
                albums={starredData.albums}
                streamTicket={session.streamTicket}
                onOpenAlbum={(id) => navigate({ kind: 'album', id })}
                onPlayAlbum={(id) => void handlePlayAlbum(id)}
              />
            </section>
          )}
        </div>
      );
    }

    // SEARCH VIEW
    if (view.kind === 'search') {
      const noResults =
        !searchResults.artists.length &&
        !searchResults.albums.length &&
        !searchResults.songs.length;

      return (
        <div className="space-y-9 pb-8">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Results for &ldquo;{view.query}&rdquo;
            </h1>
          </div>

          {noResults ? (
            <div className="py-16 flex flex-col items-center gap-4 text-center">
              <img
                src={VINYL_DETAIL}
                alt="Vinyl record detail"
                referrerPolicy="no-referrer"
                className="w-28 h-28 rounded-full object-cover shadow-md"
              />
              <p className="text-sm text-[#6E6E73] dark:text-[#98989D]">
                Nothing matched &ldquo;{view.query}&rdquo; in your library.
              </p>
            </div>
          ) : (
            <>
              {searchResults.songs.length > 0 && (
                <section className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Songs</h2>
                  <TrackList
                    songs={searchResults.songs}
                    streamTicket={session.streamTicket}
                    currentSongId={currentSong?.id}
                    isPlaying={isPlaying}
                    showIndexNumbers={false}
                    playlists={playlists}
                    onPlaySong={(_s, idx) => startPlayback(searchResults.songs, idx)}
                    onTogglePlayPause={togglePlayPause}
                    onToggleStar={handleToggleSongStar}
                    onAddToQueue={(s) => {
                      setQueue((prev) => [...prev, s]);
                      notify(`Queued "${s.title}"`);
                    }}
                    onAddToPlaylist={handleAddToPlaylist}
                    onOpenAlbum={(id) => navigate({ kind: 'album', id })}
                    onOpenArtist={(id) => navigate({ kind: 'artist', id })}
                  />
                </section>
              )}

              {searchResults.albums.length > 0 && (
                <section className="space-y-4">
                  <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Albums</h2>
                  <AlbumGrid
                    albums={searchResults.albums}
                    streamTicket={session.streamTicket}
                    onOpenAlbum={(id) => navigate({ kind: 'album', id })}
                    onPlayAlbum={(id) => void handlePlayAlbum(id)}
                  />
                </section>
              )}

              {searchResults.artists.length > 0 && (
                <section className="space-y-4">
                  <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Artists</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-5">
                    {searchResults.artists.map((artist) => (
                      <button
                        key={artist.id}
                        type="button"
                        onClick={() => navigate({ kind: 'artist', id: artist.id })}
                        className="text-center space-y-2 group"
                      >
                        <Artwork
                          coverArtId={artist.coverArt}
                          streamTicket={session.streamTicket}
                          alt={artist.name}
                          size={280}
                          rounded="full"
                          className="w-full aspect-square shadow-sm"
                        />
                        <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#FA243C] truncate">
                          {artist.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      );
    }

    return null;
  };

  const mobileTabs: Array<{ label: string; kind: AppView['kind']; icon: typeof Home }> = [
    { label: 'Home', kind: 'home', icon: Home },
    { label: 'Albums', kind: 'albums', icon: Disc3 },
    { label: 'Artists', kind: 'artists', icon: Users },
    { label: 'Playlists', kind: 'playlists', icon: ListMusic },
    { label: 'Favorites', kind: 'favorites', icon: Heart },
  ];

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-white dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] overflow-hidden">
      <OfflineIndicator />

      {/* Hidden native HTML5 audio engine */}
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setCurrentTime(t);
          if (
            currentSong &&
            session &&
            preferences.scrobbleEnabled &&
            duration > 0 &&
            (t >= Math.min(240, duration * 0.5) || t >= 30) &&
            scrobbledSongKeyRef.current !== `${currentSong.id}:${queueIndex}`
          ) {
            scrobbledSongKeyRef.current = `${currentSong.id}:${queueIndex}`;
            void scrobbleTrack(session.sessionId, currentSong.id, true).catch(() => {});
          }
        }}
        onEnded={handleNext}
        onError={() => {
          if (currentSongStreamUrl) {
            notify('Playback failed for this track. Try changing audio format in Settings.', 'error');
            setIsPlaying(false);
          }
        }}
      />

      {/* Main app shell */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 h-full">{sidebarContent}</aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="w-72 max-w-[82vw] h-full shadow-2xl">{sidebarContent}</div>
            <div
              className="flex-1 bg-black/40 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          </div>
        )}

        {/* Center Workspace */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white dark:bg-black">
          <header className="shrink-0 pt-safe border-b border-black/[0.06] dark:border-white/[0.08] bg-white/88 dark:bg-black/88 backdrop-blur-xl">
            <div className="h-14 px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-1 max-w-md min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation"
                  className="lg:hidden p-2 -ml-2 text-[#FA243C]"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {session ? (
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      placeholder="Search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F2F2F7] dark:bg-[#1C1C1E] rounded-xl text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#FA243C]/40 transition-all"
                    />
                  </div>
                ) : (
                  <span className="font-display text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                    Luna Lab Music
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <PWAInstallButton variant="compact" />
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                  className="p-2 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors"
                >
                  {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ kind: 'settings' })}
                  className="px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F2F2F7] dark:bg-[#1C1C1E] hover:bg-[#E5E5EA] dark:hover:bg-[#2C2C2E] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Settings
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 pt-6 pb-4">
            {renderMainContent()}
          </main>
        </div>

        {/* Collapsible Queue / Lyrics Drawer (Desktop) */}
        {rightPanel !== 'none' && (
          <RightPanel
            mode={rightPanel}
            queue={queue}
            queueIndex={queueIndex}
            currentSong={currentSong}
            currentTime={currentTime}
            lyrics={lyrics}
            lyricsLoading={lyricsLoading}
            streamTicket={session?.streamTicket}
            onClose={() => setRightPanel('none')}
            onSwitchMode={(m) => setRightPanel(m)}
            onJumpToQueue={(idx) => {
              setQueueIndex(idx);
              setIsPlaying(true);
            }}
            onRemoveFromQueue={(idx) => {
              setQueue((prev) => prev.filter((_, i) => i !== idx));
              if (idx < queueIndex) setQueueIndex((q) => q - 1);
              else if (idx === queueIndex && idx >= queue.length - 1) setQueueIndex((q) => q - 1);
            }}
            onClearQueue={() => {
              setQueue([]);
              setQueueIndex(-1);
              setIsPlaying(false);
            }}
            onSeek={handleSeek}
          />
        )}
      </div>

      {/* Persistent Playback Dock (Desktop bar + Mobile floating mini-player) */}
      <PlayerBar
        currentSong={currentSong}
        streamTicket={session?.streamTicket}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={preferences.volume}
        muted={preferences.muted}
        shuffle={preferences.shuffle}
        repeatMode={preferences.repeatMode}
        rightPanel={rightPanel}
        onTogglePlayPause={togglePlayPause}
        onNext={handleNext}
        onPrev={handlePrev}
        onSeek={handleSeek}
        onVolumeChange={(v) => updatePrefs({ volume: v, muted: v <= 0.001 })}
        onToggleMute={() => updatePrefs({ muted: !preferences.muted })}
        onToggleShuffle={() => updatePrefs({ shuffle: !preferences.shuffle })}
        onCycleRepeat={() =>
          updatePrefs({
            repeatMode:
              preferences.repeatMode === 'off'
                ? 'all'
                : preferences.repeatMode === 'all'
                  ? 'one'
                  : 'off',
          })
        }
        onToggleStar={handleToggleSongStar}
        onTogglePanel={(panel) => setRightPanel((prev) => (prev === panel ? 'none' : panel))}
        onOpenAlbum={(albumId) => navigate({ kind: 'album', id: albumId })}
        onExpandNowPlaying={() => setNowPlayingOpen(true)}
      />

      {/* Mobile Apple Music Bottom Tab Bar */}
      <nav className="md:hidden shrink-0 bg-white/92 dark:bg-[#1C1C1E]/92 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.10] pb-safe">
        <div className="grid grid-cols-5 h-14 items-center">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isNavActive(tab.kind);
            return (
              <button
                key={tab.kind}
                type="button"
                onClick={() => {
                  if (tab.kind === 'albums') setAlbumsGenre(undefined);
                  navigate({ kind: tab.kind } as AppView);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors ${
                  active ? 'text-[#FA243C]' : 'text-[#86868B]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Full-Screen Now Playing Sheet */}
      <NowPlayingSheet
        open={nowPlayingOpen}
        onClose={() => setNowPlayingOpen(false)}
        currentSong={currentSong}
        streamTicket={session?.streamTicket}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        shuffle={preferences.shuffle}
        repeatMode={preferences.repeatMode}
        queue={queue}
        queueIndex={queueIndex}
        lyrics={lyrics}
        lyricsLoading={lyricsLoading}
        onTogglePlayPause={togglePlayPause}
        onNext={handleNext}
        onPrev={handlePrev}
        onSeek={handleSeek}
        onToggleShuffle={() => updatePrefs({ shuffle: !preferences.shuffle })}
        onCycleRepeat={() =>
          updatePrefs({
            repeatMode:
              preferences.repeatMode === 'off'
                ? 'all'
                : preferences.repeatMode === 'all'
                  ? 'one'
                  : 'off',
          })
        }
        onToggleStar={handleToggleSongStar}
        onJumpToQueue={(idx) => {
          setQueueIndex(idx);
          setIsPlaying(true);
        }}
        onRemoveFromQueue={(idx) => {
          setQueue((prev) => prev.filter((_, i) => i !== idx));
          if (idx < queueIndex) setQueueIndex((q) => q - 1);
          else if (idx === queueIndex && idx >= queue.length - 1) setQueueIndex((q) => q - 1);
        }}
      />

      {/* Create Playlist Modal */}
      <PlaylistModal
        open={playlistModalOpen}
        onClose={() => setPlaylistModalOpen(false)}
        onCreate={handleCreatePlaylist}
      />

      {/* Toast Notice */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-28 md:bottom-24 right-4 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-xl border max-w-sm ${
            toast.tone === 'error'
              ? 'bg-[#FA243C] text-white border-[#FA243C]'
              : 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] border-transparent'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

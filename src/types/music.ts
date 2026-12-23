export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type SubscriptionPlan = 'free' | 'plus' | 'studio' | 'family';

export interface MyLuLabAccount {
  ownerId: string;
  accountEmail: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  theme?: 'light' | 'dark' | 'system';
  language?: string;
  timezone?: string;
  twoFactorEnabled?: boolean;
  loginAlertsEnabled?: boolean;
  subscriptionPlan: SubscriptionPlan;
  billingCycle?: 'monthly' | 'annual';
  approvalStatus: ApprovalStatus;
  plusGrantedByAdmin?: boolean;
  canSwitchToPlus?: boolean;
  accessCardUsed?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MusicAuthDoc {
  ownerId: string;
  serverUrl: string;
  serverHost: string;
  username: string;
  password: string;
  assignedLibrary: string;
  source: 'provisioned' | 'linked';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MusicAuthSummary {
  ownerId: string;
  serverUrl: string;
  serverHost: string;
  username: string;
  assignedLibrary: string;
  source: 'provisioned' | 'linked';
  hasPassword: boolean;
}

export interface ConnectedServiceDoc {
  ownerId: string;
  serviceKey: 'portal' | 'home' | 'search' | 'music' | 'mail' | 'drive' | 'studio';
  enabled: boolean;
  syncData: boolean;
  notifications: boolean;
  lastUsedLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LinkedAccountDoc {
  id?: string;
  ownerId: string;
  serviceKey: 'portal' | 'home' | 'search' | 'music' | 'mail' | 'drive' | 'studio';
  externalEmail: string;
  displayLabel: string;
  librarySummary: string;
  planStatus: 'included' | 'individual' | 'legacy-free';
  syncLibrary: boolean;
  consolidateBilling: boolean;
  linkedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type RepeatMode = 'off' | 'all' | 'one';
export type AudioFormat = 'raw' | 'mp3' | 'opus' | 'aac';

export interface PlayerPreferences {
  ownerId: string;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  maxBitRate: number;
  format: AudioFormat;
  scrobbleEnabled: boolean;
  updatedAt?: unknown;
}

export interface NavidromeSong {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  albumId?: string;
  track?: number;
  discNumber?: number;
  year?: number;
  genre?: string;
  coverArt?: string;
  duration: number;
  bitRate?: number;
  suffix?: string;
  contentType?: string;
  size?: number;
  playCount?: number;
  starred?: string;
  samplingRate?: number;
  bitDepth?: number;
}

export interface NavidromeAlbum {
  id: string;
  name: string;
  artist: string;
  artistId?: string;
  coverArt?: string;
  songCount: number;
  duration: number;
  playCount?: number;
  year?: number;
  genre?: string;
  starred?: string;
  created?: string;
  songs?: NavidromeSong[];
}

export interface NavidromeArtist {
  id: string;
  name: string;
  coverArt?: string;
  albumCount: number;
  starred?: string;
  albums?: NavidromeAlbum[];
  topSongs?: NavidromeSong[];
  biography?: string;
  largeImageUrl?: string;
}

export interface NavidromePlaylist {
  id: string;
  name: string;
  comment?: string;
  owner?: string;
  public?: boolean;
  songCount: number;
  duration: number;
  created?: string;
  changed?: string;
  coverArt?: string;
  entry?: NavidromeSong[];
}

export interface NavidromeGenre {
  value: string;
  songCount: number;
  albumCount: number;
}

export interface NavidromeScanStatus {
  scanning: boolean;
  count: number;
  folderCount?: number;
  lastScan?: string;
}

export interface NavidromeSessionInfo {
  serverUrl: string;
  serverName: string;
  username: string;
  serverVersion: string;
  openSubsonic: boolean;
  streamTicket: string;
}

export interface NavidromeOverview {
  newest: NavidromeAlbum[];
  frequent: NavidromeAlbum[];
  recent: NavidromeAlbum[];
  random: NavidromeAlbum[];
  starredAlbums: NavidromeAlbum[];
  starredSongs: NavidromeSong[];
  playlists: NavidromePlaylist[];
  genres: NavidromeGenre[];
  scanStatus: NavidromeScanStatus;
}

export interface NavidromeSearchResults {
  artists: NavidromeArtist[];
  albums: NavidromeAlbum[];
  songs: NavidromeSong[];
}

export interface NavidromeLyrics {
  artist?: string;
  title?: string;
  text: string;
  syncedLines?: Array<{ startMs: number; value: string }>;
}

export interface ListeningHistoryEntry {
  id?: string;
  ownerId: string;
  songId: string;
  title: string;
  artist: string;
  album: string;
  albumId: string;
  coverArt: string;
  duration: number;
  suffix: string;
  bitRate: number;
  playedAt?: unknown;
}

export interface PinnedItem {
  id?: string;
  ownerId: string;
  itemId: string;
  itemType: 'album' | 'playlist' | 'artist';
  title: string;
  subtitle: string;
  coverArt: string;
  createdAt?: unknown;
}

export type AppView =
  | { kind: 'home' }
  | { kind: 'albums'; filter?: 'newest' | 'frequent' | 'recent' | 'random' | 'starred'; genre?: string }
  | { kind: 'album'; id: string }
  | { kind: 'artists' }
  | { kind: 'artist'; id: string }
  | { kind: 'playlists' }
  | { kind: 'playlist'; id: string }
  | { kind: 'favorites' }
  | { kind: 'history' }
  | { kind: 'search'; query: string }
  | { kind: 'settings' };

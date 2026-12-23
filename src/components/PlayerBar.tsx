import {
  Heart,
  ListMusic,
  MessageSquareQuote,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { NavidromeSong, RepeatMode } from '../types/music';
import { formatDuration } from '../lib/validation';
import { Artwork } from './Artwork';

interface PlayerBarProps {
  currentSong: NavidromeSong | null;
  streamTicket?: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  rightPanel: 'none' | 'queue' | 'lyrics';
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleStar: (song: NavidromeSong) => void;
  onTogglePanel: (panel: 'queue' | 'lyrics') => void;
  onOpenAlbum?: (albumId: string) => void;
  onExpandNowPlaying?: () => void;
}

export function PlayerBar({
  currentSong,
  streamTicket,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeatMode,
  rightPanel,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleStar,
  onTogglePanel,
  onOpenAlbum,
  onExpandNowPlaying,
}: PlayerBarProps) {
  const safeDuration = duration > 0 ? duration : currentSong?.duration ?? 0;
  const progressPct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;

  return (
    <div className="shrink-0 z-30 relative">
      {/* Mobile floating Apple Music mini-player pill */}
      {currentSong && (
        <div className="md:hidden mx-2.5 mb-2 rounded-2xl bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.10] shadow-[0_6px_24px_rgba(0,0,0,0.12)] overflow-hidden">
          <div className="h-[2px] w-full bg-black/[0.06] dark:bg-white/[0.08]">
            <div className="h-full bg-[#FA243C]" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="px-2.5 py-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onExpandNowPlaying?.()}
              className="flex items-center gap-3 min-w-0 flex-1 text-left"
              aria-label="Open now playing"
            >
              <Artwork
                coverArtId={currentSong.coverArt}
                streamTicket={streamTicket}
                alt={currentSong.title}
                size={120}
                className="w-10 h-10 shadow-xs"
                rounded="sm"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {currentSong.title}
                </div>
                <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                  {currentSong.artist}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#1D1D1F] dark:text-white active:scale-95 transition-transform"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#1D1D1F] dark:text-white active:scale-95 transition-transform"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Apple Music translucent playback bar */}
      <footer className="hidden md:flex h-[78px] shrink-0 bg-white/88 dark:bg-[#1C1C1E]/88 backdrop-blur-xl border-t border-black/[0.08] dark:border-white/[0.10] px-5 items-center justify-between gap-6">
        {/* Left: Transport controls (Apple Music order) */}
        <div className="flex items-center gap-2 w-[260px] shrink-0">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            className={`p-1.5 rounded-lg transition-colors ${
              shuffle ? 'text-[#FA243C]' : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!currentSong}
            aria-label="Previous track"
            className="p-1.5 rounded-lg text-[#1D1D1F] dark:text-white hover:text-[#FA243C] disabled:opacity-35 transition-colors"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            disabled={!currentSong}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-full bg-[#FA243C] text-white hover:bg-[#E01831] disabled:opacity-40 flex items-center justify-center transition-colors shadow-xs shrink-0"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!currentSong}
            aria-label="Next track"
            className="p-1.5 rounded-lg text-[#1D1D1F] dark:text-white hover:text-[#FA243C] disabled:opacity-35 transition-colors"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`p-1.5 rounded-lg transition-colors ${
              repeatMode !== 'off'
                ? 'text-[#FA243C]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Center: Now Playing Card with Apple Music-style integrated progress */}
        <div className="flex-1 max-w-[540px] min-w-0 bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] rounded-xl px-3 py-1.5 flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              currentSong?.albumId ? onOpenAlbum?.(currentSong.albumId) : onExpandNowPlaying?.()
            }
            className="shrink-0"
            aria-label="Open current album"
            disabled={!currentSong}
          >
            <Artwork
              coverArtId={currentSong?.coverArt}
              streamTicket={streamTicket}
              alt={currentSong?.title || 'No track playing'}
              size={140}
              className="w-11 h-11 shadow-xs"
              rounded="sm"
            />
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {currentSong ? (
                  <button
                    type="button"
                    onClick={() => onExpandNowPlaying?.()}
                    className="block w-full text-left truncate"
                  >
                    <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {currentSong.title}
                    </span>
                    <span className="text-xs text-[#6E6E73] dark:text-[#98989D] ml-2">
                      {currentSong.artist}
                    </span>
                  </button>
                ) : (
                  <span className="text-xs text-[#86868B]">Nothing playing</span>
                )}
              </div>

              {currentSong && (
                <button
                  type="button"
                  onClick={() => onToggleStar(currentSong)}
                  aria-label={currentSong.starred ? 'Remove from favorites' : 'Add to favorites'}
                  className={`p-1 rounded transition-colors shrink-0 ${
                    currentSong.starred ? 'text-[#FA243C]' : 'text-[#86868B] hover:text-[#FA243C]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${currentSong.starred ? 'fill-[#FA243C]' : ''}`} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] tabular-nums text-[#86868B] w-9 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, safeDuration)}
                step={0.5}
                value={Math.min(currentTime, Math.max(1, safeDuration))}
                disabled={!currentSong}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek position"
                className="studio-slider flex-1"
              />
              <span className="font-mono text-[10px] tabular-nums text-[#86868B] w-9">
                {formatDuration(safeDuration)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Lyrics, Up Next, Volume */}
        <div className="flex items-center justify-end gap-1.5 w-[260px] shrink-0">
          <button
            type="button"
            onClick={() => onTogglePanel('lyrics')}
            aria-label="Toggle lyrics panel"
            className={`p-2 rounded-lg transition-colors ${
              rightPanel === 'lyrics'
                ? 'text-white bg-[#FA243C]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
            }`}
          >
            <MessageSquareQuote className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onTogglePanel('queue')}
            aria-label="Toggle queue panel"
            className={`p-2 rounded-lg transition-colors ${
              rightPanel === 'queue'
                ? 'text-white bg-[#FA243C]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 ml-1 w-28">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-1.5 text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
            >
              {muted || volume <= 0.001 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="studio-slider flex-1"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}

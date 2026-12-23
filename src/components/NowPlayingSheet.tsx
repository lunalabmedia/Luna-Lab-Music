import { useState } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Loader2,
  MessageSquareQuote,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { NavidromeLyrics, NavidromeSong, RepeatMode } from '../types/music';
import { formatDuration } from '../lib/validation';
import { Artwork } from './Artwork';

interface NowPlayingSheetProps {
  open: boolean;
  onClose: () => void;
  currentSong: NavidromeSong | null;
  streamTicket?: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  queue: NavidromeSong[];
  queueIndex: number;
  lyrics: NavidromeLyrics | null;
  lyricsLoading: boolean;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleStar: (song: NavidromeSong) => void;
  onJumpToQueue: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
}

export function NowPlayingSheet({
  open,
  onClose,
  currentSong,
  streamTicket,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  queue,
  queueIndex,
  lyrics,
  lyricsLoading,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleStar,
  onJumpToQueue,
  onRemoveFromQueue,
}: NowPlayingSheetProps) {
  const [tab, setTab] = useState<'player' | 'lyrics' | 'queue'>('player');

  if (!open || !currentSong) return null;

  const safeDuration = duration > 0 ? duration : currentSong.duration ?? 0;
  const currentMs = currentTime * 1000;
  let activeLyricIdx = -1;
  if (lyrics?.syncedLines?.length) {
    for (let i = 0; i < lyrics.syncedLines.length; i++) {
      if (lyrics.syncedLines[i].startMs <= currentMs + 200) {
        activeLyricIdx = i;
      } else {
        break;
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-[#0D0D0F] flex flex-col pt-safe pb-safe">
      {/* Header / Drag Handle */}
      <div className="px-5 pt-3 pb-2 flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close now playing"
          className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onToggleStar(currentSong)}
          aria-label={currentSong.starred ? 'Remove from favorites' : 'Add to favorites'}
          className={`w-10 h-10 -mr-2 rounded-full flex items-center justify-center transition-colors ${
            currentSong.starred ? 'text-[#FA243C]' : 'text-[#6E6E73] dark:text-[#98989D]'
          }`}
        >
          <Heart className={`w-5 h-5 ${currentSong.starred ? 'fill-[#FA243C]' : ''}`} />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex flex-col px-6 overflow-y-auto">
        {tab === 'player' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-7 max-w-md w-full mx-auto py-4">
            <div className="w-full max-w-[340px] aspect-square rounded-3xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
              <Artwork
                coverArtId={currentSong.coverArt}
                streamTicket={streamTicket}
                alt={currentSong.title}
                size={640}
                className="w-full h-full"
                rounded="lg"
              />
            </div>

            <div className="w-full space-y-1 text-left">
              <h2 className="font-display text-2xl font-bold text-[#1D1D1F] dark:text-white truncate">
                {currentSong.title}
              </h2>
              <p className="text-base text-[#FA243C] font-medium truncate">
                {currentSong.artist}
              </p>
              <p className="text-xs text-[#86868B] truncate">{currentSong.album}</p>
            </div>

            {/* Scrub Bar */}
            <div className="w-full space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, safeDuration)}
                step={0.5}
                value={Math.min(currentTime, Math.max(1, safeDuration))}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek position"
                className="studio-slider w-full"
              />
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#86868B]">
                <span>{formatDuration(currentTime)}</span>
                <span>-{formatDuration(Math.max(0, safeDuration - currentTime))}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="w-full flex items-center justify-between px-2">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                className={`p-3 rounded-full transition-colors ${
                  shuffle ? 'text-[#FA243C]' : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                <Shuffle className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous track"
                className="p-3 rounded-full text-[#1D1D1F] dark:text-white active:scale-95 transition-transform"
              >
                <SkipBack className="w-7 h-7 fill-current" />
              </button>

              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-18 h-18 rounded-full bg-[#FA243C] text-white shadow-lg flex items-center justify-center hover:bg-[#E01831] active:scale-95 transition-all"
              >
                {isPlaying ? (
                  <Pause className="w-8 h-8 fill-current" />
                ) : (
                  <Play className="w-8 h-8 fill-current ml-1" />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                className="p-3 rounded-full text-[#1D1D1F] dark:text-white active:scale-95 transition-transform"
              >
                <SkipForward className="w-7 h-7 fill-current" />
              </button>

              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label={`Repeat mode: ${repeatMode}`}
                className={`p-3 rounded-full transition-colors ${
                  repeatMode !== 'off' ? 'text-[#FA243C]' : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="w-5 h-5" />
                ) : (
                  <Repeat className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        )}

        {tab === 'lyrics' && (
          <div className="max-w-md w-full mx-auto py-4 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <Artwork
                coverArtId={currentSong.coverArt}
                streamTicket={streamTicket}
                alt={currentSong.title}
                size={120}
                className="w-12 h-12"
                rounded="sm"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1D1D1F] dark:text-white truncate">{currentSong.title}</p>
                <p className="text-xs text-[#FA243C] truncate">{currentSong.artist}</p>
              </div>
            </div>

            {lyricsLoading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#6E6E73]">
                <Loader2 className="w-5 h-5 animate-spin text-[#FA243C]" />
                Loading lyrics...
              </div>
            ) : lyrics?.syncedLines?.length ? (
              <div className="space-y-4 pb-8">
                {lyrics.syncedLines.map((line, i) => {
                  const isActive = i === activeLyricIdx;
                  return (
                    <button
                      key={`${line.startMs}-${i}`}
                      type="button"
                      onClick={() => onSeek(line.startMs / 1000)}
                      className={`block w-full text-left leading-snug transition-all ${
                        isActive
                          ? 'text-2xl font-bold text-[#FA243C]'
                          : 'text-xl font-semibold text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {line.value || ' '}
                    </button>
                  );
                })}
              </div>
            ) : lyrics?.text ? (
              <pre className="whitespace-pre-wrap font-sans text-lg font-medium text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed pb-8">
                {lyrics.text}
              </pre>
            ) : (
              <p className="py-16 text-center text-sm text-[#6E6E73] dark:text-[#98989D]">
                No lyrics available for this track.
              </p>
            )}
          </div>
        )}

        {tab === 'queue' && (
          <div className="max-w-md w-full mx-auto py-4 space-y-2 pb-8">
            <h3 className="text-xs font-semibold text-[#86868B] px-1">Up Next</h3>
            {queue.map((song, idx) => {
              const active = idx === queueIndex;
              return (
                <div
                  key={`${song.id}-sheet-${idx}`}
                  className={`flex items-center gap-3 p-2 rounded-xl ${
                    active ? 'bg-[#FA243C]/10' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onJumpToQueue(idx)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <Artwork
                      coverArtId={song.coverArt}
                      streamTicket={streamTicket}
                      alt={song.title}
                      size={96}
                      className="w-11 h-11"
                      rounded="sm"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          active ? 'text-[#FA243C]' : 'text-[#1D1D1F] dark:text-white'
                        }`}
                      >
                        {song.title}
                      </p>
                      <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
                        {song.artist}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(idx)}
                    aria-label={`Remove ${song.title}`}
                    className="p-2 text-[#86868B] hover:text-[#FA243C]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Tab Switcher */}
      <div className="shrink-0 px-6 py-4 flex items-center justify-center gap-8 border-t border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => setTab(tab === 'lyrics' ? 'player' : 'lyrics')}
          className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors ${
            tab === 'lyrics' ? 'text-[#FA243C]' : 'text-[#6E6E73] dark:text-[#98989D]'
          }`}
        >
          <MessageSquareQuote className="w-5 h-5" />
          <span>Lyrics</span>
        </button>

        <button
          type="button"
          onClick={() => setTab(tab === 'queue' ? 'player' : 'queue')}
          className={`flex flex-col items-center gap-1 text-[11px] font-medium transition-colors ${
            tab === 'queue' ? 'text-[#FA243C]' : 'text-[#6E6E73] dark:text-[#98989D]'
          }`}
        >
          <ListMusic className="w-5 h-5" />
          <span>Up Next</span>
        </button>
      </div>
    </div>
  );
}

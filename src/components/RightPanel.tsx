import { X, Trash2, Play, Loader2 } from 'lucide-react';
import type { NavidromeLyrics, NavidromeSong } from '../types/music';
import { formatDuration } from '../lib/validation';
import { Artwork } from './Artwork';

interface RightPanelProps {
  mode: 'queue' | 'lyrics';
  queue: NavidromeSong[];
  queueIndex: number;
  currentSong: NavidromeSong | null;
  currentTime: number;
  lyrics: NavidromeLyrics | null;
  lyricsLoading: boolean;
  streamTicket?: string;
  onClose: () => void;
  onSwitchMode: (mode: 'queue' | 'lyrics') => void;
  onJumpToQueue: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
  onSeek: (time: number) => void;
}

export function RightPanel({
  mode,
  queue,
  queueIndex,
  currentSong,
  currentTime,
  lyrics,
  lyricsLoading,
  streamTicket,
  onClose,
  onSwitchMode,
  onJumpToQueue,
  onRemoveFromQueue,
  onClearQueue,
  onSeek,
}: RightPanelProps) {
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
    <aside className="w-80 shrink-0 hidden lg:flex flex-col bg-[#F7F7FA]/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border-l border-black/[0.08] dark:border-white/[0.10] overflow-hidden">
      <div className="px-4 py-3.5 border-b border-black/[0.08] dark:border-white/[0.10] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-black/[0.05] dark:bg-white/[0.08] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => onSwitchMode('queue')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              mode === 'queue'
                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            Up Next
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('lyrics')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              mode === 'lyrics'
                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-xs'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            Lyrics
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="p-1.5 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {mode === 'queue' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {queue.length > 0 && (
            <div className="px-2 py-1 flex items-center justify-between text-xs text-[#86868B]">
              <span className="font-mono tabular-nums">{queue.length} tracks</span>
              <button
                type="button"
                onClick={onClearQueue}
                className="font-medium text-[#FA243C] hover:underline transition-colors"
              >
                Clear
              </button>
            </div>
          )}

          {!queue.length ? (
            <div className="py-12 px-4 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
              Play an album or track to build your queue.
            </div>
          ) : (
            queue.map((song, idx) => {
              const active = idx === queueIndex;
              return (
                <div
                  key={`${song.id}-q-${idx}`}
                  className={`group flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                    active
                      ? 'bg-[#FA243C]/10 dark:bg-[#FA243C]/18'
                      : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onJumpToQueue(idx)}
                    className="relative shrink-0"
                    aria-label={`Play ${song.title}`}
                  >
                    <Artwork
                      coverArtId={song.coverArt}
                      streamTicket={streamTicket}
                      alt={song.title}
                      size={96}
                      className="w-10 h-10"
                      rounded="sm"
                    />
                    <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 rounded-md flex items-center justify-center transition-opacity">
                      <Play className="w-3.5 h-3.5 text-white fill-white" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpToQueue(idx)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div
                      className={`text-xs font-semibold truncate ${
                        active ? 'text-[#FA243C]' : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                      }`}
                    >
                      {song.title}
                    </div>
                    <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">{song.artist}</div>
                  </button>
                  <span className="font-mono text-[11px] tabular-nums text-[#86868B] group-hover:hidden">
                    {formatDuration(song.duration)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(idx)}
                    aria-label={`Remove ${song.title} from queue`}
                    className="hidden group-hover:inline-flex p-1 text-[#86868B] hover:text-[#FA243C]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!currentSong ? (
            <div className="py-12 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
              Start playing a track to view lyrics.
            </div>
          ) : lyricsLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#6E6E73] dark:text-[#98989D]">
              <Loader2 className="w-4 h-4 animate-spin text-[#FA243C]" />
              Loading lyrics...
            </div>
          ) : lyrics?.syncedLines?.length ? (
            <div className="space-y-4">
              <div className="pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
                <p className="text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{currentSong.title}</p>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">{currentSong.artist}</p>
              </div>
              <div className="space-y-3">
                {lyrics.syncedLines.map((line, i) => {
                  const isActive = i === activeLyricIdx;
                  return (
                    <button
                      key={`${line.startMs}-${i}`}
                      type="button"
                      onClick={() => onSeek(line.startMs / 1000)}
                      className={`block w-full text-left leading-snug transition-all ${
                        isActive
                          ? 'text-lg font-bold text-[#FA243C]'
                          : 'text-[15px] font-medium text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      {line.value || ' '}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : lyrics?.text ? (
            <div className="space-y-3">
              <div className="pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
                <p className="text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{currentSong.title}</p>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">{currentSong.artist}</p>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[15px] text-[#3A3A3C] dark:text-[#E5E5EA] leading-relaxed">
                {lyrics.text}
              </pre>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
              No lyrics found for this track.
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

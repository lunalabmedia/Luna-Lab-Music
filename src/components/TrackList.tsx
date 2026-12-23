import { useState } from 'react';
import {
  Heart,
  ListPlus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { NavidromePlaylist, NavidromeSong } from '../types/music';
import { formatDuration } from '../lib/validation';
import { Artwork } from './Artwork';

interface TrackListProps {
  songs: NavidromeSong[];
  streamTicket?: string;
  currentSongId?: string;
  isPlaying: boolean;
  showCover?: boolean;
  showAlbum?: boolean;
  showIndexNumbers?: boolean;
  playlists: NavidromePlaylist[];
  onPlaySong: (song: NavidromeSong, index: number) => void;
  onTogglePlayPause: () => void;
  onToggleStar: (song: NavidromeSong) => void;
  onAddToQueue: (song: NavidromeSong) => void;
  onAddToPlaylist: (playlistId: string, song: NavidromeSong) => void;
  onRemoveFromPlaylist?: (index: number) => void;
  onOpenAlbum?: (albumId: string) => void;
  onOpenArtist?: (artistId: string) => void;
}

export function TrackList({
  songs,
  streamTicket,
  currentSongId,
  isPlaying,
  showCover = true,
  showAlbum = true,
  showIndexNumbers = true,
  playlists,
  onPlaySong,
  onTogglePlayPause,
  onToggleStar,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onOpenAlbum,
  onOpenArtist,
}: TrackListProps) {
  const [openMenuIndex, setOpenMenuIndex] = useState<number | null>(null);

  if (!songs.length) {
    return (
      <div className="py-12 text-center text-sm text-[#6E6E73] dark:text-[#98989D]">
        No tracks available here yet.
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left min-w-[320px]">
        <thead>
          <tr className="border-b border-black/[0.08] dark:border-white/[0.10] text-xs font-medium text-[#86868B]">
            <th className="py-2.5 pl-2 pr-2 w-10 text-right font-normal">#</th>
            <th className="py-2.5 px-2.5 font-normal">Title</th>
            {showAlbum && <th className="py-2.5 px-3 font-normal hidden md:table-cell">Album</th>}
            <th className="py-2.5 px-3 font-normal hidden lg:table-cell w-28">Format</th>
            <th className="py-2.5 px-2 w-10 font-normal" aria-label="Favorite" />
            <th className="py-2.5 px-2.5 font-normal text-right w-16 hidden sm:table-cell">Time</th>
            <th className="py-2.5 pl-1 pr-2 w-10 font-normal" aria-label="Actions" />
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
          {songs.map((song, idx) => {
            const isCurrent = currentSongId === song.id;
            const isStarred = Boolean(song.starred);
            const menuOpen = openMenuIndex === idx;

            return (
              <tr
                key={`${song.id}-${idx}`}
                className={`group transition-colors ${
                  isCurrent
                    ? 'bg-[#FA243C]/[0.07] dark:bg-[#FA243C]/[0.14]'
                    : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.04]'
                }`}
              >
                <td className="py-2 pl-2 pr-2 text-right font-mono text-xs tabular-nums w-10">
                  <button
                    type="button"
                    onClick={() => (isCurrent ? onTogglePlayPause() : onPlaySong(song, idx))}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
                    aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="w-3.5 h-3.5 text-[#FA243C] fill-[#FA243C]" />
                    ) : (
                      <>
                        <span className={`group-hover:hidden ${isCurrent ? 'text-[#FA243C] font-semibold' : ''}`}>
                          {showIndexNumbers ? song.track ?? idx + 1 : idx + 1}
                        </span>
                        <Play className="w-3.5 h-3.5 hidden group-hover:block text-[#FA243C] fill-[#FA243C]" />
                      </>
                    )}
                  </button>
                </td>

                <td className="py-2 px-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {showCover && (
                      <button
                        type="button"
                        onClick={() => (isCurrent ? onTogglePlayPause() : onPlaySong(song, idx))}
                        className="shrink-0"
                        aria-label={`Play ${song.title}`}
                      >
                        <Artwork
                          coverArtId={song.coverArt}
                          streamTicket={streamTicket}
                          alt={song.album || song.title}
                          size={120}
                          className="w-10 h-10 shadow-xs"
                          rounded="sm"
                        />
                      </button>
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => (isCurrent ? onTogglePlayPause() : onPlaySong(song, idx))}
                        className={`block text-[14px] font-medium truncate text-left max-w-[200px] sm:max-w-[320px] md:max-w-[380px] transition-colors ${
                          isCurrent
                            ? 'text-[#FA243C]'
                            : 'text-[#1D1D1F] dark:text-[#F5F5F7] hover:text-[#FA243C]'
                        }`}
                      >
                        {song.title}
                      </button>
                      <div className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate max-w-[200px] sm:max-w-[320px] md:max-w-[380px]">
                        {song.artistId && onOpenArtist ? (
                          <button
                            type="button"
                            onClick={() => onOpenArtist(song.artistId!)}
                            className="hover:text-[#FA243C] hover:underline transition-colors"
                          >
                            {song.artist}
                          </button>
                        ) : (
                          song.artist
                        )}
                      </div>
                    </div>
                  </div>
                </td>

                {showAlbum && (
                  <td className="py-2 px-3 hidden md:table-cell text-sm text-[#6E6E73] dark:text-[#98989D] max-w-[220px] truncate">
                    {song.albumId && onOpenAlbum ? (
                      <button
                        type="button"
                        onClick={() => onOpenAlbum(song.albumId!)}
                        className="hover:text-[#1D1D1F] dark:hover:text-white hover:underline truncate max-w-full text-left transition-colors"
                      >
                        {song.album}
                      </button>
                    ) : (
                      song.album
                    )}
                  </td>
                )}

                <td className="py-2 px-3 hidden lg:table-cell text-xs font-mono tabular-nums text-[#86868B] whitespace-nowrap">
                  {song.suffix ? song.suffix.toUpperCase() : '—'}
                  {song.bitRate ? ` · ${song.bitRate}` : ''}
                </td>

                <td className="py-2 px-2 text-center">
                  <button
                    type="button"
                    onClick={() => onToggleStar(song)}
                    aria-label={isStarred ? `Remove ${song.title} from favorites` : `Save ${song.title} to favorites`}
                    className={`p-1.5 rounded-md transition-colors ${
                      isStarred
                        ? 'text-[#FA243C]'
                        : 'text-[#86868B] opacity-60 group-hover:opacity-100 hover:text-[#FA243C]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isStarred ? 'fill-[#FA243C]' : ''}`} />
                  </button>
                </td>

                <td className="py-2 px-2.5 text-right font-mono text-xs tabular-nums text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap hidden sm:table-cell">
                  {formatDuration(song.duration)}
                </td>

                <td className="py-2 pl-1 pr-2 text-right relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenuIndex(menuOpen ? null : idx)}
                    aria-label={`More actions for ${song.title}`}
                    className="p-1.5 rounded-md text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {menuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setOpenMenuIndex(null)}
                        aria-hidden="true"
                      />
                      <div className="absolute right-2 top-10 z-40 w-52 bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.12] rounded-2xl shadow-xl py-1.5 text-left">
                        <button
                          type="button"
                          onClick={() => {
                            onAddToQueue(song);
                            setOpenMenuIndex(null);
                          }}
                          className="w-full px-3.5 py-2 text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                        >
                          <ListPlus className="w-3.5 h-3.5 text-[#FA243C]" />
                          Play next / Add to queue
                        </button>

                        {playlists.length > 0 && (
                          <>
                            <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />
                            <div className="px-3.5 py-1 text-[11px] text-[#86868B]">
                              Add to playlist
                            </div>
                            <div className="max-h-40 overflow-y-auto">
                              {playlists.map((pl) => (
                                <button
                                  key={pl.id}
                                  type="button"
                                  onClick={() => {
                                    onAddToPlaylist(pl.id, song);
                                    setOpenMenuIndex(null);
                                  }}
                                  className="w-full px-3.5 py-1.5 text-xs text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2 truncate"
                                >
                                  <Plus className="w-3 h-3 text-[#86868B] shrink-0" />
                                  <span className="truncate">{pl.name}</span>
                                </button>
                              ))}
                            </div>
                          </>
                        )}

                        {onRemoveFromPlaylist && (
                          <>
                            <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />
                            <button
                              type="button"
                              onClick={() => {
                                onRemoveFromPlaylist(idx);
                                setOpenMenuIndex(null);
                              }}
                              className="w-full px-3.5 py-2 text-xs text-[#FA243C] hover:bg-[#FA243C]/10 flex items-center gap-2.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove from playlist
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

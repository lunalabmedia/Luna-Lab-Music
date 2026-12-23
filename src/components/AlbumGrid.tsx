import { Play } from 'lucide-react';
import type { NavidromeAlbum } from '../types/music';
import { Artwork } from './Artwork';

interface AlbumGridProps {
  albums: NavidromeAlbum[];
  streamTicket?: string;
  onOpenAlbum: (albumId: string) => void;
  onPlayAlbum: (albumId: string) => void;
  emptyMessage?: string;
  columnsClass?: string;
}

export function AlbumGrid({
  albums,
  streamTicket,
  onOpenAlbum,
  onPlayAlbum,
  emptyMessage = 'No albums found.',
  columnsClass = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5',
}: AlbumGridProps) {
  if (!albums.length) {
    return (
      <div className="py-10 text-sm text-[#6E6E73] dark:text-[#98989D]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={`grid ${columnsClass} gap-x-5 gap-y-7`}>
      {albums.map((album) => (
        <div key={album.id} className="group flex flex-col gap-2 min-w-0">
          <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F2F2F7] dark:bg-[#1C1C1E] shadow-[0_4px_14px_rgba(0,0,0,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)] transition-shadow duration-300 group-hover:shadow-[0_10px_24px_rgba(0,0,0,0.14)]">
            <button
              type="button"
              onClick={() => onOpenAlbum(album.id)}
              className="block w-full h-full text-left"
              aria-label={`Open album ${album.name}`}
            >
              <Artwork
                coverArtId={album.coverArt}
                streamTicket={streamTicket}
                alt={album.name}
                size={420}
                className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                rounded="lg"
              />
            </button>
            <button
              type="button"
              onClick={() => onPlayAlbum(album.id)}
              aria-label={`Play ${album.name}`}
              className="absolute right-2.5 bottom-2.5 w-10 h-10 rounded-full bg-white/95 dark:bg-[#1C1C1E]/95 text-[#FA243C] shadow-md backdrop-blur-sm flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0 transition-all hover:bg-[#FA243C] hover:text-white"
            >
              <Play className="w-4 h-4 fill-current ml-0.5" />
            </button>
          </div>
          <div className="min-w-0 space-y-0.5 pt-0.5">
            <button
              type="button"
              onClick={() => onOpenAlbum(album.id)}
              className="block text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate w-full text-left hover:text-[#FA243C] transition-colors"
            >
              {album.name}
            </button>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
              {album.artist}
              {album.year ? ` · ${album.year}` : ''}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

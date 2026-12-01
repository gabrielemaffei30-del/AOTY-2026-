import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { Album } from '../types/album';

interface AlbumCoverProps {
  album: Pick<Album, 'title' | 'artist' | 'coverUrl' | 'coverAccent' | 'coverMotif'>;
  sizeClass?: string;
  roundedClass?: string;
  priority?: boolean;
}

export function AlbumCover({
  album,
  sizeClass = 'w-20 h-20',
  roundedClass = 'rounded-xl',
  priority = false,
}: AlbumCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [album.coverUrl]);

  if (album.coverUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} relative shrink-0 overflow-hidden bg-[#18181F] border border-white/10 shadow-sm`}
      >
        <img
          src={album.coverUrl}
          alt={`Copertina ufficiale di ${album.title} di ${album.artist}`}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${roundedClass} relative shrink-0 overflow-hidden border border-white/10 flex flex-col justify-between p-2.5 select-none bg-[#16161D]`}
      aria-label={`Copertina dell'album ${album.title}`}
    >
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r="46"
          fill="none"
          stroke={album.coverAccent}
          strokeWidth="1.2"
          opacity="0.32"
        />
        <circle
          cx="60"
          cy="60"
          r="26"
          fill={album.coverAccent}
          opacity="0.14"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-end">
        <Disc3
          className="w-3.5 h-3.5 opacity-75"
          style={{ color: album.coverAccent }}
          aria-hidden="true"
        />
      </div>

      <div className="relative z-10">
        <p className="font-display text-[11px] leading-tight font-semibold text-zinc-100 line-clamp-2">
          {album.title}
        </p>
      </div>
    </div>
  );
}

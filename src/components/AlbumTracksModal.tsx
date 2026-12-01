import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Disc3,
  ListMusic,
  Pause,
  Play,
  Volume2,
  X,
} from 'lucide-react';
import type { AlbumTrack, RankedAlbum } from '../types/album';
import { formatTrackDuration } from '../utils/albumVerify';
import { AlbumCover } from './AlbumCover';

interface AlbumTracksModalProps {
  album: RankedAlbum | null;
  onClose: () => void;
  onToggleVote: (albumId: string) => void;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const rounded = Math.floor(sec);
  const mins = Math.floor(rounded / 60);
  const rem = rounded % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function AlbumTracksModal({
  album,
  onClose,
  onToggleVote,
}: AlbumTracksModalProps) {
  const [tracks, setTracks] = useState<AlbumTrack[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [previewDuration, setPreviewDuration] = useState<number>(30);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setActiveTrackId(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setPreviewDuration(30);
  };

  useEffect(() => {
    stopAudio();
    if (!album) {
      setTracks([]);
      setError(null);
      setAudioError(null);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setAudioError(null);

    const params = new URLSearchParams({
      catalogId: album.verifiedCatalogId ?? '',
      title: album.title,
      artist: album.artist,
    });

    fetch(`/api/albums/tracks?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as {
          tracks?: AlbumTrack[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Impossibile caricare la scaletta.');
        }
        setTracks(Array.isArray(data.tracks) ? data.tracks : []);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : 'Impossibile recuperare le tracce dell’album.'
        );
        setTracks([]);
        setIsLoading(false);
      });

    return () => {
      controller.abort();
      stopAudio();
    };
  }, [album?.id]);

  useEffect(() => {
    if (!album) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [album, onClose]);

  if (!album) return null;

  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;
  const hasMultipleDiscs = tracks.some((t) => t.discNumber > 1);
  const previewableCount = tracks.filter((t) => Boolean(t.previewUrl)).length;

  const handleToggleTrackPreview = async (track: AlbumTrack) => {
    if (!track.previewUrl) return;
    const audio = audioRef.current;
    if (!audio) return;

    setAudioError(null);

    if (activeTrackId === track.id) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setAudioError('Riproduzione bloccata dal browser. Riprova a premere Play.');
          setIsPlaying(false);
        }
      }
      return;
    }

    audio.pause();
    audio.src = track.previewUrl;
    audio.currentTime = 0;
    setActiveTrackId(track.id);
    setCurrentTime(0);
    setPreviewDuration(30);

    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setAudioError('Anteprima audio non disponibile per questo brano.');
      setIsPlaying(false);
    }
  };

  const handleSeek = (nextSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = nextSeconds;
    setCurrentTime(nextSeconds);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracks-modal-title"
    >
      <div className="w-full max-w-2xl bg-[#121217] border border-white/10 rounded-2xl p-5 sm:p-7 shadow-2xl max-h-[88vh] flex flex-col gap-4">
        <audio
          ref={audioRef}
          preload="none"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setPreviewDuration(dur);
            }
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onError={() => {
            setIsPlaying(false);
            setAudioError('Anteprima audio momentaneamente non disponibile per questo brano.');
          }}
        />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AlbumCover
              album={album}
              sizeClass="w-14 h-14 sm:w-16 sm:h-16"
              roundedClass="rounded-xl"
              priority
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#60A5FA] uppercase tracking-wider">
                <ListMusic className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Scaletta & Anteprima Audio</span>
              </div>
              <h2
                id="tracks-modal-title"
                className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-white truncate"
              >
                {album.title}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {album.artist} · <span className="tabular-nums">{album.year}</span> ·{' '}
                <span className="tabular-nums">
                  {tracks.length > 0 ? tracks.length : album.tracksCount} tracce
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleVote(album.id)}
              aria-pressed={album.hasVoted}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                album.hasVoted
                  ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                  : 'bg-white text-zinc-950 hover:bg-zinc-200'
              }`}
            >
              {album.hasVoted ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{album.hasVoted ? 'Votato' : 'Vota'}</span>
              <span className="font-mono tabular-nums opacity-85">{album.votes}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi scaletta tracce"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Sub-info */}
        {!isLoading && tracks.length > 0 && (
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
            <span>
              {previewableCount > 0
                ? 'Premi Play su un brano per ascoltare un estratto di 30 secondi.'
                : 'Scaletta completa dell’album.'}
            </span>
            {previewableCount > 0 && (
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                {previewableCount}/{tracks.length} anteprime
              </span>
            )}
          </div>
        )}

        {audioError && (
          <p
            role="status"
            className="text-xs font-medium text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-2"
          >
            {audioError}
          </p>
        )}

        {/* Tracklist Body */}
        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-1.5 min-h-[180px]">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-zinc-400">
              <Disc3 className="w-5 h-5 text-[#60A5FA] animate-spin" aria-hidden="true" />
              <span>Caricamento tracce e anteprime audio...</span>
            </div>
          ) : error ? (
            <div className="py-10 px-4 text-center text-sm text-red-300 bg-red-950/30 border border-red-500/30 rounded-xl">
              {error}
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-10 px-4 text-center text-sm text-zinc-400 bg-[#18181F] border border-white/[0.06] rounded-xl">
              Scaletta non disponibile nei cataloghi musicali per questo album.
            </div>
          ) : (
            tracks.map((track, idx) => {
              const prevDisc = idx > 0 ? tracks[idx - 1].discNumber : null;
              const showDiscHeader = hasMultipleDiscs && track.discNumber !== prevDisc;
              const isCurrent = activeTrackId === track.id;
              const isTrackPlaying = isCurrent && isPlaying;
              const trackNumFormatted = String(track.trackNumber).padStart(2, '0');

              return (
                <div key={track.id} className="flex flex-col gap-1.5">
                  {showDiscHeader && (
                    <div className="pt-2 pb-1 px-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Disco {track.discNumber}
                    </div>
                  )}

                  <div
                    data-testid={`track-row-${track.id}`}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 border transition-colors ${
                      isCurrent
                        ? 'bg-[#171B28] border-[#3B82F6]/50'
                        : 'bg-[#18181F] border-white/[0.05] hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`w-6 font-mono text-xs tabular-nums shrink-0 ${
                          isCurrent ? 'text-[#60A5FA] font-semibold' : 'text-zinc-500'
                        }`}
                      >
                        {trackNumFormatted}
                      </span>

                      {track.previewUrl ? (
                        <button
                          type="button"
                          onClick={() => void handleToggleTrackPreview(track)}
                          aria-label={
                            isTrackPlaying
                              ? `Metti in pausa anteprima di ${track.title}`
                              : `Ascolta anteprima di ${track.title}`
                          }
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                            isTrackPlaying
                              ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                              : 'bg-[#22222C] text-zinc-200 hover:bg-[#3B82F6] hover:text-white'
                          }`}
                        >
                          {isTrackPlaying ? (
                            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        <span
                          title="Anteprima non disponibile"
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#1E1E26] text-zinc-600"
                        >
                          <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium truncate ${
                            isCurrent ? 'text-white' : 'text-zinc-100'
                          }`}
                        >
                          {track.title}
                        </p>
                        {track.artist &&
                          track.artist.toLowerCase() !== album.artist.toLowerCase() && (
                            <p className="text-xs text-zinc-400 truncate">{track.artist}</p>
                          )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {!track.previewUrl && (
                        <span className="hidden sm:inline text-[11px] text-zinc-500">
                          Solo titolo
                        </span>
                      )}
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        {formatTrackDuration(track.durationMs)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Active Preview Mini-Player */}
        {activeTrack && (
          <div
            data-testid="track-preview-player"
            className="bg-[#181B26] border border-[#3B82F6]/35 rounded-xl px-4 py-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Volume2 className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    Anteprima · {activeTrack.title}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                  {formatSeconds(currentTime)} / {formatSeconds(previewDuration)}
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleTrackPreview(activeTrack)}
                  aria-label={isPlaying ? 'Pausa anteprima' : 'Riprendi anteprima'}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md cursor-pointer"
                >
                  {isPlaying ? 'Pausa' : 'Play'}
                </button>
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={previewDuration > 0 ? previewDuration : 30}
              step={0.1}
              value={Math.min(currentTime, previewDuration || 30)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Posizione anteprima audio"
              className="w-full accent-[#3B82F6] h-1.5 cursor-pointer"
            />
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => onToggleVote(album.id)}
            aria-pressed={album.hasVoted}
            className={`sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              album.hasVoted
                ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                : 'bg-white text-zinc-950 hover:bg-zinc-200'
            }`}
          >
            {album.hasVoted ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{album.hasVoted ? 'Votato' : 'Vota'}</span>
            <span className="font-mono tabular-nums opacity-85">{album.votes}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-4 py-2 text-xs font-medium text-zinc-300 border border-white/10 hover:border-white/25 rounded-lg cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}

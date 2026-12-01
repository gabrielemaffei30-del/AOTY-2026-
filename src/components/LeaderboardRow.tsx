import { useState } from 'react';
import { ArrowUp, Check, ListMusic, MessageSquare, Pencil, Trash2, Users } from 'lucide-react';
import { motion } from 'motion/react';
import type { RankedAlbum } from '../types/album';
import { AlbumCover } from './AlbumCover';

interface LeaderboardRowProps {
  album: RankedAlbum;
  maxVotes: number;
  isSelected: boolean;
  isAdmin?: boolean;
  onToggleVote: (albumId: string) => void;
  onSelectAlbum: (albumId: string) => void;
  onOpenTracks?: (album: RankedAlbum) => void;
  onDeleteAlbum?: (albumId: string) => void;
  onInspectVoters?: (album: RankedAlbum) => void;
  onEditAlbum?: (album: RankedAlbum) => void;
}

export function LeaderboardRow({
  album,
  maxVotes,
  isSelected,
  isAdmin = false,
  onToggleVote,
  onSelectAlbum,
  onOpenTracks,
  onDeleteAlbum,
  onInspectVoters,
  onEditAlbum,
}: LeaderboardRowProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rankFormatted = String(album.rank).padStart(2, '0');
  const progressPercent = maxVotes > 0 ? Math.max(4, Math.round((album.votes / maxVotes) * 100)) : 0;

  return (
    <motion.li
      layout
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      data-testid={`album-row-${album.id}`}
      className={`rounded-xl border transition-colors duration-150 ${
        isSelected
          ? 'bg-[#171720] border-[#3B82F6]/50'
          : 'bg-[#121217] border-white/[0.08] hover:bg-[#16161D] hover:border-white/15'
      }`}
    >
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
        {/* Rank + Cover + Info */}
        <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
          <div className="w-8 shrink-0 pt-1 sm:pt-0">
            <span
              className={`font-mono text-lg sm:text-xl font-semibold tabular-nums ${
                album.rank === 1 ? 'text-[#60A5FA]' : 'text-zinc-500'
              }`}
            >
              {rankFormatted}
            </span>
          </div>

          <AlbumCover album={album} sizeClass="w-18 h-18 sm:w-22 sm:h-22" roundedClass="rounded-xl" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="font-display text-lg font-bold text-white leading-snug">
                <button
                  type="button"
                  onClick={() => onSelectAlbum(album.id)}
                  className="text-left hover:text-[#60A5FA] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                >
                  {album.title}
                </button>
              </h3>
              <span className="text-sm font-medium text-zinc-300">{album.artist}</span>
            </div>

            <p className="mt-1 text-xs text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="tabular-nums">{album.year}</span>
              <span aria-hidden="true">·</span>
              <span>{album.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{album.tracksCount} tracce</span>
            </p>

            {/* Clean inline vote share bar */}
            <div className="mt-3 flex items-center gap-3 max-w-md">
              <div
                className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden"
                aria-hidden="true"
              >
                <div
                  className={`h-full rounded-full transition-transform duration-200 origin-left ${
                    album.rank === 1 ? 'bg-[#3B82F6]' : 'bg-zinc-400'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                {album.voteShare}%
              </span>
            </div>
          </div>
        </div>

        {/* Actions: Admin controls + Comment trigger + Vote button */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0 shrink-0">
          {isAdmin && (
            <div className="flex items-center gap-1.5">
              {onInspectVoters && (
                <button
                  type="button"
                  onClick={() => onInspectVoters(album)}
                  aria-label={`Vedi chi ha votato ${album.title}`}
                  title={`Vedi chi ha votato (${album.votes})`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-zinc-300 hover:text-white bg-[#1A1A22] border border-white/10 hover:border-[#3B82F6]/60 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                >
                  <Users className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span className="hidden xl:inline">Votanti</span>
                </button>
              )}

              {onEditAlbum && (
                <button
                  type="button"
                  onClick={() => onEditAlbum(album)}
                  aria-label={`Modifica dettagli di ${album.title}`}
                  title={`Modifica ${album.title}`}
                  className="p-2 text-zinc-300 hover:text-white bg-[#1A1A22] border border-white/10 hover:border-white/25 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}

              {onDeleteAlbum && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-1 bg-red-950/50 border border-red-500/40 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDeleteAlbum(album.id);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
                    >
                      Conferma
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-1.5 text-[11px] font-medium text-zinc-300 hover:text-white rounded-md cursor-pointer"
                    >
                      Annulla
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label={`Elimina ${album.title}`}
                    title={`Elimina ${album.title}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-zinc-300 hover:text-red-300 bg-[#1A1A22] border border-white/10 hover:border-red-500/40 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Elimina</span>
                  </button>
                )
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            {onOpenTracks && (
              <button
                type="button"
                onClick={() => onOpenTracks(album)}
                aria-label={`Tracce e anteprime di ${album.title}`}
                title={`Leggi tracce e ascolta anteprime di ${album.title}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/10 bg-[#1A1A22] text-zinc-300 hover:border-[#3B82F6]/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
              >
                <ListMusic className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
                <span>Tracce</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectAlbum(album.id)}
              aria-label={`Commenti per ${album.title} (${album.commentCount})`}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                isSelected
                  ? 'border-[#3B82F6] bg-[#1E293B] text-white'
                  : 'border-white/10 bg-[#1A1A22] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">{album.commentCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleVote(album.id)}
              aria-label={
                album.hasVoted
                  ? `Rimuovi voto per ${album.title}`
                  : `Vota ${album.title}`
              }
              aria-pressed={album.hasVoted}
              className={`inline-flex items-center justify-center gap-2 min-w-[116px] px-4 py-2 text-xs font-semibold rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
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
              <span className="font-mono tabular-nums opacity-85">
                {album.votes}
              </span>
            </button>
          </div>
        </div>
      </div>
    </motion.li>
  );
}

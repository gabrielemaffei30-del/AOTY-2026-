import type { User } from 'firebase/auth';
import { ArrowUpRight, Check, ListMusic, Lock, MessageSquare, Plus } from 'lucide-react';
import type { LeaderboardStats, RankedAlbum } from '../types/album';
import { MAX_VOTES_PER_USER } from '../utils/ranking';
import { AlbumCover } from './AlbumCover';

interface HeroSectionProps {
  leaderAlbum: RankedAlbum | undefined;
  isLoading: boolean;
  user: User | null;
  isAdmin: boolean;
  stats: LeaderboardStats;
  userVotesCount: number;
  onToggleVote: (albumId: string) => void;
  onSelectForComments: (albumId: string) => void;
  onOpenTracks?: (album: RankedAlbum) => void;
  onOpenNominate: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function HeroSection({
  leaderAlbum,
  isLoading,
  user,
  isAdmin,
  stats,
  userVotesCount,
  onToggleVote,
  onSelectForComments,
  onOpenTracks,
  onOpenNominate,
  onSignIn,
  onSignOut,
}: HeroSectionProps) {
  const remainingVotes = Math.max(0, MAX_VOTES_PER_USER - userVotesCount);

  return (
    <section id="top" className="border-b border-white/[0.08] bg-[#09090B]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-8 sm:pt-14 sm:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left typographic column */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium tracking-wide text-zinc-400 mb-4">
                <span>Edizione 2026</span>
                <span aria-hidden="true">·</span>
                <span>Votazione Aperta</span>
                <span aria-hidden="true">·</span>
                <span>Classifica Live</span>
              </div>

              <h1
                className="font-display text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.04] tracking-tight font-bold text-white max-w-2xl"
                style={{ textWrap: 'balance' }}
              >
                Qual è il miglior album del 2026? Votalo ora.
              </h1>

              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-zinc-300 max-w-[58ch]">
                Hai{' '}
                <strong className="font-semibold text-white">{MAX_VOTES_PER_USER} voti</strong>{' '}
                per spingere i tuoi dischi preferiti fino al primo posto. Accedi in un clic con Google, esprimi le tue preferenze e lascia la tua recensione alla community.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#classifica"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
              >
                Vota in classifica
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>

              <span className="text-sm text-zinc-400 tabular-nums" data-testid="remaining-votes">
                Preferenze rimaste:{' '}
                <strong className="font-mono font-semibold text-white">
                  {remainingVotes}/{MAX_VOTES_PER_USER}
                </strong>
              </span>

              {user && (
                <div className="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="text-xs font-medium text-zinc-400 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Esci ({user.displayName?.split(' ')[0] || 'Account'})
                  </button>
                  {isAdmin && (
                    <span
                      data-testid="admin-mode-indicator"
                      className="font-mono text-[11px] font-medium text-[#60A5FA]"
                    >
                      · Modalità Admin
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right focal #1 live leader card */}
          <div className="lg:col-span-5 flex">
            {leaderAlbum ? (
              <div className="w-full bg-[#121217] border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <span className="font-mono text-xs font-semibold tracking-wider text-[#60A5FA] uppercase">
                    01 · In Testa Ora
                  </span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    {leaderAlbum.voteShare}% dei voti
                  </span>
                </div>

                <div className="flex items-start gap-4">
                  <AlbumCover
                    album={leaderAlbum}
                    sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                    roundedClass="rounded-xl"
                    priority
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                      {leaderAlbum.title}
                    </h2>
                    <p className="mt-1 text-sm font-medium text-zinc-300">
                      {leaderAlbum.artist}
                    </p>
                    <p className="mt-2 text-xs text-zinc-400">
                      <span className="tabular-nums">{leaderAlbum.year}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{leaderAlbum.label}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{leaderAlbum.tracksCount} tracce</span>
                    </p>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-zinc-400 line-clamp-2">
                  {leaderAlbum.description}
                </p>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                  <div className="font-mono text-sm text-white tabular-nums">
                    <span className="font-semibold text-lg">{leaderAlbum.votes}</span>{' '}
                    <span className="text-xs text-zinc-400">voti</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {onOpenTracks && (
                      <button
                        type="button"
                        onClick={() => onOpenTracks(leaderAlbum)}
                        aria-label={`Tracce e anteprime di ${leaderAlbum.title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-[#1A1A22] border border-white/10 hover:border-[#3B82F6]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ListMusic className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
                        <span>Tracce</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectForComments(leaderAlbum.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-[#1A1A22] border border-white/10 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="tabular-nums">{leaderAlbum.commentCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleVote(leaderAlbum.id)}
                      aria-pressed={leaderAlbum.hasVoted}
                      aria-label={
                        leaderAlbum.hasVoted
                          ? `Rimuovi voto per ${leaderAlbum.title}`
                          : `Vota ${leaderAlbum.title} al primo posto`
                      }
                      className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        leaderAlbum.hasVoted
                          ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                          : 'bg-white text-zinc-950 hover:bg-zinc-200'
                      }`}
                    >
                      {leaderAlbum.hasVoted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      {leaderAlbum.hasVoted ? 'Votato' : 'Vota #1'}
                    </button>
                  </div>
                </div>
              </div>
            ) : isLoading ? (
              <div className="w-full bg-[#121217] border border-white/[0.08] rounded-2xl p-6 flex items-center justify-center text-sm text-zinc-400">
                Caricamento classifica...
              </div>
            ) : (
              <div
                data-testid="hero-empty-card"
                className="w-full bg-[#121217] border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <span className="font-mono text-xs font-semibold tracking-wider text-[#60A5FA] uppercase">
                    01 · Primo Posto Libero
                  </span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    0 album
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    La sfida sta per iniziare
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {isAdmin
                      ? 'La graduatoria è pronta: pubblica il primo album in gara per aprire subito le votazioni.'
                      : 'I primi album in gara stanno per arrivare. Torna tra poco per votare i tuoi preferiti e lasciare un commento.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.08]">
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={onOpenNominate}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Pubblica il primo album
                    </button>
                  ) : !user ? (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors cursor-pointer"
                    >
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      Accedi con Google per votare
                    </button>
                  ) : (
                    <span className="text-xs text-zinc-400">
                      Le votazioni si aprono appena viene pubblicato il primo disco in gara.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Full-width 4-column metrics strip */}
        <div
          id="statistiche"
          className="scroll-mt-20 mt-10 pt-6 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-6"
        >
          <div>
            <p className="text-xs text-zinc-400">Voti complessivi</p>
            <p
              className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums"
              data-testid="stat-total-votes"
            >
              {stats.totalVotes.toLocaleString('it-IT')}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Album in classifica</p>
            <p
              className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums"
              data-testid="stat-total-albums"
            >
              {stats.totalAlbums}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Commenti pubblicati</p>
            <p
              className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums"
              data-testid="stat-total-comments"
            >
              {stats.totalComments}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Ascoltatori collegati</p>
            <p
              className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums"
              data-testid="stat-active-users"
            >
              {stats.activeConnections}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

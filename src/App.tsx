import { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AlertCircle, Lock, Plus, Search } from 'lucide-react';
import { AdminEditAlbumModal } from './components/AdminEditAlbumModal';
import { AdminVotersModal } from './components/AdminVotersModal';
import { AlbumTracksModal } from './components/AlbumTracksModal';
import { CommentsPanel } from './components/CommentsPanel';
import { CriteriaSection } from './components/CriteriaSection';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LeaderboardRow } from './components/LeaderboardRow';
import { NominateAlbumModal } from './components/NominateAlbumModal';
import { useRealtimeLeaderboard } from './hooks/useRealtimeLeaderboard';
import type { SortMode } from './types/album';
import {
  computeLeaderboardStats,
  getVoterVotedAlbumIds,
  sortAndRankAlbums,
} from './utils/ranking';

export default function App() {
  const {
    user,
    voterId,
    albums,
    comments,
    activeConnections,
    isLoading,
    loadError,
    voteFeedback,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    retryLoad,
    toggleVote,
    submitComment,
    toggleCommentLike,
    verifyAlbum,
    nominateAlbum,
    deleteAlbum,
    subscribeAlbumVoters,
    removeVoterVote,
    deleteComment,
    updateAlbumDetails,
  } = useRealtimeLeaderboard();

  const [sortBy, setSortBy] = useState<SortMode>('votes');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [isNominateOpen, setIsNominateOpen] = useState<boolean>(false);
  const [votersAlbumId, setVotersAlbumId] = useState<string | null>(null);
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [tracksAlbumId, setTracksAlbumId] = useState<string | null>(null);

  const globalRankedAlbums = useMemo(
    () => sortAndRankAlbums(albums, comments, 'votes', '', voterId),
    [albums, comments, voterId]
  );

  const filteredAlbums = useMemo(
    () => sortAndRankAlbums(albums, comments, sortBy, searchQuery, voterId),
    [albums, comments, sortBy, searchQuery, voterId]
  );

  const stats = useMemo(
    () => computeLeaderboardStats(albums, comments, activeConnections),
    [albums, comments, activeConnections]
  );

  const userVotesCount = useMemo(
    () => getVoterVotedAlbumIds(albums, voterId).length,
    [albums, voterId]
  );

  const leaderAlbum = globalRankedAlbums[0];
  const maxVotes = leaderAlbum?.votes ?? 1;
  const votersAlbum = useMemo(
    () => (votersAlbumId ? globalRankedAlbums.find((a) => a.id === votersAlbumId) ?? null : null),
    [globalRankedAlbums, votersAlbumId]
  );
  const editingAlbum = useMemo(
    () => (editingAlbumId ? globalRankedAlbums.find((a) => a.id === editingAlbumId) ?? null : null),
    [globalRankedAlbums, editingAlbumId]
  );
  const tracksAlbum = useMemo(
    () => (tracksAlbumId ? globalRankedAlbums.find((a) => a.id === tracksAlbumId) ?? null : null),
    [globalRankedAlbums, tracksAlbumId]
  );

  useEffect(() => {
    if (globalRankedAlbums.length === 0) {
      if (selectedAlbumId) setSelectedAlbumId('');
      return;
    }
    if (!selectedAlbumId || !globalRankedAlbums.some((a) => a.id === selectedAlbumId)) {
      setSelectedAlbumId(globalRankedAlbums[0].id);
    }
  }, [selectedAlbumId, globalRankedAlbums]);

  const handleOpenPublish = () => {
    if (isAdmin) {
      setIsNominateOpen(true);
      return;
    }
    void signInWithGoogle();
  };

  const handleSelectAlbumForComments = (albumId: string) => {
    setSelectedAlbumId(albumId);
    const panel = document.getElementById('commenti');
    if (panel && window.innerWidth < 1024) {
      panel.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#09090B] text-zinc-50">
        <Header
          user={user}
          isAdmin={isAdmin}
          onSignIn={() => void signInWithGoogle()}
          onSignOut={() => void signOutUser()}
          onOpenNominate={handleOpenPublish}
        />

        <main className="flex-1">
          <HeroSection
            leaderAlbum={leaderAlbum}
            isLoading={isLoading}
            user={user}
            isAdmin={isAdmin}
            stats={stats}
            userVotesCount={userVotesCount}
            onToggleVote={toggleVote}
            onSelectForComments={handleSelectAlbumForComments}
            onOpenTracks={(alb) => setTracksAlbumId(alb.id)}
            onOpenNominate={handleOpenPublish}
            onSignIn={() => void signInWithGoogle()}
            onSignOut={() => void signOutUser()}
          />

          {/* Main Workspace: Live Leaderboard + Real-Time Comments */}
          <section
            id="classifica"
            aria-label="Classifica in tempo reale e discussione"
            className="scroll-mt-20 max-w-[1200px] mx-auto px-5 sm:px-8 py-10 sm:py-12"
          >
            {/* Toolbar: Search and Sort */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Classifica in diretta
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Ogni voto cambia la vetta all’istante: scegli i tuoi 3 dischi del cuore e di’ la tua nei commenti.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 sm:flex-initial sm:w-64">
                  <label htmlFor="album-search" className="sr-only">
                    Cerca album o artista
                  </label>
                  <Search
                    className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="album-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cerca artista o album..."
                    className="w-full bg-[#121217] border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="sort-select" className="sr-only">
                    Ordina classifica
                  </label>
                  <select
                    id="sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortMode)}
                    className="bg-[#121217] border border-white/10 rounded-lg px-3 py-2 text-xs font-medium text-white focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value="votes">Più votati</option>
                    <option value="comments">Più discussi</option>
                    <option value="recent">Aggiunti di recente</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Vote Limit / Feedback Alert */}
            {voteFeedback && (
              <div
                role="status"
                data-testid="vote-feedback"
                className="mt-4 flex items-center gap-2 border border-red-500/30 bg-red-950/40 rounded-xl px-4 py-3 text-xs font-medium text-red-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" aria-hidden="true" />
                <span>{voteFeedback}</span>
              </div>
            )}

            {/* Split Grid: 7 cols Leaderboard, 5 cols Live Comments */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7">
                {isLoading ? (
                  <div className="py-14 text-center text-sm text-zinc-400 bg-[#121217] border border-white/[0.08] rounded-2xl">
                    Caricamento della classifica in corso...
                  </div>
                ) : loadError ? (
                  <div className="py-12 px-4 text-center bg-[#121217] border border-white/[0.08] rounded-2xl">
                    <p className="text-sm text-red-300 font-medium">{loadError}</p>
                    <button
                      type="button"
                      onClick={() => retryLoad()}
                      className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
                    >
                      Riprova
                    </button>
                  </div>
                ) : albums.length === 0 ? (
                  <div
                    data-testid="leaderboard-empty-state"
                    className="py-14 px-6 text-center border border-white/[0.08] rounded-2xl bg-[#121217]"
                  >
                    <h3 className="font-display text-xl font-bold text-white">
                      I primi album stanno per arrivare
                    </h3>
                    <p className="mt-2 text-sm text-zinc-400 max-w-md mx-auto">
                      {isAdmin
                        ? 'La classifica parte da zero: pubblica un album esistente per verificarne i dati e aprire le votazioni.'
                        : 'La gara del 2026 sta per accendersi: torna tra poco per assegnare i tuoi 3 voti e commentare.'}
                    </p>
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={handleOpenPublish}
                        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        Pubblica album
                      </button>
                    ) : !user ? (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors cursor-pointer"
                      >
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        Accedi con Google
                      </button>
                    ) : null}
                  </div>
                ) : filteredAlbums.length === 0 ? (
                  <div className="py-14 px-4 text-center border border-white/[0.08] rounded-2xl bg-[#121217]">
                    <p className="text-sm text-zinc-400">
                      Nessun album corrisponde alla ricerca inserita.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="mt-3 px-4 py-2 text-xs font-medium border border-white/15 text-white hover:border-white/30 rounded-lg cursor-pointer"
                    >
                      Mostra tutti
                    </button>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-3" aria-label="Elenco album in classifica">
                    {filteredAlbums.map((album) => (
                      <LeaderboardRow
                        key={album.id}
                        album={album}
                        maxVotes={maxVotes}
                        isSelected={selectedAlbumId === album.id}
                        isAdmin={isAdmin}
                        onToggleVote={toggleVote}
                        onSelectAlbum={handleSelectAlbumForComments}
                        onOpenTracks={(alb) => setTracksAlbumId(alb.id)}
                        onDeleteAlbum={(id) => void deleteAlbum(id)}
                        onInspectVoters={(alb) => setVotersAlbumId(alb.id)}
                        onEditAlbum={(alb) => setEditingAlbumId(alb.id)}
                      />
                    ))}
                  </ul>
                )}
              </div>

              <div className="lg:col-span-5 lg:sticky lg:top-20">
                <CommentsPanel
                  albums={globalRankedAlbums}
                  comments={comments}
                  selectedAlbumId={selectedAlbumId}
                  voterId={voterId}
                  user={user}
                  isAdmin={isAdmin}
                  onSignIn={() => void signInWithGoogle()}
                  onSelectAlbum={setSelectedAlbumId}
                  onSubmitComment={submitComment}
                  onToggleCommentLike={toggleCommentLike}
                  onDeleteComment={deleteComment}
                />
              </div>
            </div>
          </section>

          <CriteriaSection />
        </main>

        <NominateAlbumModal
          isOpen={isAdmin && isNominateOpen}
          onClose={() => setIsNominateOpen(false)}
          onVerify={verifyAlbum}
          onSubmit={nominateAlbum}
          onSuccessSelectAlbum={(id) => setSelectedAlbumId(id)}
        />

        <AdminVotersModal
          album={isAdmin ? votersAlbum : null}
          onClose={() => setVotersAlbumId(null)}
          subscribeAlbumVoters={subscribeAlbumVoters}
          onRemoveVote={removeVoterVote}
        />

        <AdminEditAlbumModal
          album={isAdmin ? editingAlbum : null}
          onClose={() => setEditingAlbumId(null)}
          onSave={updateAlbumDetails}
          onDelete={deleteAlbum}
        />

        <AlbumTracksModal
          album={tracksAlbum}
          onClose={() => setTracksAlbumId(null)}
          onToggleVote={toggleVote}
        />
      </div>
    </MotionConfig>
  );
}

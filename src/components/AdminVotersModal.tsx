import { useEffect, useState } from 'react';
import { Search, UserX, Users, X } from 'lucide-react';
import type { AlbumVoterRecord, RankedAlbum } from '../types/album';
import { formatRelativeTimeIt } from '../utils/ranking';
import { AlbumCover } from './AlbumCover';

interface AdminVotersModalProps {
  album: RankedAlbum | null;
  onClose: () => void;
  subscribeAlbumVoters: (
    albumId: string,
    onUpdate: (voters: AlbumVoterRecord[]) => void,
    onError?: (message: string) => void
  ) => () => void;
  onRemoveVote: (
    albumId: string,
    voterUid: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function AdminVotersModal({
  album,
  onClose,
  subscribeAlbumVoters,
  onRemoveVote,
}: AdminVotersModalProps) {
  const [voters, setVoters] = useState<AlbumVoterRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState<string>('');
  const [confirmingUid, setConfirmingUid] = useState<string | null>(null);
  const [removingUid, setRemovingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!album) return;
    setIsLoading(true);
    setError(null);
    setFilterQuery('');
    setConfirmingUid(null);

    const unsubscribe = subscribeAlbumVoters(
      album.id,
      (next) => {
        setVoters(next);
        setIsLoading(false);
      },
      (msg) => {
        setError(msg);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [album, subscribeAlbumVoters]);

  useEffect(() => {
    if (!album) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [album, onClose]);

  if (!album) return null;

  const q = filterQuery.trim().toLowerCase();
  const filteredVoters = q
    ? voters.filter(
        (v) =>
          v.voterName.toLowerCase().includes(q) ||
          v.voterEmail.toLowerCase().includes(q)
      )
    : voters;

  const handleConfirmRemove = async (voterUid: string) => {
    setRemovingUid(voterUid);
    setError(null);
    const res = await onRemoveVote(album.id, voterUid);
    setRemovingUid(null);
    setConfirmingUid(null);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voters-modal-title"
    >
      <div className="w-full max-w-xl bg-[#121217] border border-white/10 rounded-2xl p-6 sm:p-7 shadow-2xl max-h-[88vh] flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AlbumCover album={album} sizeClass="w-12 h-12" roundedClass="rounded-lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#60A5FA] uppercase tracking-wider">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Registro votanti · Admin</span>
              </div>
              <h2
                id="voters-modal-title"
                className="mt-0.5 font-display text-xl font-bold text-white truncate"
              >
                {album.title}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {album.artist} · <span className="font-mono tabular-nums">{voters.length}</span>{' '}
                {voters.length === 1 ? 'voto registrato' : 'voti registrati'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi elenco votanti"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {voters.length > 3 && (
          <div className="relative">
            <label htmlFor="voters-search" className="sr-only">
              Cerca votante per nome o email
            </label>
            <Search
              className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="voters-search"
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filtra per nome o indirizzo email..."
              className="w-full bg-[#1A1A22] border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-300 bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2"
          >
            {error}
          </p>
        )}

        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2.5 min-h-[160px]">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              Caricamento elenco votanti...
            </div>
          ) : filteredVoters.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400 border border-white/[0.06] rounded-xl bg-[#18181F]">
              {voters.length === 0
                ? 'Nessun voto registrato finora per questo album.'
                : 'Nessun votante corrisponde al filtro inserito.'}
            </div>
          ) : (
            filteredVoters.map((voter) => {
              const isConfirming = confirmingUid === voter.voterUid;
              const isRemoving = removingUid === voter.voterUid;

              return (
                <div
                  key={voter.voterUid}
                  data-testid={`voter-row-${voter.voterUid}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#18181F] border border-white/[0.06] rounded-xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-white truncate">
                        {voter.voterName}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                        {formatRelativeTimeIt(voter.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-zinc-400 truncate">
                      {voter.voterEmail}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => void handleConfirmRemove(voter.voterUid)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          {isRemoving ? 'Rimozione...' : 'Conferma'}
                        </button>
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => setConfirmingUid(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-zinc-300 border border-white/10 hover:border-white/25 rounded-lg cursor-pointer"
                        >
                          Annulla
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingUid(voter.voterUid)}
                        aria-label={`Annulla voto di ${voter.voterName}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 bg-[#1A1A22] border border-white/10 hover:border-red-500/40 hover:text-red-300 rounded-lg transition-colors cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Annulla voto</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-end pt-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-zinc-300 border border-white/10 hover:border-white/25 rounded-lg cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}

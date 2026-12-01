import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import type { RankedAlbum } from '../types/album';
import { ALBUM_LABEL_MAX } from '../utils/ranking';
import { AlbumCover } from './AlbumCover';

interface AdminEditAlbumModalProps {
  album: RankedAlbum | null;
  onClose: () => void;
  onSave: (
    albumId: string,
    input: { label: string; description: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  onDelete?: (albumId: string) => Promise<{ ok: boolean; error?: string }>;
}

export function AdminEditAlbumModal({
  album,
  onClose,
  onSave,
  onDelete,
}: AdminEditAlbumModalProps) {
  const [label, setLabel] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  useEffect(() => {
    if (!album) return;
    setLabel(album.label);
    setDescription(album.description);
    setError(null);
    setConfirmDelete(false);
    setIsDeleting(false);
  }, [album]);

  useEffect(() => {
    if (!album) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [album, onClose]);

  if (!album) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setError('Inserisci il nome dell’etichetta discografica.');
      return;
    }

    setError(null);
    setIsSaving(true);
    const res = await onSave(album.id, {
      label: cleanLabel,
      description,
    });
    setIsSaving(false);

    if (!res.ok) {
      setError(res.error || 'Impossibile aggiornare i dettagli dell’album.');
      return;
    }

    onClose();
  };

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    setError(null);
    setIsDeleting(true);
    const res = await onDelete(album.id);
    setIsDeleting(false);
    if (!res.ok) {
      setError(res.error || 'Impossibile eliminare l’album.');
      setConfirmDelete(false);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-album-modal-title"
    >
      <div className="w-full max-w-lg bg-[#121217] border border-white/10 rounded-2xl p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AlbumCover album={album} sizeClass="w-12 h-12" roundedClass="rounded-lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#60A5FA] uppercase tracking-wider">
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Modifica scheda · Admin</span>
              </div>
              <h2
                id="edit-album-modal-title"
                className="mt-0.5 font-display text-xl font-bold text-white truncate"
              >
                {album.title}
              </h2>
              <p className="text-xs text-zinc-400 truncate">{album.artist}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi modifica album"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
          <div>
            <label
              htmlFor="edit-album-label"
              className="block text-xs font-medium text-zinc-300 mb-1"
            >
              Etichetta discografica
            </label>
            <input
              id="edit-album-label"
              type="text"
              maxLength={ALBUM_LABEL_MAX}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="edit-album-desc"
                className="text-xs font-medium text-zinc-300"
              >
                Nota editoriale
              </label>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {description.length}/220
              </span>
            </div>
            <textarea
              id="edit-album-desc"
              rows={3}
              maxLength={220}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve descrizione o nota editoriale per il pubblico..."
              className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6] resize-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-red-300 bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
            {onDelete ? (
              confirmDelete ? (
                <div className="inline-flex items-center gap-1.5 bg-red-950/50 border border-red-500/40 rounded-lg p-1">
                  <button
                    type="button"
                    disabled={isDeleting || isSaving}
                    onClick={() => void handleConfirmDelete()}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-md disabled:opacity-50 cursor-pointer"
                  >
                    {isDeleting ? 'Eliminazione...' : 'Conferma elimina'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white rounded-md cursor-pointer"
                  >
                    Annulla
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300 bg-red-950/30 border border-red-500/30 hover:border-red-500/60 hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Elimina album</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                disabled={isDeleting || isSaving}
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-zinc-300 border border-white/10 hover:border-white/25 rounded-lg cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={isSaving || isDeleting}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? 'Salvataggio...' : 'Salva modifiche'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

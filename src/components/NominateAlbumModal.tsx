import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, SearchCheck, X } from 'lucide-react';
import type { VerifiedAlbumPreview } from '../hooks/useRealtimeLeaderboard';
import type { Album } from '../types/album';
import { validateAlbumInput } from '../utils/ranking';
import { AlbumCover } from './AlbumCover';

interface NominateAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerify: (input: { title: string; artist: string }) => Promise<{
    verified: boolean;
    match?: VerifiedAlbumPreview;
    error?: string;
  }>;
  onSubmit: (input: {
    title: string;
    artist: string;
    label: string;
    tracksCount: number;
    duration: string;
    description: string;
  }) => Promise<{ ok: boolean; album?: Album; error?: string }>;
  onSuccessSelectAlbum: (albumId: string) => void;
}

export function NominateAlbumModal({
  isOpen,
  onClose,
  onVerify,
  onSubmit,
  onSuccessSelectAlbum,
}: NominateAlbumModalProps) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [preview, setPreview] = useState<VerifiedAlbumPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTitleChange = (val: string) => {
    setTitle(val);
    setPreview(null);
    setError(null);
  };

  const handleArtistChange = (val: string) => {
    setArtist(val);
    setPreview(null);
    setError(null);
  };

  const handleVerifyPreview = async () => {
    const cleanTitle = title.trim();
    const cleanArtist = artist.trim();
    if (cleanTitle.length < 2 || cleanArtist.length < 2) {
      setError('Inserisci titolo album e artista prima di verificare.');
      return;
    }

    setError(null);
    setVerifying(true);
    const res = await onVerify({ title: cleanTitle, artist: cleanArtist });
    setVerifying(false);

    if (!res.verified || !res.match) {
      setPreview(null);
      setError(res.error || 'Album non trovato nei cataloghi ufficiali.');
      return;
    }

    setPreview(res.match);
    if (!label.trim()) {
      setLabel(res.match.label);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateAlbumInput({
      title: preview?.title || title,
      artist: preview?.artist || artist,
      label: label || preview?.label || '',
      tracksCount: preview?.tracksCount ?? 10,
      duration: '40:00',
    });

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setError(null);
    setSubmitting(true);
    const result = await onSubmit({
      ...validation.value,
      description,
    });
    setSubmitting(false);

    if (!result.ok || !result.album) {
      setError(result.error || 'Impossibile pubblicare l’album.');
      return;
    }

    onSuccessSelectAlbum(result.album.id);
    setTitle('');
    setArtist('');
    setLabel('');
    setDescription('');
    setPreview(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nominate-modal-title"
    >
      <div className="w-full max-w-lg bg-[#121217] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h2
              id="nominate-modal-title"
              className="font-display text-2xl font-bold text-white"
            >
              Pubblica un album
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Verifica l’esistenza dell’album nei cataloghi musicali ufficiali per associare i dati reali e la copertina originale.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nom-title" className="block text-xs font-medium text-zinc-300 mb-1">
                Titolo album *
              </label>
              <input
                id="nom-title"
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Es. Discovery oppure Persona"
                className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label htmlFor="nom-artist" className="block text-xs font-medium text-zinc-300 mb-1">
                Artista o band *
              </label>
              <input
                id="nom-artist"
                type="text"
                value={artist}
                onChange={(e) => handleArtistChange(e.target.value)}
                placeholder="Es. Daft Punk oppure Marracash"
                className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleVerifyPreview()}
              disabled={verifying}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-zinc-200 bg-[#1A1A22] border border-white/15 hover:border-[#3B82F6] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <SearchCheck className="w-4 h-4 text-[#60A5FA]" aria-hidden="true" />
              {verifying ? 'Verifica in corso...' : 'Verifica album e copertina'}
            </button>

            {preview && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Album verificato
              </span>
            )}
          </div>

          {preview && (
            <div
              data-testid="verified-album-preview"
              className="flex items-center gap-4 p-3.5 rounded-xl bg-[#181822] border border-[#3B82F6]/35"
            >
              <AlbumCover
                album={{
                  title: preview.title,
                  artist: preview.artist,
                  coverUrl: preview.coverUrl,
                  coverAccent: '#3B82F6',
                  coverMotif: 'vinyl',
                }}
                sizeClass="w-16 h-16"
                roundedClass="rounded-lg"
                priority
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-white truncate">
                  {preview.title}
                </p>
                <p className="text-xs text-zinc-300 truncate">{preview.artist}</p>
                <p className="mt-1 text-[11px] text-zinc-400 font-mono tabular-nums">
                  {preview.year} · {preview.tracksCount} tracce · {preview.label}
                </p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="nom-desc" className="block text-xs font-medium text-zinc-300 mb-1">
              Nota editoriale (opzionale)
            </label>
            <textarea
              id="nom-desc"
              rows={2}
              maxLength={220}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve nota di presentazione per gli ascoltatori..."
              className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6] resize-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              data-testid="nominate-error"
              className="text-xs font-medium text-red-300 bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-300 border border-white/10 hover:border-white/25 rounded-lg cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={submitting || verifying}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Verifica e pubblicazione...' : 'Pubblica in classifica'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

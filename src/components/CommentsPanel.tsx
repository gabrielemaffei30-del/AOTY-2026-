import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Star, ThumbsUp, Trash2 } from 'lucide-react';
import type { Album, AlbumComment } from '../types/album';
import {
  COMMENT_AUTHOR_MAX,
  COMMENT_TEXT_MAX,
  formatRelativeTimeIt,
  validateCommentInput,
} from '../utils/ranking';
import { getSavedAuthorName } from '../hooks/useRealtimeLeaderboard';
import { AlbumCover } from './AlbumCover';

interface CommentsPanelProps {
  albums: Album[];
  comments: AlbumComment[];
  selectedAlbumId: string;
  voterId: string;
  user: User | null;
  isAdmin?: boolean;
  onSignIn: () => void;
  onSelectAlbum: (albumId: string) => void;
  onSubmitComment: (input: {
    albumId: string;
    author: string;
    text: string;
    rating: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleCommentLike: (commentId: string) => void;
  onDeleteComment?: (commentId: string) => Promise<{ ok: boolean; error?: string }>;
}

export function CommentsPanel({
  albums,
  comments,
  selectedAlbumId,
  voterId,
  user,
  isAdmin = false,
  onSignIn,
  onSelectAlbum,
  onSubmitComment,
  onToggleCommentLike,
  onDeleteComment,
}: CommentsPanelProps) {
  const [feedMode, setFeedMode] = useState<'selected' | 'all'>('selected');
  const [author, setAuthor] = useState<string>(() => getSavedAuthorName());
  const [text, setText] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!author && user?.displayName) {
      setAuthor(user.displayName.slice(0, COMMENT_AUTHOR_MAX));
    }
  }, [author, user]);

  const selectedAlbum = albums.find((a) => a.id === selectedAlbumId) ?? albums[0];
  const albumMap = new Map(albums.map((a) => [a.id, a]));

  const visibleComments =
    feedMode === 'all'
      ? comments
      : comments.filter((c) => c.albumId === selectedAlbum?.id);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!selectedAlbum) return;

    const validation = validateCommentInput(author, text, rating);
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    const result = await onSubmitComment({
      albumId: selectedAlbum.id,
      author: validation.value.author,
      text: validation.value.text,
      rating: validation.value.rating,
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || 'Impossibile inviare il commento.');
      return;
    }

    setText('');
  };

  return (
    <aside
      id="commenti"
      aria-label="Commenti della community"
      className="scroll-mt-20 bg-[#121217] border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex flex-col gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-white">
            Commenti
          </h2>
          <div className="inline-flex items-center p-1 rounded-lg bg-[#1A1A22]">
            <button
              type="button"
              onClick={() => setFeedMode('selected')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                feedMode === 'selected'
                  ? 'bg-[#272732] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Disco scelto
            </button>
            <button
              type="button"
              onClick={() => setFeedMode('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                feedMode === 'all'
                  ? 'bg-[#272732] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Tutti ({comments.length})
            </button>
          </div>
        </div>

        {selectedAlbum ? (
          <div className="flex items-center gap-3">
            <AlbumCover album={selectedAlbum} sizeClass="w-11 h-11" roundedClass="rounded-lg" />
            <div className="min-w-0 flex-1">
              <label htmlFor="comment-album-select" className="block text-[11px] text-zinc-400 mb-1">
                Stai commentando
              </label>
              <select
                id="comment-album-select"
                value={selectedAlbum.id}
                onChange={(e) => onSelectAlbum(e.target.value)}
                className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-1.5 text-sm font-medium text-white focus:outline-none focus:border-[#3B82F6]"
              >
                {albums.map((alb) => (
                  <option key={alb.id} value={alb.id}>
                    {alb.title} — {alb.artist}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-400">
            I commenti si sbloccano appena l’amministratore pubblica il primo album.
          </p>
        )}
      </div>

      {/* Comment Composer */}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
        <div>
          <label
            htmlFor="comment-author"
            className="block text-xs font-medium text-zinc-300 mb-1"
          >
            Il tuo nome
          </label>
          <input
            id="comment-author"
            type="text"
            value={author}
            maxLength={COMMENT_AUTHOR_MAX}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Es. Lorenzo M."
            className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-zinc-300">
              Valutazione d’ascolto
            </span>
            <span className="font-mono text-xs text-zinc-400 tabular-nums">
              {rating}/5
            </span>
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Valutazione da 1 a 5 stelle">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                aria-label={`${value} su 5 stelle`}
                aria-pressed={rating === value}
                className="p-1.5 rounded-lg bg-[#1A1A22] border border-white/10 hover:border-white/25 transition-colors cursor-pointer"
              >
                <Star
                  className={`w-4 h-4 ${
                    value <= rating
                      ? 'fill-[#3B82F6] text-[#3B82F6]'
                      : 'text-zinc-600'
                  }`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="comment-text"
              className="text-xs font-medium text-zinc-300"
            >
              Recensione breve
            </label>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              {text.length}/{COMMENT_TEXT_MAX}
            </span>
          </div>
          <textarea
            id="comment-text"
            rows={3}
            maxLength={COMMENT_TEXT_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cosa rende questo disco memorabile?"
            className="w-full bg-[#1A1A22] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6] resize-y"
          />
        </div>

        {formError && (
          <p
            role="alert"
            data-testid="comment-form-error"
            className="text-xs font-medium text-red-300 bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2"
          >
            {formError}
          </p>
        )}

        {user ? (
          <button
            type="submit"
            disabled={isSubmitting || !selectedAlbum}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
          >
            {isSubmitting ? 'Pubblicazione...' : 'Pubblica commento'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
          >
            Accedi con Google per commentare
          </button>
        )}
      </form>

      {/* Live Comment List */}
      <div className="border-t border-white/[0.08] pt-4 flex flex-col gap-3 max-h-[360px] overflow-y-auto pr-1">
        {visibleComments.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6 text-center">
            Nessun commento ancora per questo album. Scrivi tu il primo parere.
          </p>
        ) : (
          visibleComments.map((comment) => {
            const albumInfo = albumMap.get(comment.albumId);
            const hasLiked = comment.likedBy.includes(voterId);
            return (
              <article
                key={comment.id}
                data-testid={`comment-item-${comment.id}`}
                className="bg-[#18181F] border border-white/[0.06] rounded-xl p-4 flex flex-col gap-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    {comment.author}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums shrink-0">
                    {formatRelativeTimeIt(comment.createdAt)}
                  </span>
                </div>

                {feedMode === 'all' && albumInfo && (
                  <p className="text-xs text-zinc-400">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAlbum(albumInfo.id);
                        setFeedMode('selected');
                      }}
                      className="hover:text-[#60A5FA] underline-offset-2 hover:underline text-left cursor-pointer"
                    >
                      {albumInfo.title} · {albumInfo.artist}
                    </button>
                  </p>
                )}

                <p className="text-sm leading-relaxed text-zinc-200">
                  {comment.text}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-xs text-zinc-400 font-mono tabular-nums">
                    {comment.rating ? `Voto ${comment.rating}/5` : 'Nota d’ascolto'}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isAdmin && onDeleteComment && (
                      confirmDeleteId === comment.id ? (
                        <div className="inline-flex items-center gap-1 bg-red-950/50 border border-red-500/40 rounded-md p-0.5">
                          <button
                            type="button"
                            disabled={deletingId === comment.id}
                            onClick={async () => {
                              setDeletingId(comment.id);
                              await onDeleteComment(comment.id);
                              setDeletingId(null);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-500 rounded disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === comment.id ? '...' : 'Elimina'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === comment.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 text-[11px] font-medium text-zinc-300 hover:text-white rounded cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(comment.id)}
                          aria-label={`Elimina commento di ${comment.author}`}
                          title="Elimina commento"
                          className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-white/10 text-zinc-400 hover:border-red-500/40 hover:text-red-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleCommentLike(comment.id)}
                      aria-pressed={hasLiked}
                      aria-label={`Utile per commento di ${comment.author} (${comment.likes})`}
                      className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                        hasLiked
                          ? 'border-[#3B82F6] text-[#60A5FA] bg-[#1E293B]'
                          : 'border-white/10 text-zinc-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{comment.likes}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
}

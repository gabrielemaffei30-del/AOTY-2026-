import type {
  Album,
  AlbumComment,
  LeaderboardStats,
  RankedAlbum,
  SortMode,
} from '../types/album';

export const MAX_VOTES_PER_USER = 3;

export const COMMENT_AUTHOR_MAX = 40;
export const COMMENT_TEXT_MIN = 3;
export const COMMENT_TEXT_MAX = 400;
export const ALBUM_TITLE_MAX = 80;
export const ALBUM_ARTIST_MAX = 70;
export const ALBUM_LABEL_MAX = 50;

export function getVoterVotedAlbumIds(albums: readonly Album[], voterId: string): string[] {
  if (!voterId) return [];
  return albums.filter((album) => album.voterIds.includes(voterId)).map((album) => album.id);
}

export function sortAndRankAlbums(
  albums: readonly Album[],
  comments: readonly AlbumComment[],
  sortBy: SortMode,
  searchQuery: string,
  voterId = ''
): RankedAlbum[] {
  const commentCounts = new Map<string, number>();
  for (const comment of comments) {
    commentCounts.set(comment.albumId, (commentCounts.get(comment.albumId) ?? 0) + 1);
  }

  const totalVotesAll = albums.reduce((sum, album) => sum + Math.max(0, album.votes), 0);

  const globalOrder = [...albums].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    const ca = commentCounts.get(a.id) ?? 0;
    const cb = commentCounts.get(b.id) ?? 0;
    if (cb !== ca) return cb - ca;
    return a.title.localeCompare(b.title, 'it');
  });

  const globalRankMap = new Map<string, number>();
  globalOrder.forEach((album, index) => {
    globalRankMap.set(album.id, index + 1);
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = albums.filter((album) => {
    if (!normalizedQuery) return true;
    return (
      album.title.toLowerCase().includes(normalizedQuery) ||
      album.artist.toLowerCase().includes(normalizedQuery) ||
      album.label.toLowerCase().includes(normalizedQuery)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'comments') {
      const ca = commentCounts.get(a.id) ?? 0;
      const cb = commentCounts.get(b.id) ?? 0;
      if (cb !== ca) return cb - ca;
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.title.localeCompare(b.title, 'it');
    }

    if (sortBy === 'recent') {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      if (tb !== ta) return tb - ta;
      return b.votes - a.votes;
    }

    return (globalRankMap.get(a.id) ?? 999) - (globalRankMap.get(b.id) ?? 999);
  });

  return sorted.map((album) => {
    const commentCount = commentCounts.get(album.id) ?? 0;
    const voteShare =
      totalVotesAll > 0 ? Math.round((Math.max(0, album.votes) / totalVotesAll) * 1000) / 10 : 0;

    return {
      ...album,
      rank: globalRankMap.get(album.id) ?? 0,
      commentCount,
      voteShare,
      hasVoted: voterId ? album.voterIds.includes(voterId) : false,
    };
  });
}

export function computeLeaderboardStats(
  albums: readonly Album[],
  comments: readonly AlbumComment[],
  activeConnections: number
): LeaderboardStats {
  const totalVotes = albums.reduce((sum, album) => sum + Math.max(0, album.votes), 0);
  const ranked = sortAndRankAlbums(albums, comments, 'votes', '');
  return {
    totalVotes,
    totalAlbums: albums.length,
    totalComments: comments.length,
    activeConnections: Math.max(1, activeConnections),
    leaderAlbumId: ranked[0]?.id ?? null,
  };
}

export type VoteToggleResult =
  | { ok: true; albums: Album[]; action: 'added' | 'removed' }
  | { ok: false; error: string };

export function applyVoteToggle(
  albums: readonly Album[],
  albumId: string,
  voterId: string,
  maxVotes = MAX_VOTES_PER_USER
): VoteToggleResult {
  const trimmedVoter = voterId.trim();
  if (!trimmedVoter) {
    return { ok: false, error: 'Identificativo votante non valido.' };
  }

  const target = albums.find((a) => a.id === albumId);
  if (!target) {
    return { ok: false, error: 'Album non trovato.' };
  }

  const alreadyVoted = target.voterIds.includes(trimmedVoter);

  if (!alreadyVoted) {
    const currentVotesCount = albums.filter((a) => a.voterIds.includes(trimmedVoter)).length;
    if (currentVotesCount >= maxVotes) {
      return {
        ok: false,
        error: `Hai già espresso il massimo di ${maxVotes} voti. Rimuovi un voto per cambiare scelta.`,
      };
    }

    const updated = albums.map((album) =>
      album.id === albumId
        ? {
            ...album,
            votes: album.votes + 1,
            voterIds: [...album.voterIds, trimmedVoter],
          }
        : album
    );

    return { ok: true, albums: updated, action: 'added' };
  }

  const updated = albums.map((album) =>
    album.id === albumId
      ? {
          ...album,
          votes: Math.max(0, album.votes - 1),
          voterIds: album.voterIds.filter((id) => id !== trimmedVoter),
        }
      : album
  );

  return { ok: true, albums: updated, action: 'removed' };
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export function validateCommentInput(
  author: string,
  text: string,
  rating: number | null
): ValidationResult<{ author: string; text: string; rating: number | null }> {
  const cleanAuthor = author.trim();
  const cleanText = text.trim();

  if (cleanAuthor.length < 2) {
    return { ok: false, error: 'Inserisci un nome di almeno 2 caratteri.' };
  }
  if (cleanAuthor.length > COMMENT_AUTHOR_MAX) {
    return {
      ok: false,
      error: `Il nome non può superare i ${COMMENT_AUTHOR_MAX} caratteri.`,
    };
  }
  if (cleanText.length < COMMENT_TEXT_MIN) {
    return {
      ok: false,
      error: `Il commento deve contenere almeno ${COMMENT_TEXT_MIN} caratteri.`,
    };
  }
  if (cleanText.length > COMMENT_TEXT_MAX) {
    return {
      ok: false,
      error: `Il commento non può superare i ${COMMENT_TEXT_MAX} caratteri.`,
    };
  }

  let normalizedRating: number | null = null;
  if (rating !== null && rating !== undefined) {
    const rounded = Math.round(rating);
    if (rounded < 1 || rounded > 5) {
      return { ok: false, error: 'La valutazione deve essere compresa tra 1 e 5.' };
    }
    normalizedRating = rounded;
  }

  return {
    ok: true,
    value: {
      author: cleanAuthor,
      text: cleanText,
      rating: normalizedRating,
    },
  };
}

export function validateAlbumInput(input: {
  title: string;
  artist: string;
  label?: string;
  tracksCount?: number;
  duration?: string;
}): ValidationResult<{
  title: string;
  artist: string;
  label: string;
  tracksCount: number;
  duration: string;
}> {
  const title = input.title.trim();
  const artist = input.artist.trim();
  const label = (input.label ?? '').trim() || 'Catalogo Ufficiale';
  const duration = (input.duration ?? '').trim() || '40:00';
  const tracksCount =
    typeof input.tracksCount === 'number' && Number.isFinite(input.tracksCount)
      ? Math.max(1, Math.min(40, Math.round(input.tracksCount)))
      : 10;

  if (title.length < 2) {
    return { ok: false, error: 'Inserisci il titolo dell’album (minimo 2 caratteri).' };
  }
  if (title.length > ALBUM_TITLE_MAX) {
    return { ok: false, error: `Il titolo non può superare ${ALBUM_TITLE_MAX} caratteri.` };
  }
  if (artist.length < 2) {
    return { ok: false, error: 'Inserisci il nome dell’artista (minimo 2 caratteri).' };
  }
  if (artist.length > ALBUM_ARTIST_MAX) {
    return { ok: false, error: `Il nome artista non può superare ${ALBUM_ARTIST_MAX} caratteri.` };
  }
  if (label.length > ALBUM_LABEL_MAX) {
    return { ok: false, error: `L’etichetta non può superare ${ALBUM_LABEL_MAX} caratteri.` };
  }

  return {
    ok: true,
    value: {
      title,
      artist,
      label,
      tracksCount,
      duration,
    },
  };
}

export function formatRelativeTimeIt(isoDate: string, nowMs = Date.now()): string {
  const timeMs = new Date(isoDate).getTime();
  if (!Number.isFinite(timeMs)) return 'ora';

  const diffSec = Math.max(0, Math.floor((nowMs - timeMs) / 1000));
  if (diffSec < 45) return 'adesso';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return diffMin === 1 ? '1 min fa' : `${diffMin} min fa`;
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return diffHours === 1 ? '1 ora fa' : `${diffHours} ore fa`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return diffDays === 1 ? '1 giorno fa' : `${diffDays} giorni fa`;
  }

  return new Date(timeMs).toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'short',
  });
}

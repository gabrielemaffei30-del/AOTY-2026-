export interface CatalogAlbumCandidate {
  collectionId?: number;
  collectionName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  releaseDate?: string;
  trackCount?: number;
  copyright?: string;
  collectionType?: string;
  wrapperType?: string;
}

export interface VerifiedAlbumMatch {
  catalogId: string;
  title: string;
  artist: string;
  year: number;
  tracksCount: number;
  label: string;
  rawCoverUrl: string;
}

export function normalizeCatalogText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeStringMatchScore(query: string, candidate: string): number {
  const normQuery = normalizeCatalogText(query);
  const normCand = normalizeCatalogText(candidate);

  if (!normQuery || !normCand) return 0;
  if (normQuery === normCand) return 1;

  if (normCand.includes(normQuery) || normQuery.includes(normCand)) {
    const shorter = Math.min(normQuery.length, normCand.length);
    const longer = Math.max(normQuery.length, normCand.length);
    return 0.72 + 0.25 * (shorter / longer);
  }

  const queryTokens = normQuery.split(' ').filter((t) => t.length > 0);
  const candTokens = new Set(normCand.split(' ').filter((t) => t.length > 0));
  if (queryTokens.length === 0 || candTokens.size === 0) return 0;

  let matched = 0;
  for (const token of queryTokens) {
    if (candTokens.has(token)) {
      matched += 1;
    } else if (
      token.length >= 4 &&
      [...candTokens].some((ct) => ct.startsWith(token) || token.startsWith(ct))
    ) {
      matched += 0.75;
    }
  }

  const recall = matched / queryTokens.length;
  const precision = matched / candTokens.size;
  return recall * 0.7 + precision * 0.3;
}

export function toHighResArtworkUrl(url: string | undefined): string {
  if (!url) return '';
  return url
    .replace(/\/60x60bb\./, '/600x600bb.')
    .replace(/\/100x100bb\./, '/600x600bb.');
}

export function cleanCopyrightLabel(copyright: string | undefined): string {
  if (!copyright) return 'Catalogo Ufficiale';
  const cleaned = copyright
    .replace(/[℗©]/g, '')
    .replace(/\b(19|20)\d{2}\b/g, '')
    .replace(/under exclusive license to/gi, '')
    .replace(/all rights reserved/gi, '')
    .replace(/^\s*[,.\-/]+\s*/, '')
    .trim();
  if (!cleaned) return 'Catalogo Ufficiale';
  return cleaned.slice(0, 44).trim();
}

export function findBestCatalogMatch(
  queryTitle: string,
  queryArtist: string,
  candidates: readonly CatalogAlbumCandidate[]
): VerifiedAlbumMatch | null {
  let bestCandidate: CatalogAlbumCandidate | null = null;
  let bestScore = 0;

  for (const cand of candidates) {
    if (!cand.collectionName || !cand.artistName) continue;
    if (cand.wrapperType && cand.wrapperType !== 'collection') continue;

    const titleScore = computeStringMatchScore(queryTitle, cand.collectionName);
    const artistScore = computeStringMatchScore(queryArtist, cand.artistName);

    if (titleScore < 0.55 || artistScore < 0.55) continue;

    const combined = titleScore * 0.55 + artistScore * 0.45;
    if (combined > bestScore) {
      bestScore = combined;
      bestCandidate = cand;
    }
  }

  if (!bestCandidate || !bestCandidate.collectionName || !bestCandidate.artistName) {
    return null;
  }

  const parsedYear = bestCandidate.releaseDate
    ? new Date(bestCandidate.releaseDate).getUTCFullYear()
    : 2026;
  const year = Number.isFinite(parsedYear) && parsedYear > 1950 ? parsedYear : 2026;

  const rawCoverUrl = toHighResArtworkUrl(
    bestCandidate.artworkUrl100 || bestCandidate.artworkUrl60
  );

  return {
    catalogId: String(
      bestCandidate.collectionId ?? `${bestCandidate.artistName}-${bestCandidate.collectionName}`
    ),
    title: bestCandidate.collectionName.trim(),
    artist: bestCandidate.artistName.trim(),
    year,
    tracksCount:
      typeof bestCandidate.trackCount === 'number' && bestCandidate.trackCount > 0
        ? bestCandidate.trackCount
        : 10,
    label: cleanCopyrightLabel(bestCandidate.copyright),
    rawCoverUrl,
  };
}

export interface DeezerAlbumCandidate {
  id?: number;
  title?: string;
  cover_big?: string;
  cover_xl?: string;
  cover_medium?: string;
  nb_tracks?: number;
  record_type?: string;
  artist?: {
    name?: string;
  };
}

export function findBestDeezerMatch(
  queryTitle: string,
  queryArtist: string,
  candidates: readonly DeezerAlbumCandidate[]
): VerifiedAlbumMatch | null {
  let bestCandidate: DeezerAlbumCandidate | null = null;
  let bestScore = 0;

  for (const cand of candidates) {
    if (!cand.title || !cand.artist?.name) continue;
    if (cand.record_type && cand.record_type === 'single') continue;

    const titleScore = computeStringMatchScore(queryTitle, cand.title);
    const artistScore = computeStringMatchScore(queryArtist, cand.artist.name);

    if (titleScore < 0.55 || artistScore < 0.55) continue;

    const combined = titleScore * 0.55 + artistScore * 0.45;
    if (combined > bestScore) {
      bestScore = combined;
      bestCandidate = cand;
    }
  }

  if (!bestCandidate || !bestCandidate.title || !bestCandidate.artist?.name) {
    return null;
  }

  const rawCoverUrl =
    bestCandidate.cover_big ||
    bestCandidate.cover_xl ||
    bestCandidate.cover_medium ||
    '';

  return {
    catalogId: `dz-${String(bestCandidate.id ?? `${bestCandidate.artist.name}-${bestCandidate.title}`)}`,
    title: bestCandidate.title.trim(),
    artist: bestCandidate.artist.name.trim(),
    year: 2026,
    tracksCount:
      typeof bestCandidate.nb_tracks === 'number' && bestCandidate.nb_tracks > 0
        ? bestCandidate.nb_tracks
        : 10,
    label: 'Catalogo Ufficiale',
    rawCoverUrl,
  };
}

export function isAllowedCoverHost(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.mzstatic.com') ||
      host === 'mzstatic.com' ||
      host.endsWith('.dzcdn.net') ||
      host === 'dzcdn.net' ||
      host.endsWith('.coverartarchive.org') ||
      host === 'coverartarchive.org'
    );
  } catch {
    return false;
  }
}

export interface CatalogTrackCandidate {
  wrapperType?: string;
  kind?: string;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  trackNumber?: number;
  discNumber?: number;
  trackTimeMillis?: number;
  previewUrl?: string;
}

export interface DeezerTrackCandidate {
  id?: number;
  title?: string;
  duration?: number;
  track_position?: number;
  disk_number?: number;
  preview?: string;
  artist?: {
    name?: string;
  };
}

export interface NormalizedAlbumTrack {
  id: string;
  trackNumber: number;
  discNumber: number;
  title: string;
  artist: string;
  durationMs: number;
  previewUrl: string | null;
}

export function isAllowedPreviewUrl(urlString: string | undefined): boolean {
  if (!urlString) return false;
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.itunes.apple.com') ||
      host === 'itunes.apple.com' ||
      host.endsWith('.mzstatic.com') ||
      host === 'mzstatic.com' ||
      host.endsWith('.dzcdn.net') ||
      host === 'dzcdn.net'
    );
  } catch {
    return false;
  }
}

export function normalizeItunesTracks(
  items: readonly CatalogTrackCandidate[]
): NormalizedAlbumTrack[] {
  const tracks: NormalizedAlbumTrack[] = [];

  for (const item of items) {
    if (item.wrapperType !== 'track' || !item.trackName) continue;
    const previewUrl = isAllowedPreviewUrl(item.previewUrl) ? item.previewUrl! : null;
    tracks.push({
      id: String(item.trackId ?? `it-${item.discNumber ?? 1}-${item.trackNumber ?? tracks.length + 1}`),
      trackNumber:
        typeof item.trackNumber === 'number' && item.trackNumber > 0
          ? item.trackNumber
          : tracks.length + 1,
      discNumber:
        typeof item.discNumber === 'number' && item.discNumber > 0 ? item.discNumber : 1,
      title: item.trackName.trim(),
      artist: (item.artistName ?? '').trim(),
      durationMs:
        typeof item.trackTimeMillis === 'number' && item.trackTimeMillis > 0
          ? item.trackTimeMillis
          : 0,
      previewUrl,
    });
  }

  return tracks.sort((a, b) =>
    a.discNumber !== b.discNumber ? a.discNumber - b.discNumber : a.trackNumber - b.trackNumber
  );
}

export function normalizeDeezerTracks(
  items: readonly DeezerTrackCandidate[],
  fallbackArtist = ''
): NormalizedAlbumTrack[] {
  const tracks: NormalizedAlbumTrack[] = [];

  for (const item of items) {
    if (!item.title) continue;
    const previewUrl = isAllowedPreviewUrl(item.preview) ? item.preview! : null;
    tracks.push({
      id: `dz-${String(item.id ?? `${item.disk_number ?? 1}-${item.track_position ?? tracks.length + 1}`)}`,
      trackNumber:
        typeof item.track_position === 'number' && item.track_position > 0
          ? item.track_position
          : tracks.length + 1,
      discNumber:
        typeof item.disk_number === 'number' && item.disk_number > 0 ? item.disk_number : 1,
      title: item.title.trim(),
      artist: (item.artist?.name ?? fallbackArtist).trim(),
      durationMs:
        typeof item.duration === 'number' && item.duration > 0 ? item.duration * 1000 : 0,
      previewUrl,
    });
  }

  return tracks.sort((a, b) =>
    a.discNumber !== b.discNumber ? a.discNumber - b.discNumber : a.trackNumber - b.trackNumber
  );
}

export function formatTrackDuration(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return '—';
  const totalSec = Math.round(durationMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

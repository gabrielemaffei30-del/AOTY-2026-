import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import type { ServerWsMessage } from './src/types/album';
import {
  findBestCatalogMatch,
  findBestDeezerMatch,
  isAllowedCoverHost,
  normalizeDeezerTracks,
  normalizeItunesTracks,
  type CatalogAlbumCandidate,
  type CatalogTrackCandidate,
  type DeezerAlbumCandidate,
  type DeezerTrackCandidate,
  type NormalizedAlbumTrack,
  type VerifiedAlbumMatch,
} from './src/utils/albumVerify';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function queryItunesCatalog(
  term: string,
  country: string
): Promise<CatalogAlbumCandidate[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    term
  )}&country=${country}&entity=album&limit=10`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Catalog HTTP ${response.status}`);
  }
  const data = (await response.json()) as { results?: CatalogAlbumCandidate[] };
  return Array.isArray(data.results) ? data.results : [];
}

async function queryDeezerCatalog(term: string): Promise<DeezerAlbumCandidate[]> {
  const url = `https://api.deezer.com/search/album?q=${encodeURIComponent(term)}&limit=10`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(5000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Deezer HTTP ${response.status}`);
  }
  const data = (await response.json()) as { data?: DeezerAlbumCandidate[] };
  return Array.isArray(data.data) ? data.data : [];
}

async function verifyAlbumInCatalog(
  title: string,
  artist: string
): Promise<
  | { status: 'found'; match: VerifiedAlbumMatch; coverUrl: string }
  | { status: 'not_found' }
  | { status: 'unavailable' }
> {
  const combinedTerm = `${artist} ${title}`.trim();

  const [itResult, dzResult] = await Promise.allSettled([
    queryItunesCatalog(combinedTerm, 'it'),
    queryDeezerCatalog(combinedTerm),
  ]);

  let anyProviderSucceeded = false;
  let match: VerifiedAlbumMatch | null = null;

  if (itResult.status === 'fulfilled') {
    anyProviderSucceeded = true;
    match = findBestCatalogMatch(title, artist, itResult.value);
  }

  if (!match && dzResult.status === 'fulfilled') {
    anyProviderSucceeded = true;
    match = findBestDeezerMatch(title, artist, dzResult.value);
  }

  if (!match) {
    try {
      const usCandidates = await queryItunesCatalog(combinedTerm, 'us');
      anyProviderSucceeded = true;
      match = findBestCatalogMatch(title, artist, usCandidates);
    } catch {
      // Ignore fallback error if primary providers already responded
    }
  }

  if (!anyProviderSucceeded) {
    return { status: 'unavailable' };
  }

  if (!match) {
    return { status: 'not_found' };
  }

  const coverUrl =
    match.rawCoverUrl && isAllowedCoverHost(match.rawCoverUrl)
      ? `/api/cover-proxy?url=${encodeURIComponent(match.rawCoverUrl)}`
      : '';

  return { status: 'found', match, coverUrl };
}

const tracksCache = new Map<
  string,
  { expiresAt: number; tracks: NormalizedAlbumTrack[] }
>();

async function lookupItunesTracks(
  collectionId: string,
  country: 'it' | 'us'
): Promise<NormalizedAlbumTrack[]> {
  const url = `https://itunes.apple.com/lookup?id=${encodeURIComponent(
    collectionId
  )}&entity=song&country=${country}&limit=100`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`iTunes lookup HTTP ${response.status}`);
  }
  const data = (await response.json()) as { results?: CatalogTrackCandidate[] };
  return normalizeItunesTracks(Array.isArray(data.results) ? data.results : []);
}

async function lookupDeezerTracks(
  deezerAlbumId: string,
  fallbackArtist: string
): Promise<NormalizedAlbumTrack[]> {
  const url = `https://api.deezer.com/album/${encodeURIComponent(deezerAlbumId)}/tracks?limit=100`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Deezer tracks HTTP ${response.status}`);
  }
  const data = (await response.json()) as { data?: DeezerTrackCandidate[] };
  return normalizeDeezerTracks(Array.isArray(data.data) ? data.data : [], fallbackArtist);
}

async function fetchAlbumTracks(input: {
  catalogId: string;
  title: string;
  artist: string;
}): Promise<NormalizedAlbumTrack[]> {
  const cacheKey = `${input.catalogId}|${input.artist.toLowerCase()}|${input.title.toLowerCase()}`;
  const cached = tracksCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.tracks;
  }

  let resolvedCatalogId = input.catalogId.trim();
  let tracks: NormalizedAlbumTrack[] = [];

  if (/^\d+$/.test(resolvedCatalogId)) {
    try {
      tracks = await lookupItunesTracks(resolvedCatalogId, 'it');
      if (tracks.length === 0) {
        tracks = await lookupItunesTracks(resolvedCatalogId, 'us');
      }
    } catch {
      // Fall through to catalog search fallback
    }
  } else if (/^dz-\d+$/.test(resolvedCatalogId)) {
    try {
      tracks = await lookupDeezerTracks(resolvedCatalogId.slice(3), input.artist);
    } catch {
      // Fall through to catalog search fallback
    }
  }

  if (tracks.length === 0 && input.title && input.artist) {
    const verified = await verifyAlbumInCatalog(input.title, input.artist);
    if (verified.status === 'found') {
      resolvedCatalogId = verified.match.catalogId;
      if (/^\d+$/.test(resolvedCatalogId)) {
        try {
          tracks = await lookupItunesTracks(resolvedCatalogId, 'it');
          if (tracks.length === 0) {
            tracks = await lookupItunesTracks(resolvedCatalogId, 'us');
          }
        } catch {
          // Ignore
        }
      } else if (/^dz-\d+$/.test(resolvedCatalogId)) {
        try {
          tracks = await lookupDeezerTracks(resolvedCatalogId.slice(3), input.artist);
        } catch {
          // Ignore
        }
      }
    }
  }

  if (tracks.length > 0 && tracks.every((t) => !t.previewUrl) && input.title && input.artist) {
    try {
      const dzCandidates = await queryDeezerCatalog(`${input.artist} ${input.title}`.trim());
      const dzMatch = findBestDeezerMatch(input.title, input.artist, dzCandidates);
      if (dzMatch && /^dz-\d+$/.test(dzMatch.catalogId)) {
        const dzTracks = await lookupDeezerTracks(dzMatch.catalogId.slice(3), input.artist);
        if (dzTracks.some((t) => Boolean(t.previewUrl))) {
          tracks = dzTracks;
        }
      }
    } catch {
      // Keep original tracklist without previews if fallback fails
    }
  }

  if (tracks.length > 0) {
    tracksCache.set(cacheKey, {
      expiresAt: Date.now() + 5 * 60 * 1000,
      tracks,
    });
  }

  return tracks;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const getActiveConnections = (): number => Math.max(1, wss.clients.size);

  const broadcast = (message: ServerWsMessage): void => {
    const serialized = JSON.stringify(message);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };

  wss.on('connection', (ws) => {
    broadcast({
      type: 'presence:updated',
      payload: { activeConnections: getActiveConnections() },
    });

    ws.on('close', () => {
      broadcast({
        type: 'presence:updated',
        payload: { activeConnections: getActiveConnections() },
      });
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', activeConnections: getActiveConnections() });
  });

  app.get('/api/cover-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl || !isAllowedCoverHost(rawUrl)) {
      res.status(400).send('Invalid cover URL');
      return;
    }

    try {
      const upstream = await fetch(rawUrl, { signal: AbortSignal.timeout(6000) });
      if (!upstream.ok) {
        res.status(502).send('Cover unavailable');
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(400).send('Invalid media type');
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(502).send('Failed to fetch cover');
    }
  });

  app.post('/api/albums/verify', async (req, res) => {
    const { title, artist } = req.body as { title?: string; artist?: string };
    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    const cleanArtist = typeof artist === 'string' ? artist.trim() : '';

    if (cleanTitle.length < 2 || cleanArtist.length < 2) {
      res.status(400).json({
        verified: false,
        error: 'Inserisci titolo e artista (almeno 2 caratteri ciascuno) per verificare.',
      });
      return;
    }

    const result = await verifyAlbumInCatalog(cleanTitle, cleanArtist);
    if (result.status === 'unavailable') {
      res.status(503).json({
        verified: false,
        error: 'Servizio di verifica catalogo momentaneamente non raggiungibile. Riprova.',
      });
      return;
    }

    if (result.status === 'not_found') {
      res.json({
        verified: false,
        error:
          'Album non trovato nei cataloghi musicali ufficiali. Controlla titolo e artista.',
      });
      return;
    }

    res.json({
      verified: true,
      match: {
        catalogId: result.match.catalogId,
        title: result.match.title,
        artist: result.match.artist,
        year: result.match.year,
        tracksCount: result.match.tracksCount,
        label: result.match.label,
        coverUrl: result.coverUrl,
      },
    });
  });

  app.get('/api/albums/tracks', async (req, res) => {
    const catalogId = typeof req.query.catalogId === 'string' ? req.query.catalogId.trim() : '';
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';

    if (!catalogId && (!title || !artist)) {
      res.status(400).json({
        error: 'Specifica l’identificativo o titolo e artista dell’album.',
        tracks: [],
      });
      return;
    }

    try {
      const tracks = await fetchAlbumTracks({ catalogId, title, artist });
      res.json({ tracks });
    } catch {
      res.status(503).json({
        error: 'Impossibile recuperare la lista dei brani in questo momento.',
        tracks: [],
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AOTY 2026 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

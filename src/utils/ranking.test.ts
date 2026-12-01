import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyVoteToggle,
  computeLeaderboardStats,
  formatRelativeTimeIt,
  sortAndRankAlbums,
  validateAlbumInput,
  validateCommentInput,
} from './ranking';
import type { Album, AlbumComment } from '../types/album';

const sampleAlbums: Album[] = [
  {
    id: 'alb-1',
    title: 'Solstizio di Cemento',
    artist: 'Chiara Valenti',
    label: 'Bomba Dischi',
    year: 2026,
    tracksCount: 11,
    duration: '41:18',
    coverAccent: '#3B82F6',
    coverMotif: 'arch',
    description: 'Chitarre acustiche e architetture sonore.',
    votes: 120,
    voterIds: ['u1', 'u2'],
    createdAt: '2026-10-10T10:00:00.000Z',
  },
  {
    id: 'alb-2',
    title: 'Notturni sul Naviglio',
    artist: 'Lorenzo Ferri',
    label: '42 Records',
    year: 2026,
    tracksCount: 9,
    duration: '38:04',
    coverAccent: '#3B82F6',
    coverMotif: 'wave',
    description: 'Sintetizzatori analogici e jazz notturno.',
    votes: 140,
    voterIds: ['u3'],
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 'alb-3',
    title: 'Vetro Rosso',
    artist: 'Maddalena Conti',
    label: 'Island Italia',
    year: 2026,
    tracksCount: 12,
    duration: '44:12',
    coverAccent: '#3B82F6',
    coverMotif: 'vinyl',
    description: 'Pop orchestrale e arrangiamenti d’archi.',
    votes: 120,
    voterIds: [],
    createdAt: '2026-09-15T10:00:00.000Z',
  },
  {
    id: 'alb-4',
    title: 'Oro & Lino',
    artist: 'Dario Sanna',
    label: 'Woodworm',
    year: 2026,
    tracksCount: 10,
    duration: '36:50',
    coverAccent: '#3B82F6',
    coverMotif: 'grid',
    description: 'Cantautorato caldo e intimo.',
    votes: 60,
    voterIds: ['u1'],
    createdAt: '2026-11-20T10:00:00.000Z',
  },
];

const sampleComments: AlbumComment[] = [
  {
    id: 'c1',
    albumId: 'alb-3',
    author: 'Marco',
    text: 'Produzione impeccabile.',
    rating: 5,
    likes: 3,
    likedBy: [],
    createdAt: '2026-11-25T10:00:00.000Z',
  },
  {
    id: 'c2',
    albumId: 'alb-3',
    author: 'Elena',
    text: 'Testi molto ispirati.',
    rating: 5,
    likes: 1,
    likedBy: [],
    createdAt: '2026-11-25T11:00:00.000Z',
  },
  {
    id: 'c3',
    albumId: 'alb-1',
    author: 'Luca',
    text: 'Brano di apertura potentissimo.',
    rating: 4,
    likes: 0,
    likedBy: [],
    createdAt: '2026-11-25T12:00:00.000Z',
  },
];

test('sortAndRankAlbums orders by votes desc and breaks ties by comment count', () => {
  const ranked = sortAndRankAlbums(sampleAlbums, sampleComments, 'votes', '', 'u1');
  assert.equal(ranked[0].id, 'alb-2');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].id, 'alb-3');
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[2].id, 'alb-1');
  assert.equal(ranked[2].rank, 3);
  assert.equal(ranked[2].hasVoted, true);
  assert.equal(ranked[0].hasVoted, false);
});

test('sortAndRankAlbums preserves global rank when filtered by search', () => {
  const searched = sortAndRankAlbums(sampleAlbums, sampleComments, 'votes', 'ferri');
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'alb-2');
  assert.equal(searched[0].rank, 1);

  const searchedOther = sortAndRankAlbums(sampleAlbums, sampleComments, 'votes', 'valenti');
  assert.equal(searchedOther.length, 1);
  assert.equal(searchedOther[0].rank, 3);
});

test('sortAndRankAlbums supports sorting by comments and recent date', () => {
  const byComments = sortAndRankAlbums(sampleAlbums, sampleComments, 'comments', '');
  assert.equal(byComments[0].id, 'alb-3');

  const byRecent = sortAndRankAlbums(sampleAlbums, sampleComments, 'recent', '');
  assert.equal(byRecent[0].id, 'alb-4');
});

test('applyVoteToggle enforces max 3 votes per voter and toggles off cleanly', () => {
  const addThird = applyVoteToggle(sampleAlbums, 'alb-2', 'u1', 3);
  assert.equal(addThird.ok, true);
  if (!addThird.ok) return;
  assert.equal(addThird.action, 'added');
  assert.equal(addThird.albums.find((a) => a.id === 'alb-2')?.votes, 141);

  const addFourth = applyVoteToggle(addThird.albums, 'alb-3', 'u1', 3);
  assert.equal(addFourth.ok, false);

  const removeOne = applyVoteToggle(addThird.albums, 'alb-1', 'u1', 3);
  assert.equal(removeOne.ok, true);
  if (!removeOne.ok) return;
  assert.equal(removeOne.action, 'removed');
  assert.equal(removeOne.albums.find((a) => a.id === 'alb-1')?.votes, 119);
});

test('computeLeaderboardStats aggregates total votes, comments, and leader', () => {
  const stats = computeLeaderboardStats(sampleAlbums, sampleComments, 4);
  assert.equal(stats.totalVotes, 440);
  assert.equal(stats.totalAlbums, 4);
  assert.equal(stats.totalComments, 3);
  assert.equal(stats.activeConnections, 4);
  assert.equal(stats.leaderAlbumId, 'alb-2');
});

test('validateCommentInput rejects empty inputs and validates bounds', () => {
  assert.equal(validateCommentInput(' ', 'Ottimo disco', 5).ok, false);
  assert.equal(validateCommentInput('Giulia', 'ok', 5).ok, false);
  assert.equal(validateCommentInput('Giulia', 'Disco straordinario dall’inizio alla fine.', 6).ok, false);

  const valid = validateCommentInput('  Giulia  ', '  Disco straordinario dall’inizio alla fine. ', 5);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.author, 'Giulia');
    assert.equal(valid.value.rating, 5);
  }
});

test('validateAlbumInput validates title, artist, and optional label without genre', () => {
  assert.equal(
    validateAlbumInput({ title: 'A', artist: 'B', label: '' }).ok,
    false
  );
  const ok = validateAlbumInput({
    title: '  Nuova Luce ',
    artist: ' Matteo Riva ',
    label: '',
    tracksCount: 12,
    duration: '43:10',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.label, 'Catalogo Ufficiale');
    assert.equal(ok.value.tracksCount, 12);
  }
});

test('formatRelativeTimeIt formats seconds, minutes, and hours cleanly', () => {
  const base = Date.UTC(2026, 10, 30, 12, 0, 0);
  assert.equal(formatRelativeTimeIt(new Date(base - 20_000).toISOString(), base), 'adesso');
  assert.equal(formatRelativeTimeIt(new Date(base - 5 * 60_000).toISOString(), base), '5 min fa');
  assert.equal(formatRelativeTimeIt(new Date(base - 2 * 3600_000).toISOString(), base), '2 ore fa');
});

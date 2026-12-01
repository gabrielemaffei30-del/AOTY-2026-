import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanCopyrightLabel,
  computeStringMatchScore,
  findBestCatalogMatch,
  findBestDeezerMatch,
  formatTrackDuration,
  isAllowedCoverHost,
  isAllowedPreviewUrl,
  normalizeDeezerTracks,
  normalizeItunesTracks,
  toHighResArtworkUrl,
} from './albumVerify';

test('computeStringMatchScore matches exact, parenthetical, and diacritic variants', () => {
  assert.equal(computeStringMatchScore('Discovery', 'Discovery'), 1);
  assert.ok(computeStringMatchScore('Random Access Memories', 'Random Access Memories (10th Anniversary Edition)') > 0.75);
  assert.ok(computeStringMatchScore('Citta Vuota', 'Città Vuota') === 1);
  assert.ok(computeStringMatchScore('asdfghjkl', 'Discovery') < 0.3);
});

test('findBestCatalogMatch picks genuine match and rejects fake albums', () => {
  const candidates = [
    {
      collectionId: 697194953,
      wrapperType: 'collection',
      artistName: 'Daft Punk',
      collectionName: 'Discovery',
      artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg',
      releaseDate: '2001-03-12T08:00:00Z',
      trackCount: 14,
      copyright: '℗ 2001 Daft Life Ltd.',
    },
  ];

  const valid = findBestCatalogMatch('discovery', 'daft punk', candidates);
  assert.ok(valid !== null);
  assert.equal(valid?.title, 'Discovery');
  assert.equal(valid?.year, 2001);
  assert.equal(valid?.rawCoverUrl, 'https://is1-ssl.mzstatic.com/image/thumb/x/600x600bb.jpg');

  const fakeTitle = findBestCatalogMatch('Album Che Non Esiste Mai', 'Daft Punk', candidates);
  assert.equal(fakeTitle, null);

  const wrongArtist = findBestCatalogMatch('Discovery', 'Pinco Pallino', candidates);
  assert.equal(wrongArtist, null);
});

test('findBestDeezerMatch matches Italian albums and ignores singles', () => {
  const candidates = [
    {
      id: 137556512,
      title: 'Persona',
      cover_big: 'https://cdn-images.dzcdn.net/images/cover/abc/500x500-000000-80-0-0.jpg',
      nb_tracks: 17,
      record_type: 'album',
      artist: { name: 'Marracash' },
    },
  ];

  const valid = findBestDeezerMatch('persona', 'marracash', candidates);
  assert.ok(valid !== null);
  assert.equal(valid?.title, 'Persona');
  assert.equal(valid?.tracksCount, 17);
  assert.equal(
    valid?.rawCoverUrl,
    'https://cdn-images.dzcdn.net/images/cover/abc/500x500-000000-80-0-0.jpg'
  );
});

test('toHighResArtworkUrl and cleanCopyrightLabel format metadata cleanly', () => {
  assert.equal(
    toHighResArtworkUrl('https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg'),
    'https://is1-ssl.mzstatic.com/image/thumb/a/600x600bb.jpg'
  );
  assert.equal(cleanCopyrightLabel('℗ 2024 Bomba Dischi'), 'Bomba Dischi');
});

test('isAllowedCoverHost enforces https and allowlisted artwork hosts', () => {
  assert.equal(isAllowedCoverHost('https://is1-ssl.mzstatic.com/image/thumb/a/600x600bb.jpg'), true);
  assert.equal(isAllowedCoverHost('https://cdn-images.dzcdn.net/images/cover/a/500x500.jpg'), true);
  assert.equal(isAllowedCoverHost('http://is1-ssl.mzstatic.com/image/thumb/a/600x600bb.jpg'), false);
  assert.equal(isAllowedCoverHost('https://evil.example.com/image.jpg'), false);
});

test('normalizeItunesTracks and normalizeDeezerTracks order tracks and validate previews', () => {
  const itunesTracks = normalizeItunesTracks([
    { wrapperType: 'collection', trackName: 'Ignore Me' },
    {
      wrapperType: 'track',
      trackId: 2,
      trackNumber: 2,
      discNumber: 1,
      trackName: 'Aerodynamic',
      artistName: 'Daft Punk',
      trackTimeMillis: 212000,
      previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/sample2.m4a',
    },
    {
      wrapperType: 'track',
      trackId: 1,
      trackNumber: 1,
      discNumber: 1,
      trackName: 'One More Time',
      artistName: 'Daft Punk',
      trackTimeMillis: 320000,
      previewUrl: 'http://insecure.example.com/bad.m4a',
    },
  ]);

  assert.equal(itunesTracks.length, 2);
  assert.equal(itunesTracks[0].title, 'One More Time');
  assert.equal(itunesTracks[0].previewUrl, null);
  assert.equal(itunesTracks[1].title, 'Aerodynamic');
  assert.equal(
    itunesTracks[1].previewUrl,
    'https://audio-ssl.itunes.apple.com/itunes-assets/sample2.m4a'
  );
  assert.equal(formatTrackDuration(212000), '3:32');

  const dzTracks = normalizeDeezerTracks(
    [
      {
        id: 10,
        title: 'Brano Uno',
        duration: 185,
        track_position: 1,
        disk_number: 1,
        preview: 'https://cdnt-preview.dzcdn.net/api/1/1/abc.mp3',
      },
    ],
    '22simba'
  );
  assert.equal(dzTracks.length, 1);
  assert.equal(dzTracks[0].artist, '22simba');
  assert.equal(dzTracks[0].durationMs, 185000);
  assert.equal(isAllowedPreviewUrl(dzTracks[0].previewUrl ?? undefined), true);
  assert.equal(isAllowedPreviewUrl('https://evil.example.com/preview.mp3'), false);
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules includes all collections from firebase-blueprint.json and Eight Pillars guards', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
    firestore: Record<string, unknown>;
  };

  // Global catch-all default deny
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);

  // Required security primitives
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isVerifiedUser\(\)/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isAdmin\(\)/);
  assert.match(rules, /gabrielemaffei30@gmail\.com/);

  // Every blueprint collection has an explicit match block
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const leafSegment = collectionPath.split('/').filter(Boolean).slice(-2, -1)[0];
    assert.ok(
      rules.includes(`match /${leafSegment}/`),
      `Missing match block for blueprint path ${collectionPath}`
    );
  }

  // Strict schema & atomicity guards
  assert.match(rules, /function isBootstrappedAdmin\(\)/);
  assert.match(rules, /function isValidAlbum\(data\)/);
  assert.match(rules, /function isValidVote\(data, albumId, voterUid\)/);
  assert.match(rules, /voterName/);
  assert.match(rules, /voterEmail/);
  assert.match(rules, /function isValidUserVoteQuota\(data, uid\)/);
  assert.match(rules, /function isValidComment\(data\)/);
  assert.match(rules, /function isValidCommentLike\(data, commentId, likerUid\)/);
  assert.match(rules, /existsAfter\(/);
  assert.match(rules, /getAfter\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
});

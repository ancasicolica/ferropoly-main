const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const base = path.join(__dirname, '../../../webapp-v4/apps/check-in');
const read = file => fs.readFileSync(path.join(base, file), 'utf8');

test('challenge uploads use the persistent uploader and retain the challenge association', () => {
  const challenge = read('components/challenges/CheckInChallenge.vue');
  const pictures = read('components/challenges/CheckInChallengePictures.vue');
  const imageInputs = read('components/upload/ImageUploadInputs.vue');
  const root = read('components/CheckInRoot.vue');
  const upload = read('lib/useCheckInUpload.js');
  const api = read('lib/picUploader.js');

  assert.match(challenge, /<CheckInChallengePictures :challenge="challenge" :can-contribute="isWithinChallengePeriod && !isChallengeAccomplished"\s*\/>/);
  assert.match(pictures, /v-if="challenge\.proof\.picture/);
  assert.match(pictures, /<ImageUploadInputs/);
  assert.match(imageInputs, /capture: 'environment'/);
  assert.match(pictures, /onFileSelect\(event, props\.challenge\._id, props\.challenge\.schedule\?\.end\)/);
  assert.match(root, /provide\('checkInUpload'/);
  assert.match(upload, /challengeId: picture\.challengeId/);
  assert.match(upload, /challengeId[,}]/);
  assert.match(api, /challengeId: get\(options, 'challengeId'/);
});
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('challenge videos use their own content type throughout the upload', () => {
  assert.match(read('webapp-v4/apps/check-in/components/challenges/CheckInChallengePictures.vue'), /accept="video\/mp4,video\/quicktime,video\/webm"/);
  assert.match(read('webapp-v4/apps/check-in/components/upload/CheckInUpload.vue'), /picture\.file\.type\.startsWith\('video\/'\)/);
  assert.match(read('webapp-v4/apps/check-in/lib/picUploader.js'), /contentType/);
  assert.match(read('main/lib/picBucket.js'), /video\/quicktime/);
  assert.match(read('common/models/picBucketModel.js'), /contentType:/);
});
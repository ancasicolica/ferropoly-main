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

test('challenge video uploads allow up to 250 MB', () => {
  const component = read('webapp-v4/apps/check-in/components/challenges/CheckInChallengePictures.vue');

  assert.match(component, /accept="video\/mp4,video\/quicktime,video\/webm" :max-file-size="250000000"/);
  assert.match(component, /Video auswählen \(max\. 250 MB\)/);
});

test('all check-in file uploads show an oversized-file error in German', () => {
  const components = [
    read('webapp-v4/apps/check-in/components/challenges/CheckInChallengePictures.vue'),
    read('webapp-v4/apps/check-in/components/upload/CheckInUpload.vue')
  ];
  const expectedMessage = 'invalid-file-size-message="Datei {0} ist zu gross. Die maximale Dateigrösse beträgt {1}."';

  for (const component of components) {
    const fileUploadTags = component.match(/<FileUpload\b[^>]*>/g) || [];

    assert.ok(fileUploadTags.length > 0);
    assert.ok(fileUploadTags.every(tag => tag.includes(expectedMessage)));
  }
});
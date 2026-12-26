/**
 * Tests EXIF persistence on PicBucket upload announcements in ferropoly-main.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 26.12.2026
 */

const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const path = require('node:path');
const test = require('node:test');
const SandboxedModule = require('sandboxed-module');

const savedPictures = [];
let fileNumber = 0;

class TestStorage {
  bucket() {
    return {
      file: filename => ({
        getSignedUrl: async () => [`https://storage.example/${filename}`]
      })
    };
  }
}

class TestPictureModel {}

const picBucketFactory = SandboxedModule.require(path.join(__dirname, '../../../main/lib/picBucket'), {
  globals: {process},
  requires: {
    '../../common/lib/logger': {getLogger: () => ({info() {}, error() {}})},
    lodash: require('lodash'),
    '@google-cloud/storage': {Storage: TestStorage},
    uuid: {v4: () => `picture-${++fileNumber}`},
    '../../common/models/picBucketModel': {
      Model: TestPictureModel,
      save: async picture => savedPictures.push(picture)
    },
    './pictureExif': require('../../../main/lib/pictureExif'),
    axios: {default: {get: async () => ({data: {}})}},
    'node:events': EventEmitter
  }
});

const originalCredentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;
process.env.GOOGLE_APPLICATION_CREDENTIALS = 'test-credentials.json';
const picBucket = picBucketFactory({bucket: 'test-bucket', baseUrl: 'https://storage.example'});
if (originalCredentials === undefined) {
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
} else {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = originalCredentials;
}

test('stores only valid EXIF metadata on image announcements and ignores it for videos', async () => {
  savedPictures.length = 0;
  fileNumber = 0;
  const validExif = {
    captureDate: '2026-12-26T08:00:00.123Z',
    position: {lat: 46, lng: 7},
    unexpected: 'discard this'
  };

  await picBucket.announceUpload('game', 'team', {exif: validExif});
  await picBucket.announceUpload('game', 'team', {exif: {captureDate: '2026-12-26T09:00:00+01:00'}});
  await picBucket.announceUpload('game', 'team', {exif: {captureDate: 'invalid', position: {lat: 91, lng: 7}}});
  await picBucket.announceUpload('game', 'team', {contentType: 'video/mp4', exif: validExif});

  assert.equal(savedPictures[0].exif.captureDate.toISOString(), '2026-12-26T08:00:00.123Z');
  assert.deepEqual(savedPictures[0].exif.position, {lat: 46, lng: 7});
  assert.deepEqual(savedPictures[1].exif, {captureDate: new Date('2026-12-26T08:00:00.000Z')});
  assert.equal(savedPictures[2].exif, undefined);
  assert.equal(savedPictures[3].contentType, 'video/mp4');
  assert.equal(savedPictures[3].exif, undefined);
});
/**
 * Tests EXIF parsing for uploaded JPEGs in ferropoly-main.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 26.12.2026
 */

const assert = require('node:assert/strict');
const piexif = require('piexifjs');
const test = require('node:test');

const {normalizeUploadedPictureExif, parsePictureExif} = require('../../../main/lib/pictureExif');
const picBucketModel = require('../../../common/models/picBucketModel');
const cleanJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//9oACAEBAAEFAmT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/AX//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oCAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//9oACAEBAAE/Ix//2Q==';
const offsetTimeOriginalTag = 0x9011;

/** Registers the EXIF time-zone tag omitted by the bundled piexifjs version. */
function registerOffsetTimeTag() {
  piexif.ExifIFD.OffsetTimeOriginal = offsetTimeOriginalTag;
  piexif.TAGS.Exif[offsetTimeOriginalTag] = {name: 'OffsetTimeOriginal', type: 'Ascii'};
}

/** Creates a JPEG containing the supplied EXIF fields. */
function createJpeg(exif) {
  registerOffsetTimeTag();
  const data = piexif.insert(piexif.dump({
    '0th': {},
    Exif: {},
    GPS: {},
    Interop: {},
    '1st': {},
    thumbnail: null,
    ...exif
  }), cleanJpeg);
  delete piexif.ExifIFD.OffsetTimeOriginal;
  delete piexif.TAGS.Exif[offsetTimeOriginalTag];
  return Buffer.from(data.split(',')[1], 'base64');
}

test('reads EXIF capture time with offset and southern/western GPS coordinates', () => {
  const image = createJpeg({
    Exif: {
      [piexif.ExifIFD.DateTimeOriginal]: '2026:12:26 09:00:00',
      [piexif.ExifIFD.SubSecTimeOriginal]: '123',
      [offsetTimeOriginalTag]: '+01:00'
    },
    GPS: {
      [piexif.GPSIFD.GPSLatitudeRef]: 'S',
      [piexif.GPSIFD.GPSLatitude]: [[33, 1], [51, 1], [5400, 100]],
      [piexif.GPSIFD.GPSLongitudeRef]: 'W',
      [piexif.GPSIFD.GPSLongitude]: [[151, 1], [12, 1], [0, 1]]
    }
  });

  assert.deepEqual(parsePictureExif(image), {
    captureDate: '2026-12-26T08:00:00.123Z',
    position: {lat: -33.865, lng: -151.2}
  });
});

test('treats a capture time without offset as Swiss local time', () => {
  const image = createJpeg({
    Exif: {[piexif.ExifIFD.DateTimeOriginal]: '2026:12:26 09:00:00'}
  });

  assert.deepEqual(parsePictureExif(image), {
    captureDate: '2026-12-26T08:00:00.000Z',
    position: null
  });
});

test('returns available GPS when the capture time is missing and ignores malformed or absent EXIF', () => {
  const image = createJpeg({
    GPS: {
      [piexif.GPSIFD.GPSLatitudeRef]: 'N',
      [piexif.GPSIFD.GPSLatitude]: [[46, 1], [0, 1], [0, 1]],
      [piexif.GPSIFD.GPSLongitudeRef]: 'E',
      [piexif.GPSIFD.GPSLongitude]: [[7, 1], [0, 1], [0, 1]]
    }
  });
  const malformedImage = Buffer.from(piexif.insert('Exif\u0000\u0000broken', cleanJpeg).split(',')[1], 'base64');

  assert.deepEqual(parsePictureExif(image), {captureDate: null, position: {lat: 46, lng: 7}});
  assert.equal(parsePictureExif(Buffer.from(cleanJpeg.split(',')[1], 'base64')), null);
  assert.equal(parsePictureExif(malformedImage), null);
});

test('omits incomplete or invalid EXIF fields without rejecting valid metadata', () => {
  const image = createJpeg({
    Exif: {[piexif.ExifIFD.DateTimeOriginal]: 'not a date'},
    GPS: {
      [piexif.GPSIFD.GPSLatitudeRef]: 'S',
      [piexif.GPSIFD.GPSLatitude]: [[46, 1], [0, 1], [0, 1]],
      [piexif.GPSIFD.GPSLongitudeRef]: 'E'
    }
  });

  assert.equal(parsePictureExif(image), null);
});

test('normalizes valid client metadata and preserves independently valid EXIF fields', () => {
  const withDateAndPosition = normalizeUploadedPictureExif({
    captureDate: '2026-12-26T08:00:00.123Z',
    position: {lat: -33.865, lng: -151.2},
    ignored: 'untrusted extra field'
  });
  assert.equal(withDateAndPosition.captureDate.toISOString(), '2026-12-26T08:00:00.123Z');
  assert.deepEqual(withDateAndPosition.position, {lat: -33.865, lng: -151.2});

  assert.deepEqual(normalizeUploadedPictureExif({captureDate: 'invalid', position: {lat: 46, lng: 7}}), {
    position: {lat: 46, lng: 7}
  });
  assert.deepEqual(normalizeUploadedPictureExif({captureDate: '2026-12-26T09:00:00+01:00'}), {
    captureDate: new Date('2026-12-26T08:00:00.000Z')
  });
});

test('rejects invalid client dates and out-of-range positions without storing empty metadata', () => {
  assert.equal(normalizeUploadedPictureExif({captureDate: '2026-12-26T09:00:00'}), undefined);
  assert.equal(normalizeUploadedPictureExif({position: {lat: 91, lng: 7}}), undefined);
  assert.equal(normalizeUploadedPictureExif({position: {lat: 46, lng: Infinity}}), undefined);
  assert.equal(normalizeUploadedPictureExif(null), undefined);
});

test('keeps EXIF excluded from PicBucket queries unless an admin explicitly requests it', async () => {
  const schemaPath = picBucketModel.Model.schema.path('exif');
  assert.equal(schemaPath.options.select, false);

  const originalFind = picBucketModel.Model.find;
  const selections = [];
  picBucketModel.Model.find = () => ({
    select(fields) {
      selections.push(fields);
      return this;
    },
    exec: async () => []
  });
  try {
    await picBucketModel.findPicsByFilter({gameId: 'game'}, {includeExif: true});
    await picBucketModel.findPicsByFilter({gameId: 'game'});
  }
  finally {
    picBucketModel.Model.find = originalFind;
  }
  assert.deepEqual(selections, ['+exif']);
});
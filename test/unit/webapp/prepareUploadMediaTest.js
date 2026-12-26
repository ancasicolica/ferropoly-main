const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const piexif = require('piexifjs');
const {DateTime} = require('luxon');

const source = fs.readFileSync(path.join(__dirname, '../../../webapp-v4/apps/check-in/lib/prepareUploadMedia.js'), 'utf8');
const script = source.replace(/^import .*;\s*$/gm, '').replace(/^export /gm, '');
const cleanJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//9oACAEBAAEFAmT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/AX//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oCAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//9oACAEBAAE/Ix//2Q==';
const jpegBytes = Buffer.from(cleanJpeg.split(',')[1], 'base64');
const offsetTimeOriginalTag = 0x9011;

/** Compiles the media preparation module with browser image APIs supplied by the test. */
function createMediaPreparer(sourceDataURL) {
  const file = {type: 'image/jpeg'};
  const canvasSizes = [];
  class TestFileReader {
    readAsDataURL(blob) {
      this.result = blob === file ? sourceDataURL : cleanJpeg;
      queueMicrotask(() => this.onload());
    }
  }
  class TestImage {
    set src(value) {
      this.width = 4000;
      this.height = 3000;
      queueMicrotask(() => this.onload());
    }
  }
  const document = {
    createElement: () => {
      const canvas = {
        getContext: () => ({drawImage() {}}),
        toBlob: callback => callback(new Blob([jpegBytes], {type: 'image/jpeg'}))
      };
      Object.defineProperty(canvas, 'width', {set: value => { canvasSizes.at(-1).width = value; }});
      Object.defineProperty(canvas, 'height', {set: value => { canvasSizes.at(-1).height = value; }});
      canvasSizes.push({});
      return canvas;
    }
  };
  const prepareUploadMedia = new Function('piexif', 'DateTime', 'FileReader', 'Image', 'document', `${script}\nreturn prepareUploadMedia;`)(piexif, DateTime, TestFileReader, TestImage, document);
  return {file, canvasSizes, prepareUploadMedia};
}

/** Converts a blob's JPEG bytes to a data URL for EXIF assertions. */
async function blobToDataURL(blob) {
  return `data:image/jpeg;base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;
}

test('preserves capture time, time zone and GPS in the resized main image only', async () => {
  piexif.ExifIFD.OffsetTimeOriginal = offsetTimeOriginalTag;
  piexif.TAGS.Exif[offsetTimeOriginalTag] = {name: 'OffsetTimeOriginal', type: 'Ascii'};
  const sourceExif = {
    '0th': {[piexif.ImageIFD.Orientation]: 6},
    Exif: {
      [piexif.ExifIFD.DateTimeOriginal]: '2026:12:26 09:00:00',
      [piexif.ExifIFD.SubSecTimeOriginal]: '123',
      [offsetTimeOriginalTag]: '+01:00'
    },
    GPS: {
      [piexif.GPSIFD.GPSVersionID]: [2, 3, 0, 0],
      [piexif.GPSIFD.GPSLatitudeRef]: 'N',
      [piexif.GPSIFD.GPSLatitude]: [[46, 1], [0, 1], [0, 1]],
      [piexif.GPSIFD.GPSLongitudeRef]: 'E',
      [piexif.GPSIFD.GPSLongitude]: [[7, 1], [0, 1], [0, 1]],
      [piexif.GPSIFD.GPSDateStamp]: '2026:12:26'
    },
    Interop: {},
    '1st': {},
    thumbnail: null
  };
  const original = piexif.insert(piexif.dump(sourceExif), cleanJpeg);
  delete piexif.ExifIFD.OffsetTimeOriginal;
  delete piexif.TAGS.Exif[offsetTimeOriginalTag];
  const {file, canvasSizes, prepareUploadMedia} = createMediaPreparer(original);

  const {largeBlob, thumbBlob, exif} = await prepareUploadMedia(file);
  const mainExif = piexif.load(await blobToDataURL(largeBlob));
  const thumbnailExif = piexif.load(await blobToDataURL(thumbBlob));

  assert.equal(mainExif.Exif[piexif.ExifIFD.DateTimeOriginal], '2026:12:26 09:00:00');
  assert.equal(mainExif.Exif[piexif.ExifIFD.SubSecTimeOriginal], '123');
  assert.equal(mainExif.Exif[offsetTimeOriginalTag], '+01:00');
  assert.deepEqual(mainExif.GPS, sourceExif.GPS);
  assert.deepEqual(exif, {
    captureDate: '2026-12-26T08:00:00.123Z',
    position: {lat: 46, lng: 7}
  });
  assert.equal(mainExif['0th'][piexif.ImageIFD.Orientation], undefined);
  assert.deepEqual(thumbnailExif.Exif, {});
  assert.deepEqual(thumbnailExif.GPS, {});
  assert.deepEqual(canvasSizes, [{width: 2800, height: 2100}, {width: 360, height: 270}]);
});

test('leaves the canvas JPEG unchanged when the source has no EXIF metadata', async () => {
  const {file, prepareUploadMedia} = createMediaPreparer(cleanJpeg);
  const {largeBlob, exif} = await prepareUploadMedia(file);

  assert.deepEqual(Buffer.from(await largeBlob.arrayBuffer()), jpegBytes);
  assert.deepEqual(piexif.load(await blobToDataURL(largeBlob)).Exif, {});
  assert.equal(exif, null);
});

test('leaves the canvas JPEG unchanged when the source EXIF data is malformed', async () => {
  const malformedExif = piexif.insert('Exif\u0000\u0000broken', cleanJpeg);
  assert.throws(() => piexif.load(malformedExif));
  const {file, prepareUploadMedia} = createMediaPreparer(malformedExif);
  const {largeBlob, exif} = await prepareUploadMedia(file);

  assert.deepEqual(Buffer.from(await largeBlob.arrayBuffer()), jpegBytes);
  assert.deepEqual(piexif.load(await blobToDataURL(largeBlob)).Exif, {});
  assert.equal(exif, null);
});

test('still extracts valid reception metadata when EXIF cannot be re-encoded', async () => {
  const sourceExif = {
    '0th': {},
    Exif: {[piexif.ExifIFD.DateTimeOriginal]: '2026:12:26 09:00:00'},
    GPS: {},
    Interop: {},
    '1st': {},
    thumbnail: null
  };
  const original = piexif.insert(piexif.dump(sourceExif), cleanJpeg);
  const originalDump = piexif.dump;
  piexif.dump = () => { throw new Error('EXIF write failed'); };
  try {
    const {file, prepareUploadMedia} = createMediaPreparer(original);
    const {largeBlob, exif} = await prepareUploadMedia(file);

    assert.deepEqual(Buffer.from(await largeBlob.arrayBuffer()), jpegBytes);
    assert.deepEqual(exif, {captureDate: '2026-12-26T08:00:00.000Z', position: null});
  }
  finally {
    piexif.dump = originalDump;
  }
});
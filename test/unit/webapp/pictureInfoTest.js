/**
 * Tests EXIF metadata presentation in the ferropoly-main reception.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 26.12.2026
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {DateTime} = require('luxon');

const pictureLibSource = fs.readFileSync(path.join(__dirname, '../../../webapp-v4/lib/pictureLib.js'), 'utf8');
const pictureLibScript = pictureLibSource.replace(/^import .*;?\s*$/gm, '').replace(/^export .*;?\s*$/gm, '');
const pictureInfoSource = fs.readFileSync(path.join(__dirname, '../../../webapp-v4/lib/components/pictures/PictureInfo.vue'), 'utf8');
const pictureInfoScript = pictureInfoSource.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*;?\s*$/gm, '');

/** Loads the picture utility functions without a frontend bundler. */
function createPictureLib() {
  return new Function('createLuxonDate', `${pictureLibScript}\nreturn {getExifCaptureDateDifferenceMinutes, getGpsDistanceInKm, formatExifPosition, hasValidPosition};`)(value => DateTime.fromISO(value));
}

/** Compiles the PictureInfo setup with controllable Vue dependencies. */
function createPictureInfo(props) {
  const pictureLib = createPictureLib();
  const dependencies = {
    defineProps: () => props,
    useToast: () => ({add() {}}),
    usePropertyStore: () => ({properties: new Map()}),
    usePicBucketStore: () => ({activePicturePropertyId: null, activePictureHidden: false}),
    ref: value => ({value}),
    computed: getter => ({get value() {return getter();}}),
    formatDateTime: value => value,
    formatPosition: () => '',
    formatExifPosition: pictureLib.formatExifPosition,
    hasValidPosition: pictureLib.hasValidPosition,
    getExifCaptureDateDifferenceMinutes: pictureLib.getExifCaptureDateDifferenceMinutes,
    getGpsDistanceInKm: pictureLib.getGpsDistanceInKm,
    getLocationText: () => null,
    pictureTooOldWarningActive: () => false
  };
  return new Function('deps', `const {${Object.keys(dependencies).join(',')}} = deps; ${pictureInfoScript}\nreturn {exifData, captureDateDifferenceMinutes, formattedCaptureDateDifference, gpsDistanceInKm};`)(dependencies);
}

test('computes capture-time difference, ignores missing upload GPS and formats southern/western positions', () => {
  const {getExifCaptureDateDifferenceMinutes, getGpsDistanceInKm, formatExifPosition} = createPictureLib();

  assert.equal(getExifCaptureDateDifferenceMinutes('2026-01-02T00:00:00Z', '2026-01-02T00:05:45Z'), 6);
  assert.equal(getExifCaptureDateDifferenceMinutes(null, '2026-01-02T00:05:45Z'), null);
  assert.equal(getGpsDistanceInKm({lat: -33.865, lng: -151.2}, {lat: 0, lng: 0}), null);
  assert.equal(getGpsDistanceInKm({lat: 46, lng: 7}, {lat: 46.001, lng: 7}).toFixed(2), '0.11');
  assert.equal(formatExifPosition({lat: -33.865, lng: -151.2}), '33.86500°S, 151.20000°W');
});

test('rejects GPS positions when either coordinate is zero or invalid', () => {
  const {hasValidPosition, getGpsDistanceInKm, formatExifPosition} = createPictureLib();

  assert.equal(hasValidPosition({lat: 0, lng: 7}), false);
  assert.equal(hasValidPosition({lat: 46, lng: 0}), false);
  assert.equal(hasValidPosition({lat: 46, lng: 7}), true);
  assert.equal(hasValidPosition({lat: 91, lng: 7}), false);
  assert.equal(getGpsDistanceInKm({lat: 0, lng: 7}, {lat: 46, lng: 7}), null);
  assert.equal(getGpsDistanceInKm({lat: 46, lng: 7}, {lat: 46, lng: 0}), null);
  assert.equal(formatExifPosition({lat: 46, lng: 0}), '');
});

test('reads attached EXIF metadata from the selected reception picture without an HTTP request', () => {
  const picture = {
    _id: 'picture-one',
    lastModifiedDate: '2026-01-02T00:05:45Z',
    position: {lat: 46.001, lng: 7},
    exif: {captureDate: '2026-01-02T00:00:00Z', position: {lat: 46, lng: 7}}
  };
  const props = {picture, readOnly: false};
  const info = createPictureInfo(props);

  assert.deepEqual(info.exifData.value, picture.exif);
  assert.equal(info.captureDateDifferenceMinutes.value, 6);
  assert.equal(info.gpsDistanceInKm.value.toFixed(2), '0.11');

  props.picture = {...picture, _id: 'picture-two', exif: {position: {lat: -33.865, lng: -151.2}}};
  assert.deepEqual(info.exifData.value, props.picture.exif);
});

test('formats capture-time differences as days, hours and minutes without zero days or hours', () => {
  const formattedDifference = differenceMinutes => {
    const info = createPictureInfo({
      picture: {
        lastModifiedDate: '2026-01-02T00:00:00Z',
        exif: {captureDate: new Date(Date.parse('2026-01-02T00:00:00Z') + differenceMinutes * 60000).toISOString()}
      },
      readOnly: false
    });
    return info.formattedCaptureDateDifference.value;
  };

  assert.equal(formattedDifference(0), '0 Minuten');
  assert.equal(formattedDifference(59), '59 Minuten');
  assert.equal(formattedDifference(60), '1 Stunde, 0 Minuten');
  assert.equal(formattedDifference(1440), '1 Tag, 0 Minuten');
  assert.equal(formattedDifference(1501), '1 Tag, 1 Stunde, 1 Minute');
  assert.equal(formattedDifference(2879.5), '2 Tage, 0 Minuten');
});

test('does not expose attached EXIF metadata in read-only galleries', () => {
  const info = createPictureInfo({picture: {_id: 'picture-one', exif: {position: {lat: 46, lng: 7}}}, readOnly: true});

  assert.equal(info.exifData.value, null);
});

test('labels the file date separately and renders EXIF rows only when available', () => {
  assert.match(pictureInfoSource, /<compact-info title="Dateidatum">/);
  assert.match(pictureInfoSource, /v-if="hasValidPosition\(picture\.position\)"\s+title="Position bei Upload \(GPS\)"/);
  assert.match(pictureInfoSource, /v-if="exifData\?\.captureDate"\s+title="Aufnahmedatum"/);
  assert.match(pictureInfoSource, /v-if="hasValidPosition\(exifData\?\.position\)"\s+title="GPS Position des Bildes"/);
  assert.match(pictureInfoSource, /Unterschied zum Dateidatum: \{\{ formattedCaptureDateDifference \}\}/);
  assert.match(pictureInfoSource, /Abweichung zum Upload:/);
  assert.doesNotMatch(pictureInfoSource, /axios|\/picbucket\/exif/);
});
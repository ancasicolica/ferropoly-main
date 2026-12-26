/**
 * Reads capture time and GPS metadata from JPEG files in ferropoly-main.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 26.12.2026
 */

const piexif = require('piexifjs');
const {DateTime} = require('luxon');

const OFFSET_TIME_ORIGINAL_TAG = 0x9011;

/** Registers the EXIF time-zone tag omitted by the installed piexifjs version. */
function registerOffsetTimeOriginalTag() {
  if (!piexif.ExifIFD.OffsetTimeOriginal) {
    piexif.ExifIFD.OffsetTimeOriginal = OFFSET_TIME_ORIGINAL_TAG;
    piexif.TAGS.Exif[OFFSET_TIME_ORIGINAL_TAG] = {name: 'OffsetTimeOriginal', type: 'Ascii'};
  }
}

/** Converts an EXIF GPS rational value to a decimal number. */
function rationalToNumber(value) {
  if (!Array.isArray(value) || value.length !== 2) {
    return null;
  }
  const numerator = Number(value[0]);
  const denominator = Number(value[1]);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}

/** Converts EXIF degrees, minutes and seconds to signed decimal coordinates. */
function readGpsCoordinate(values, reference, positiveReference, negativeReference, maximum) {
  if (!Array.isArray(values) || values.length !== 3 || ![positiveReference, negativeReference].includes(reference)) {
    return null;
  }
  const [degrees, minutes, seconds] = values.map(rationalToNumber);
  if ([degrees, minutes, seconds].some(value => value === null) || degrees < 0 || minutes < 0 || minutes >= 60 || seconds < 0 || seconds >= 60) {
    return null;
  }
  const coordinate = degrees + minutes / 60 + seconds / 3600;
  if (coordinate > maximum) {
    return null;
  }
  return reference === negativeReference ? -coordinate : coordinate;
}

/** Reads a valid EXIF capture timestamp, respecting its offset or Swiss local time. */
function readCaptureDate(exif) {
  const rawDate = exif[piexif.ExifIFD.DateTimeOriginal];
  if (typeof rawDate !== 'string') {
    return null;
  }

  const date = DateTime.fromFormat(rawDate, 'yyyy:LL:dd HH:mm:ss', {zone: 'Europe/Zurich'});
  if (!date.isValid) {
    return null;
  }

  const rawSubseconds = exif[piexif.ExifIFD.SubSecTimeOriginal];
  const subseconds = typeof rawSubseconds === 'string' ? rawSubseconds.match(/^\d+/)?.[0] : null;
  const withSubseconds = subseconds ? date.set({millisecond: Number(subseconds.slice(0, 3).padEnd(3, '0'))}) : date;
  const offset = exif[piexif.ExifIFD.OffsetTimeOriginal];
  if (typeof offset === 'string' && /^[+-](?:0\d|1[0-4]):[0-5]\d$/.test(offset)) {
    const isoDate = `${withSubseconds.toFormat('yyyy-MM-dd\'T\'HH:mm:ss.SSS')}${offset}`;
    const zonedDate = DateTime.fromISO(isoDate, {setZone: true});
    if (zonedDate.isValid) {
      return zonedDate.toUTC().toISO();
    }
  }
  return withSubseconds.toUTC().toISO();
}

/** Extracts the capture time and GPS position from a JPEG buffer, tolerating invalid EXIF. */
function parsePictureExif(jpegBuffer) {
  try {
    registerOffsetTimeOriginalTag();
    const dataUrl = `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`;
    const exif = piexif.load(dataUrl);
    const captureDate = readCaptureDate(exif.Exif || {});
    const latitude = readGpsCoordinate(
      exif.GPS?.[piexif.GPSIFD.GPSLatitude],
      exif.GPS?.[piexif.GPSIFD.GPSLatitudeRef],
      'N',
      'S',
      90
    );
    const longitude = readGpsCoordinate(
      exif.GPS?.[piexif.GPSIFD.GPSLongitude],
      exif.GPS?.[piexif.GPSIFD.GPSLongitudeRef],
      'E',
      'W',
      180
    );
    const position = latitude === null || longitude === null ? null : {lat: latitude, lng: longitude};

    return captureDate || position ? {captureDate, position} : null;
  }
  catch {
    return null;
  }
}

/** Validates EXIF metadata supplied by the check-in client before storing it. */
function normalizeUploadedPictureExif(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  let captureDate;
  if (typeof value.captureDate === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value.captureDate)) {
    const parsedDate = DateTime.fromISO(value.captureDate, {setZone: true});
    if (parsedDate.isValid) {
      captureDate = parsedDate.toJSDate();
    }
  }

  let position;
  const latitude = value.position?.lat;
  const longitude = value.position?.lng;
  if (typeof latitude === 'number' && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
      typeof longitude === 'number' && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180) {
    position = {lat: latitude, lng: longitude};
  }

  if (!captureDate && !position) {
    return undefined;
  }
  return {
    ...(captureDate ? {captureDate} : {}),
    ...(position ? {position} : {})
  };
}

module.exports = {parsePictureExif, normalizeUploadedPictureExif};
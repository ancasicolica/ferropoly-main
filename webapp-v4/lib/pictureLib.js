/**
 * Helper functions for the pictures
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 24.12.2025
 **/

import {createLuxonDate} from '../common/lib/formatters';

/**
 * Extracts and returns the location text from the provided picture information object.
 *
 * @param {Object} pictureInfo - The object containing picture information, including location details.
 * @return {string|null} The extracted location text, or null if the location information is unavailable.
 */
function getLocationText(pictureInfo) {
  const address = pictureInfo?.location?.results?.[0]?.formatted_address;
  if (!address) {
    return null;
  }
  return address.split(', Switzerland')[0];
}

/**
 * Determines whether a warning should be active for a picture based on its last modified date.
 *
 * @param {Object} pictureInfo - An object containing metadata about the picture.
 * @param {Date} pictureInfo.lastModifiedDate - The date when the picture was last modified.
 * @return {boolean} True if the picture's last modified date is older than 12 hours; otherwise, false.
 */
function pictureTooOldWarningActive(pictureInfo) {
  if (!pictureInfo.lastModifiedDate || !pictureInfo.timestamp) {
    return false;
  }
  const lastModifiedDate = createLuxonDate(pictureInfo.lastModifiedDate);
  const timestamp = createLuxonDate(pictureInfo.timestamp);
  const diffInHours = timestamp.diff(lastModifiedDate, 'hours').as('hours');
  return diffInHours > 12;
}

/** Returns the absolute difference between two valid timestamps in rounded minutes. */
function getExifCaptureDateDifferenceMinutes(captureDate, fileDate) {
  if (!captureDate || !fileDate) {
    return null;
  }
  const capture = createLuxonDate(captureDate);
  const file = createLuxonDate(fileDate);
  if (!capture.isValid || !file.isValid) {
    return null;
  }
  return Math.round(Math.abs(capture.diff(file, 'minutes').as('minutes')));
}

/** Checks that a position contains valid geographic coordinates. */
function hasValidPosition(position) {
  if (!position || position.lat === null || position.lat === '' || position.lng === null || position.lng === '') {
    return false;
  }
  const latitude = Number(position.lat);
  const longitude = Number(position.lng);
  return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

/** Returns the great-circle distance between the image and upload positions in kilometres. */
function getGpsDistanceInKm(imagePosition, uploadPosition) {
  if (!hasValidPosition(imagePosition) || !hasValidPosition(uploadPosition) || (Number(uploadPosition.lat) === 0 && Number(uploadPosition.lng) === 0)) {
    return null;
  }
  const radians = degrees => degrees * Math.PI / 180;
  const latitudeDifference = radians(Number(uploadPosition.lat) - Number(imagePosition.lat));
  const longitudeDifference = radians(Number(uploadPosition.lng) - Number(imagePosition.lng));
  const latitudeA = radians(Number(imagePosition.lat));
  const latitudeB = radians(Number(uploadPosition.lat));
  const haversine = Math.sin(latitudeDifference / 2) ** 2 + Math.cos(latitudeA) * Math.cos(latitudeB) * Math.sin(longitudeDifference / 2) ** 2;
  const boundedHaversine = Math.min(1, Math.max(0, haversine));
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(boundedHaversine), Math.sqrt(1 - boundedHaversine));
}

/** Formats decimal GPS coordinates with the correct hemisphere labels. */
function formatExifPosition(position) {
  if (!hasValidPosition(position)) {
    return '';
  }
  const latitude = Number(position.lat);
  const longitude = Number(position.lng);
  return `${Math.abs(latitude).toFixed(5)}°${latitude < 0 ? 'S' : 'N'}, ${Math.abs(longitude).toFixed(5)}°${longitude < 0 ? 'W' : 'E'}`;
}

export {getLocationText, pictureTooOldWarningActive, getExifCaptureDateDifferenceMinutes, getGpsDistanceInKm, formatExifPosition}

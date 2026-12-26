import piexif from 'piexifjs';

/**
 * Prepares images and videos for the ferropoly-main check-in upload queue.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 25.12.2026
 */

/** Reads a blob as a data URL for image and EXIF processing. */
const readAsDataURL = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** Converts a base64 data URL into a blob. */
const dataURLToBlob = dataURL => {
  const [header, encodedData] = dataURL.split(',');
  const mimeType = header.match(/^data:([^;]+)/)?.[1] || 'image/jpeg';
  const binaryData = atob(encodedData);
  const bytes = new Uint8Array(binaryData.length);
  for (let index = 0; index < binaryData.length; index++) {
    bytes[index] = binaryData.charCodeAt(index);
  }
  return new Blob([bytes], {type: mimeType});
};

/** Registers the EXIF time-zone tag missing from piexifjs' built-in tag list. */
const registerExifTimeZoneTag = () => {
  const offsetTimeOriginalTag = 0x9011;
  if (!piexif.ExifIFD.OffsetTimeOriginal) {
    piexif.ExifIFD.OffsetTimeOriginal = offsetTimeOriginalTag;
    piexif.TAGS.Exif[offsetTimeOriginalTag] = {name: 'OffsetTimeOriginal', type: 'Ascii'};
  }
};

/** Encodes only the capture time, its time zone and GPS fields from the source image. */
const getPreservedExif = dataURL => {
  try {
    registerExifTimeZoneTag();
    const sourceExif = piexif.load(dataURL);
    const exif = {
      '0th': {},
      Exif: {},
      GPS: {...sourceExif.GPS},
      Interop: {},
      '1st': {},
      thumbnail: null
    };
    [piexif.ExifIFD.DateTimeOriginal, piexif.ExifIFD.SubSecTimeOriginal, piexif.ExifIFD.OffsetTimeOriginal].forEach(tag => {
      if (sourceExif.Exif[tag] !== undefined) {
        exif.Exif[tag] = sourceExif.Exif[tag];
      }
    });

    if (!Object.keys(exif.Exif).length && !Object.keys(exif.GPS).length) {
      return null;
    }
    return piexif.dump(exif);
  }
  catch {
    return null;
  }
};

/** Creates the standard placeholder thumbnail used for uploaded videos. */
const createVideoThumbnail = () => new Promise((resolve, reject) => {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 270;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'white';
  ctx.font = '64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶', 180, 135);
  canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Video-Vorschau konnte nicht erstellt werden')), 'image/jpeg', 0.8);
});

/** Resizes or crops an image and returns it as a JPEG blob. */
const processImage = (dataURL, options) => new Promise((resolve, reject) => {
  const thumbnail = options.thumbnail;
  const maxWidth = thumbnail ? 480 : 2800;
  const maxHeight = thumbnail ? 320 : 2800;
  const img = new Image();
  img.src = dataURL;
  img.onload = () => {
    const width = img.width;
    const height = img.height;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (thumbnail) {
      const sw = width;
      const sh = (width / 4) * 3;
      const sx = 0;
      const sy = (height - sh) / 2;
      canvas.width = 360;
      canvas.height = 270;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 360, 270);
    } else {
      let newWidth = width;
      let newHeight = height;

      if (width > maxWidth || height > maxHeight) {
        if (width > height) {
          newHeight = height * (maxWidth / width);
          newWidth = maxWidth;
        } else {
          newWidth = width * (maxHeight / height);
          newHeight = maxHeight;
        }
      }

      canvas.width = newWidth;
      canvas.height = newHeight;
      ctx.drawImage(img, 0, 0, newWidth, newHeight);
    }

    canvas.toBlob(async blob => {
      if (!blob) {
        reject(new Error('Bild konnte nicht verarbeitet werden'));
        return;
      }
      if (thumbnail || !options.exif) {
        resolve(blob);
        return;
      }
      try {
        const outputDataURL = await readAsDataURL(blob);
        resolve(dataURLToBlob(piexif.insert(options.exif, outputDataURL)));
      }
      catch {
        resolve(blob);
      }
    }, 'image/jpeg', 0.8);
  };
  img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'));
});

/** Builds the upload blobs for an image or video file. */
export const prepareUploadMedia = async file => {
  const isVideo = file.type && file.type.startsWith('video/');
  if (isVideo) {
    return {largeBlob: file, thumbBlob: await createVideoThumbnail()};
  }

  const dataURL = await readAsDataURL(file);
  const exif = getPreservedExif(dataURL);
  const largeBlob = await processImage(dataURL, {thumbnail: false, exif});
  const thumbBlob = await processImage(dataURL, {thumbnail: true});
  return {largeBlob, thumbBlob};
};
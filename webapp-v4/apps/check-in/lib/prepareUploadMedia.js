/**
 * Prepares images and videos for the ferropoly-main check-in upload queue.
 * Copyright © 2026 Christian Kuster, christian@kusti.ch
 * Created: 25.12.2026
 */

/** Reads an image file as a data URL for canvas processing. */
const readImage = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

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

    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Bild konnte nicht verarbeitet werden')), 'image/jpeg', 0.8);
  };
  img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'));
});

/** Builds the upload blobs for an image or video file. */
export const prepareUploadMedia = async file => {
  const isVideo = file.type && file.type.startsWith('video/');
  if (isVideo) {
    return {largeBlob: file, thumbBlob: await createVideoThumbnail()};
  }

  const dataURL = await readImage(file);
  const largeBlob = await processImage(dataURL, {thumbnail: false});
  const thumbBlob = await processImage(dataURL, {thumbnail: true});
  return {largeBlob, thumbBlob};
};
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.85;

function toJpeg(source, width, height, maxSide, name) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve({ file: new File([blob], name, { type: 'image/jpeg' }), width: canvas.width, height: canvas.height })
          : reject(new Error('That photo could not be prepared.')),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

/** Upright JPEG no larger than the server needs, so phone photos upload quickly and location data is dropped. */
export async function preparePhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That file could not be opened as a photo. Use JPG, PNG or WebP.');
  }
  const photo = await toJpeg(bitmap, bitmap.width, bitmap.height, MAX_SIDE, 'photo.jpg');
  bitmap.close();
  return photo;
}

export const grabFrame = (video, name, maxSide = MAX_SIDE) =>
  toJpeg(video, video.videoWidth, video.videoHeight, maxSide, name);

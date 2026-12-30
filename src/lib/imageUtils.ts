const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const TARGET_SIZE = 480;

/**
 * Validates, center-crops to a crisp square, and compresses an uploaded raster
 * image into a compact JPEG data URL ready for upload.
 */
export async function processPetPhotoFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    if (minSide <= 0) {
      throw new Error('Invalid image dimensions.');
    }

    const srcX = (img.naturalWidth - minSide) / 2;
    const srcY = (img.naturalHeight - minSide) / 2;
    const outputSize = Math.min(TARGET_SIZE, minSide);

    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is unavailable in this browser.');
    }

    // White matte ensures transparent PNGs render cleanly as JPEG
    ctx.fillStyle = '#F6F9FC';
    ctx.fillRect(0, 0, outputSize, outputSize);
    ctx.drawImage(img, srcX, srcY, minSide, minSide, 0, 0, outputSize, outputSize);

    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

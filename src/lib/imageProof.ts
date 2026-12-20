export interface CompressedProofImage {
  dataUrl: string;
  approxKb: number;
}

const MAX_DATA_URL_LENGTH = 340_000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Invalid image file. Please select a clear screenshot.'));
    img.src = src;
  });
}

function encodeResizedJpeg(
  img: HTMLImageElement,
  maxEdge: number,
  quality: number
): string {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  const scale = Math.min(1, maxEdge / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process screenshot image.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Compresses a payment receipt screenshot or camera photo on the client so it
 * stays crisp and fits reliably within Firestore's document size limits.
 */
export async function compressPaymentScreenshot(
  file: File
): Promise<CompressedProofImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large. Please select a photo under 15 MB.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const attempts: Array<[number, number]> = [
    [960, 0.72],
    [840, 0.6],
    [720, 0.5],
    [600, 0.42],
  ];

  for (const [maxEdge, quality] of attempts) {
    const candidate = encodeResizedJpeg(img, maxEdge, quality);
    if (candidate.length <= MAX_DATA_URL_LENGTH) {
      const approxBytes = Math.round(((candidate.length - 23) * 3) / 4);
      return {
        dataUrl: candidate,
        approxKb: Math.max(1, Math.round(approxBytes / 1024)),
      };
    }
  }

  throw new Error(
    'Screenshot could not be compressed small enough. Please crop it or upload a simpler screenshot.'
  );
}

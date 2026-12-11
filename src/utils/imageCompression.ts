export interface CompressedImageResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

const DEFAULT_MAX_DIMENSION = 1024;
const TARGET_MAX_BYTES = 135 * 1024; // ~135 KB keeps Firestore docs compact and fast on mobile

function estimateDataUrlBytes(dataUrl: string): number {
  const base64Part = dataUrl.split(',')[1] ?? '';
  return Math.ceil((base64Part.length * 3) / 4);
}

function drawResizedToCanvas(
  source: HTMLImageElement | HTMLVideoElement,
  srcWidth: number,
  srcHeight: number,
  maxDimension: number
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar Canvas.');
  }
  ctx.drawImage(source, 0, 0, width, height);
  return { canvas, width, height };
}

function encodeWithTargetSize(
  source: HTMLImageElement | HTMLVideoElement,
  srcWidth: number,
  srcHeight: number,
  maxDimension = DEFAULT_MAX_DIMENSION
): CompressedImageResult {
  let currentMaxDim = maxDimension;
  let bestResult: CompressedImageResult | null = null;

  for (let pass = 0; pass < 2; pass++) {
    const { canvas, width, height } = drawResizedToCanvas(
      source,
      srcWidth,
      srcHeight,
      currentMaxDim
    );
    const qualities = [0.8, 0.68, 0.56, 0.45];

    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      const bytes = estimateDataUrlBytes(dataUrl);
      const result: CompressedImageResult = {
        dataUrl,
        sizeKb: Math.max(1, Math.round(bytes / 1024)),
        width,
        height,
      };
      bestResult = result;
      if (bytes <= TARGET_MAX_BYTES) {
        return result;
      }
    }
    currentMaxDim = Math.round(currentMaxDim * 0.72);
  }

  return (
    bestResult ?? {
      dataUrl: '',
      sizeKb: 1,
      width: 0,
      height: 0,
    }
  );
}

export function compressVideoFrame(video: HTMLVideoElement): CompressedImageResult {
  const width = video.videoWidth || 1280;
  const height = video.videoHeight || 720;
  return encodeWithTargetSize(video, width, height);
}

export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
      image.src = objectUrl;
    });
    return encodeWithTargetSize(
      img,
      img.naturalWidth || img.width || 1024,
      img.naturalHeight || img.height || 768
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

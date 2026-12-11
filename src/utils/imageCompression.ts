export interface CompressedImageResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

const DEFAULT_MAX_DIMENSION = 1024;
const TARGET_MAX_BYTES = 135 * 1024; // ~135 KB keeps Firestore docs compact and fast on mobile
const HARD_MAX_DATA_URL_LENGTH = 320000; // Stay strictly under firestore.rules 350,000 char limit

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

  for (let pass = 0; pass < 4; pass++) {
    const { canvas, width, height } = drawResizedToCanvas(
      source,
      srcWidth,
      srcHeight,
      currentMaxDim
    );
    const qualities = pass < 2 ? [0.8, 0.68, 0.56, 0.45] : [0.5, 0.4, 0.32];

    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length < 20) continue;
      const bytes = estimateDataUrlBytes(dataUrl);
      const result: CompressedImageResult = {
        dataUrl,
        sizeKb: Math.max(1, Math.round(bytes / 1024)),
        width,
        height,
      };
      if (!bestResult || dataUrl.length < bestResult.dataUrl.length) {
        bestResult = result;
      }
      if (bytes <= TARGET_MAX_BYTES && dataUrl.length <= HARD_MAX_DATA_URL_LENGTH) {
        return result;
      }
    }
    currentMaxDim = Math.max(320, Math.round(currentMaxDim * 0.7));
  }

  if (!bestResult || bestResult.dataUrl.length < 20) {
    throw new Error('Gagal memproses foto kamera. Silakan coba foto ulang.');
  }
  if (bestResult.dataUrl.length > 345000) {
    throw new Error('Ukuran foto terlalu besar setelah kompresi. Coba ambil ulang foto.');
  }
  return bestResult;
}

export function compressVideoFrame(video: HTMLVideoElement): CompressedImageResult {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    throw new Error('Kamera belum siap menangkap gambar. Tunggu pratinjau muncul lalu coba lagi.');
  }
  return encodeWithTargetSize(video, video.videoWidth, video.videoHeight);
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

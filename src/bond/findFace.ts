// Where a CE's icon is in its portrait: the icon is a square cut out of the portrait's art, at a
// size of its own, so it's looked for at every size and place (grey levels, the smallest mean
// squared difference). First roughly, on the portrait 48px wide, then closely around the best
// match, 128px wide. The Party page centres the CE's portrait strip on it (CePortrait).
import { track } from "@reavir/ui";

/** An image as grey levels, row by row. */
export interface Gray {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/** A square in an image: its top-left corner and side, in that image's pixels. */
export interface Square {
  x: number;
  y: number;
  size: number;
}

/** `image` at `width` × `height`: each pixel the mean of the ones it covers (the nearest one when grown). */
export function resize(image: Gray, width: number, height: number): Gray {
  const data = new Float32Array(width * height);
  const sx = image.width / width;
  const sy = image.height / height;
  for (let j = 0; j < height; j++) {
    const y0 = Math.floor(j * sy);
    const y1 = Math.max(y0 + 1, Math.floor((j + 1) * sy));
    for (let i = 0; i < width; i++) {
      const x0 = Math.floor(i * sx);
      const x1 = Math.max(x0 + 1, Math.floor((i + 1) * sx));
      let sum = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += image.data[y * image.width + x];
      data[j * width + i] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  return { data, width, height };
}

/** How far `face` (already at its size) is from the part of `image` at x, y: the mean squared difference. */
function difference(image: Gray, face: Gray, x: number, y: number): number {
  let sum = 0;
  for (let j = 0; j < face.height; j++) {
    const row = (y + j) * image.width + x;
    for (let i = 0; i < face.width; i++) {
      const d = image.data[row + i] - face.data[j * face.width + i];
      sum += d * d;
    }
  }
  return sum / (face.width * face.height);
}

/** The best place for `face` in `image` at the sizes given, within the corners' bounds given. */
function bestMatch(image: Gray, face: Gray, sizes: number[], within?: { x: [number, number]; y: [number, number] }): Square & { score: number } {
  let best = { x: 0, y: 0, size: 0, score: Infinity };
  for (const size of sizes) {
    if (size < 1 || size > image.width || size > image.height) continue;
    const scaled = resize(face, size, size);
    const xMax = Math.min(image.width - size, within?.x[1] ?? Infinity);
    const yMax = Math.min(image.height - size, within?.y[1] ?? Infinity);
    for (let y = Math.max(0, within?.y[0] ?? 0); y <= yMax; y++) {
      for (let x = Math.max(0, within?.x[0] ?? 0); x <= xMax; x++) {
        const score = difference(image, scaled, x, y);
        if (score < best.score) best = { x, y, size, score };
      }
    }
  }
  return best;
}

const ROUGH_WIDTH = 48;
const CLOSE_WIDTH = 128;
/** How far around the rough match the close look goes, in its pixels (place and size). */
const CLOSE_REACH = 4;

/** Where `face` is in `portrait`, in the portrait's pixels. */
export function locateFace(portrait: Gray, face: Gray): Square {
  const ratio = portrait.height / portrait.width;
  const rough = resize(portrait, ROUGH_WIDTH, Math.round(ROUGH_WIDTH * ratio));
  // The icon is at least a fifth of the portrait's width.
  const roughSizes = Array.from({ length: ROUGH_WIDTH - 9 }, (_, i) => i + 10);
  const r = bestMatch(rough, face, roughSizes);
  const close = resize(portrait, CLOSE_WIDTH, Math.round(CLOSE_WIDTH * ratio));
  const k = CLOSE_WIDTH / ROUGH_WIDTH;
  const at = (v: number) => Math.round(v * k);
  const closeSizes = Array.from({ length: 2 * CLOSE_REACH + 1 }, (_, i) => at(r.size) - CLOSE_REACH + i);
  const c = bestMatch(close, face, closeSizes, {
    x: [at(r.x) - CLOSE_REACH, at(r.x) + CLOSE_REACH],
    y: [at(r.y) - CLOSE_REACH, at(r.y) + CLOSE_REACH],
  });
  const back = portrait.width / CLOSE_WIDTH;
  return { x: c.x * back, y: c.y * back, size: c.size * back };
}

/** The height of the icon's middle in the portrait, from 0 (the top) to 1 (the bottom). */
export function faceFocus(portrait: Gray, face: Gray): number {
  const { y, size } = locateFace(portrait, face);
  return Math.min(1, Math.max(0, (y + size / 2) / portrait.height));
}

/** An image from the web as grey levels, `width` wide (transparent parts black). */
async function grayFromUrl(url: string, width: number): Promise<Gray> {
  const response = await track(fetch(url));
  if (!response.ok) throw new Error(`${response.status}`);
  const bitmap = await createImageBitmap(await response.blob());
  try {
    const height = Math.max(1, Math.round(bitmap.height * width / bitmap.width));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the image");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const data = new Float32Array(width * height);
    for (let p = 0; p < data.length; p++) {
      const a = rgba[p * 4 + 3] / 255;
      data[p] = (0.299 * rgba[p * 4] + 0.587 * rgba[p * 4 + 1] + 0.114 * rgba[p * 4 + 2]) * a;
    }
    return { data, width, height };
  } finally {
    bitmap.close();
  }
}

/** Where a CE's icon is in its portrait (faceFocus), from their addresses; null if either can't be read. */
export async function findPortraitFocus(faceUrl: string, portraitUrl: string): Promise<number | null> {
  try {
    const [face, portrait] = await Promise.all([grayFromUrl(faceUrl, CLOSE_WIDTH), grayFromUrl(portraitUrl, CLOSE_WIDTH)]);
    return faceFocus(portrait, face);
  } catch (error) {
    console.warn(`Couldn't find the CE's icon in its portrait: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

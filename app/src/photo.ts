import { ApiFailure } from './api.ts';

export const RECEIPT_MESSAGES: Record<string, string> = {
  offline: 'No signal. Try the photo again when you have one.',
  'bad-type': "That file couldn't be opened as a photo. Try a JPEG or a screenshot.",
  'too-large': 'That photo is too big. Try taking it again.',
  unreadable: "We couldn't find any food on that. Is the whole receipt in the picture?",
  'ai-off': "Receipt reading isn't available right now. Add your foods by search instead.",
  'daily-cap': "Today's limit for receipt reading is used up. Add your foods by search instead.",
  'slow-down': 'Too many tries in a minute. Wait a moment.',
};

export function fitWithin(w: number, h: number, max = 1600): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

// Shrinks the photo on the device, so only a small JPEG is sent.
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new ApiFailure('bad-type');
  }
  const { w, h } = fitWithin(picture.width, picture.height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(picture, 0, 0, w, h);
  picture.close();
  for (const quality of [0.8, 0.5]) {
    const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (jpeg && jpeg.size <= 1_500_000) return jpeg;
  }
  throw new ApiFailure('too-large');
}

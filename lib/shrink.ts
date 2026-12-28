/** The longest side in pixels, and the JPEG quality from 0 to 1. */
export type Step = { side: number; quality: number };
export type Saved = { uri: string; bytes: Uint8Array };

/** Tried in order, best first, until the file is small enough. */
export const FULL: Step[] = [
  { side: 1600, quality: 0.75 },
  { side: 1600, quality: 0.55 },
  { side: 1280, quality: 0.5 },
  { side: 1024, quality: 0.45 },
  { side: 800, quality: 0.4 },
  { side: 640, quality: 0.3 },
];
export const THUMB: Step[] = [
  { side: 640, quality: 0.5 },
  { side: 480, quality: 0.45 },
  { side: 400, quality: 0.35 },
  { side: 320, quality: 0.3 },
  { side: 200, quality: 0.3 },
  { side: 120, quality: 0.2 },
];

/** A profile photo, which is square. It's never shown larger than about 280 pixels. */
export const AVATAR: Step[] = [
  { side: 400, quality: 0.75 },
  { side: 400, quality: 0.55 },
  { side: 320, quality: 0.45 },
  { side: 280, quality: 0.3 },
];
export const AVATAR_THUMB: Step[] = [
  { side: 150, quality: 0.7 },
  { side: 150, quality: 0.5 },
  { side: 132, quality: 0.35 },
];

/** The size to save at. A photo is never enlarged. */
export function fit(width: number, height: number, side: number) {
  const scale = Math.min(1, side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The best version within the service's limit, or null if even the smallest is over it. */
export async function shrink(steps: Step[], mostBytes: number, save: (step: Step) => Promise<Saved>) {
  for (const step of steps) {
    const saved = await save(step);
    if (saved.bytes.length <= mostBytes) return saved;
  }
  return null;
}

export function bytesOf(base64: string) {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

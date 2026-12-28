/** Fits a photo in the profile circle: how it's moved and zoomed, and the square that is cut from it. */

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
/** `zoom` 1: the photo just fills the circle. `x` and `y`: how far its middle is from the circle's, in points. */
export type Fit = Point & { zoom: number };

export const CENTERED: Fit = { zoom: 1, x: 0, y: 0 };

const clamp = (value: number, most: number) => Math.min(most, Math.max(-most, value));

/** How large the photo is drawn, for a circle this wide. */
export function drawnSize(photo: Size, circle: number, zoom: number): Size {
  const scale = (circle / Math.min(photo.width, photo.height)) * zoom;
  return { width: photo.width * scale, height: photo.height * scale };
}

/** The nearest fit that leaves no empty part in the circle. */
export function limitFit({ zoom, x, y }: Fit, photo: Size, circle: number, most: number): Fit {
  const allowed = Math.min(most, Math.max(1, zoom));
  const { width, height } = drawnSize(photo, circle, allowed);
  return { zoom: allowed, x: clamp(x, (width - circle) / 2), y: clamp(y, (height - circle) / 2) };
}

/** Zooms, keeping the part of the photo under `at` where it is. `at` is measured from the circle's middle. */
export function zoomTo(fit: Fit, zoom: number, at: Point = { x: 0, y: 0 }): Fit {
  const by = zoom / fit.zoom;
  return { zoom, x: at.x + (fit.x - at.x) * by, y: at.y + (fit.y - at.y) * by };
}

const middle = ([a, b = a]: Point[]): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const span = ([a, b]: Point[]) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));

/** The photo follows one finger, or two that also pinch. Both lists hold the same fingers, in the same order. */
export function follow(fit: Fit, from: Point[], to: Point[], photo: Size, circle: number, most: number): Fit {
  if (from.length === 0 || from.length !== to.length) return fit;
  const start = middle(from);
  const end = middle(to);
  const pinched = from.length > 1 ? fit.zoom * (span(to) / span(from)) : fit.zoom;
  // Limited first: a pinch past the end must not push the photo aside.
  const next = zoomTo(fit, Math.min(most, Math.max(1, pinched)), start);
  return limitFit({ ...next, x: next.x + end.x - start.x, y: next.y + end.y - start.y }, photo, circle, most);
}

/** The square of the photo inside the circle, in the photo's own pixels. */
export function cutOut(fit: Fit, photo: Size, circle: number) {
  const { width, height } = drawnSize(photo, circle, fit.zoom);
  const scale = width / photo.width;
  const side = Math.max(1, Math.floor(circle / scale));
  const from = (drawn: number, moved: number, full: number) =>
    Math.min(full - side, Math.max(0, Math.round(((drawn - circle) / 2 - moved) / scale)));
  return {
    originX: from(width, fit.x, photo.width),
    originY: from(height, fit.y, photo.height),
    width: side,
    height: side,
  };
}

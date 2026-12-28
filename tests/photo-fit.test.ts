import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CENTERED, cutOut, drawnSize, follow, limitFit, zoomTo } from '../lib/photo-fit.ts';

const WIDE = { width: 1600, height: 1000 };
const CIRCLE = 200;
const MOST = 3;

test('the photo just fills the circle, and its middle is cut out', () => {
  assert.deepEqual(drawnSize(WIDE, CIRCLE, 1), { width: 320, height: 200 });
  assert.deepEqual(cutOut(CENTERED, WIDE, CIRCLE), { originX: 300, originY: 0, width: 1000, height: 1000 });
});

test('the circle is never left partly empty', () => {
  assert.deepEqual(limitFit({ zoom: 1, x: 500, y: 500 }, WIDE, CIRCLE, MOST), { zoom: 1, x: 60, y: 0 });
  assert.equal(limitFit({ zoom: 0.2, x: 0, y: 0 }, WIDE, CIRCLE, MOST).zoom, 1);
  assert.equal(limitFit({ zoom: 9, x: 0, y: 0 }, WIDE, CIRCLE, MOST).zoom, MOST);
});

test('moving the photo right shows what is on its left', () => {
  const fit = follow(CENTERED, [{ x: 0, y: 0 }], [{ x: 60, y: 30 }], WIDE, CIRCLE, MOST);
  assert.deepEqual(fit, { zoom: 1, x: 60, y: 0 });
  assert.equal(cutOut(fit, WIDE, CIRCLE).originX, 0);
});

test('a pinch zooms around the fingers', () => {
  const fit = follow(
    CENTERED,
    [{ x: 20, y: 0 }, { x: 60, y: 0 }],
    [{ x: 0, y: 0 }, { x: 80, y: 0 }],
    WIDE,
    CIRCLE,
    MOST
  );
  // What was 40 from the middle of the circle still is.
  assert.deepEqual(fit, { zoom: 2, x: -40, y: 0 });
});

test('pinching past the most zoom moves nothing', () => {
  const most = zoomTo(CENTERED, MOST);
  const fit = follow(most, [{ x: 40, y: 0 }, { x: 80, y: 0 }], [{ x: 20, y: 0 }, { x: 100, y: 0 }], WIDE, CIRCLE, MOST);
  assert.deepEqual(fit, most);
});

test('a finger more or less changes nothing until both are known', () => {
  assert.equal(follow(CENTERED, [{ x: 0, y: 0 }], [{ x: 9, y: 9 }, { x: 5, y: 5 }], WIDE, CIRCLE, MOST), CENTERED);
});

test('what is cut out always lies inside the photo', () => {
  for (const photo of [WIDE, { width: 1001, height: 1537 }, { width: 3, height: 1 }, { width: 77, height: 77 }])
    for (const zoom of [1, 1.37, MOST])
      for (const [x, y] of [[0, 0], [999, -999], [-999, 999]]) {
        const cut = cutOut(limitFit({ zoom, x, y }, photo, CIRCLE, MOST), photo, CIRCLE);
        const inside = cut.originX >= 0 && cut.originY >= 0 && cut.width >= 1 && cut.width === cut.height;
        assert.ok(inside && cut.originX + cut.width <= photo.width && cut.originY + cut.height <= photo.height);
      }
});

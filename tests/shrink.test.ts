import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bytesOf, fit, FULL, shrink, THUMB, type Step } from '../lib/shrink.ts';

const saves = (sizes: number[]) => {
  const tried: Step[] = [];
  const save = async (step: Step) => {
    tried.push(step);
    return { uri: `${tried.length}`, bytes: new Uint8Array(sizes[tried.length - 1]) };
  };
  return { tried, save };
};

test('a photo keeps its shape and is never enlarged', () => {
  assert.deepEqual(fit(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fit(3000, 4000, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(fit(300, 200, 1600), { width: 300, height: 200 });
  assert.deepEqual(fit(9000, 3, 640), { width: 640, height: 1 });
});

test('shrinking stops at the first version that is small enough', async () => {
  const { tried, save } = saves([300, 201, 200, 10]);
  assert.equal((await shrink(FULL, 200, save))?.uri, '3');
  assert.deepEqual(tried, FULL.slice(0, 3));
});

test('a photo that never gets small enough is refused on the phone', async () => {
  const { tried, save } = saves(THUMB.map(() => 21));
  assert.equal(await shrink(THUMB, 20, save), null);
  assert.equal(tried.length, THUMB.length);
});

test('bytes come back from base64 unchanged', () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
  assert.deepEqual(bytesOf(Buffer.from(bytes).toString('base64')), bytes);
});

/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isDark, sunHeight } from '../lib/daylight.ts';

test('the sun crosses the horizon when it should in Arlington, in winter and summer', () => {
  // Sunrise and sunset, to within a few minutes: 7:27 and 17:26 CST, then 6:20 and 20:38 CDT.
  for (const at of ['2026-12-24T13:27Z', '2026-12-24T23:26Z', '2027-06-21T11:20Z', '2027-06-22T01:38Z'])
    assert.ok(Math.abs(sunHeight(new Date(at)) + 0.83) < 1.2, `${at}: ${sunHeight(new Date(at))}`);
});

test('the map is dark at night, and light by day and at sunset', () => {
  assert.equal(isDark(new Date('2026-12-25T05:00Z')), true); // 23:00
  assert.equal(isDark(new Date('2026-12-25T00:15Z')), true); // 18:15
  assert.equal(isDark(new Date('2026-12-24T23:26Z')), false); // Sunset
  assert.equal(isDark(new Date('2026-12-24T18:00Z')), false); // Noon
});

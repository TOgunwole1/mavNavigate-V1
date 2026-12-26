import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Shuttle } from '../lib/pulse.ts';
import { simplify } from '../lib/route-ribbon.ts';
import { isLight, shuttleSubtitle, stopRows } from '../lib/shuttles.ts';

const stop = (name: string) => ({ name, latitude: 32.73, longitude: -97.11 });
const stops = [stop('A'), stop('B'), stop('C')];
const bus = (nextStop: string | null, minutes: number | null, stale = false) => ({
  latitude: 32.73,
  longitude: -97.11,
  nextStop,
  minutes,
  stale,
});
const shuttle = (...buses: Shuttle['buses']): Shuttle => ({
  id: '1',
  name: 'Blue Route',
  color: '#0064B1',
  running: true,
  schedule: null,
  buses,
});
const read = (route: Shuttle | undefined) =>
  stopRows(stops, route).map(({ stop: { name }, time }) => [name, time]);

test('stops start where the soonest bus goes, and only a bus’s next stop has a time', () => {
  assert.deepEqual(read(shuttle(bus('A', 9), bus('B', 3))), [['B', '3 min'], ['C', undefined], ['A', '9 min']]);
  assert.deepEqual(read(shuttle(bus('C', 0), bus('C', 6)))[0], ['C', 'Now']);
  assert.deepEqual(read(shuttle(bus('At B', 0)))[0], ['B', 'Now']);
});

test('stops keep their order and have no time without a fresh bus', () => {
  const plain = [['A', undefined], ['B', undefined], ['C', undefined]];
  assert.deepEqual(read(shuttle(bus('B', 3, true))), plain);
  assert.deepEqual(read(shuttle(bus('Somewhere else', 3))), plain);
  assert.deepEqual(read(undefined), plain);
});

test('the subtitle never promises a bus that went quiet or a timetable as live', () => {
  const say = (route: Shuttle, source: 'official' | 'posted' = 'official') =>
    shuttleSubtitle({ source, stale: false, routes: [route] }, '1');
  assert.equal(say(shuttle(bus('B', 3))), 'Next stop: B');
  assert.equal(say(shuttle(bus('At B', 0))), 'At B');
  assert.equal(say(shuttle(bus('B', 3, true))), 'No recent position');
  assert.equal(say({ ...shuttle(), running: false }), 'Not running now');
  assert.equal(say({ ...shuttle(), schedule: 'Running until 6:00 PM' }, 'posted'), 'Running until 6:00 PM · Posted');
});

test('only the yellow route is light', () => {
  assert.equal(isLight('#FFF200'), true);
  for (const color of ['#0064B1', '#38B34A', '#FF0000', '#000000', '#F58025', '#E80E8A'])
    assert.equal(isLight(color), false, color);
});

test('a simpler line drops points along a straight stretch, and keeps corners and loops', () => {
  const at = (x: number, z: number) => ({ x, z });
  const loop = [at(0, 0), at(1, 0.001), at(2, 0), at(2, 2), at(0, 2), at(0, 0)];
  assert.deepEqual(simplify(loop, 0.01), [at(0, 0), at(2, 0), at(2, 2), at(0, 2), at(0, 0)]);
  assert.deepEqual(simplify([at(0, 0)], 0.01), [at(0, 0)]);
});

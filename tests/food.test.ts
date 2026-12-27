/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  foodStatus,
  groupFood,
  hoursApply,
  weekHours,
  type FoodPlace,
  type FoodTerm,
} from '../lib/food.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { places, term } = read('../data/food.json') as { places: FoodPlace[]; term: FoodTerm };
const buildings = read('../data/buildings.json') as { name: string; generic: boolean }[];

const place = (id: string) => places.find((item) => item.id === id)!;
const at = (time: string, zone = '-05:00') => Date.parse(`${time}:00${zone}`);
const text = (id: string, now: number) => foodStatus(place(id), term, now).text;

test('every place has its own id and a real building, and its hours make sense', () => {
  assert.equal(new Set(places.map(({ id }) => id)).size, places.length);
  for (const { name, building, hours } of places) {
    const matches = buildings.filter((item) => item.name === building && !item.generic);
    assert.equal(matches.length, 1, `${name}: ${building}`);
    for (const spans of Object.values(hours ?? {})) {
      const times = spans.flatMap((span) => span.split('-'));
      assert.ok(times.every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)), name);
      assert.deepEqual(times, [...new Set(times)].sort(), name);
    }
  }
});

test('says until when a place is open, and when it opens again', () => {
  // A Wednesday.
  assert.equal(text('food-trucks', at('2026-09-16T06:59')), 'Opens at 7 AM');
  assert.equal(text('food-trucks', at('2026-09-16T07:00')), 'Open until 9 AM');
  assert.equal(text('food-trucks', at('2026-09-16T09:00')), 'Opens at 11 AM');
  assert.equal(text('food-trucks', at('2026-09-16T18:00')), 'Closed for today');
  assert.equal(text('market-library', at('2026-09-16T00:00')), 'Opens at 7:30 AM');
});

test('Friday and the weekend have their own hours', () => {
  assert.equal(text('subway', at('2026-09-18T14:00')), 'Open until 3 PM');
  assert.equal(text('connection-cafe', at('2026-09-19T15:00')), 'Opens at 5 PM');
  assert.equal(text('subway', at('2026-09-20T16:00')), 'Closed for today');
});

test('a day without hours is unknown, never closed', () => {
  const saturday = at('2026-09-19T12:00');
  assert.deepEqual(foodStatus(place('sushic'), term, saturday), {
    state: 'unknown',
    text: 'No hours listed for today',
  });
  assert.equal(text('saxbys', saturday), 'Hours not listed');
});

test('nothing counts as open outside the semester or on a holiday', () => {
  assert.equal(hoursApply(term, at('2026-12-09T23:59', '-06:00')), true);
  for (const now of [
    at('2026-08-16T12:00'),
    at('2026-09-07T12:00'),
    at('2026-11-26T12:00', '-06:00'),
    at('2026-12-10T00:00', '-06:00'),
    at('2026-12-26T12:00', '-06:00'),
  ]) {
    assert.equal(hoursApply(term, now), false);
    assert.ok(places.every((item) => foodStatus(item, term, now).state === 'unknown'));
  }
});

test('groups by what is open, or by building when the hours are not known', () => {
  const during = groupFood(places, term, at('2026-09-16T12:00'));
  assert.deepEqual(during.map(({ title }) => title), ['Open now', 'Hours not listed']);
  const late = groupFood(places, term, at('2026-09-16T21:00'));
  assert.deepEqual(late.map(({ title }) => title), ['Open now', 'Closed now', 'Hours not listed']);
  const after = groupFood(places, term, at('2026-12-26T12:00', '-06:00'));
  assert.equal(after[0].title, 'University Center');
  for (const groups of [during, late, after]) {
    assert.equal(groups.flatMap((group) => group.places).length, places.length);
  }
});

test('the week lists each opening, and says when a day is not listed', () => {
  const week = weekHours(place('starbucks').hours!);
  assert.deepEqual(week[2], { label: 'Saturday', times: ['10 AM to 2 PM'] });
  assert.deepEqual(week[3], { label: 'Sunday', times: ['Not listed'] });
  assert.deepEqual(weekHours(place('shake-smart').hours!)[3].times, ['12:30 PM to 5 PM']);
});

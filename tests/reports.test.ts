import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Conditions } from '../lib/pulse.ts';
import { answersFor, findPlace, markersFor, refusalFor, reportPlaces, thanksText } from '../lib/reports.ts';

const NOW = Date.parse('2026-12-28T18:00:00Z');
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
const spot = { latitude: 32.73, longitude: -97.11 };
const conditions: Conditions = {
  asOf: ago(0),
  crossings: [
    { placeId: 2, slug: 'center', name: 'Center St', state: 'likely', reportedAt: null },
    { placeId: 1, slug: 'cooper', name: 'Cooper St', state: 'confirmed', reportedAt: ago(3) },
  ],
  closures: [
    { placeId: 7, slug: 'uc', name: 'University Center', ...spot, kind: 'construction', reportedAt: null, reporters: 0, source: 'official' },
    { placeId: 17, slug: 'west-st', name: 'West St', ...spot, kind: null, reportedAt: ago(25), reporters: 2, source: 'students' },
  ],
  closurePlaces: [
    { placeId: 17, slug: 'west-st', name: 'West St', ...spot },
    { placeId: 18, slug: 'abram', name: 'Abram St', ...spot },
  ],
  parking: [
    { placeId: 20, slug: 'west', name: 'West Campus Garage', ...spot, report: { status: 'full', reportedAt: ago(10), source: 'students' } },
  ],
  studySpots: [{ placeId: 28, slug: 'seir', name: 'SEIR Building', ...spot, report: null, hours: null, headcount: null }],
  roadWork: null,
  weatherAlerts: null,
  highwayTraffic: null,
};

test('places say what is known, and what to answer', () => {
  const [cooper, center] = reportPlaces(conditions, 'crossing', NOW);
  assert.equal(cooper.title, 'Cooper crossing');
  assert.equal(cooper.state, 'Blocked · 3 min ago');
  assert.deepEqual(answersFor(cooper), ['Still blocked', 'It’s clear']);
  // Nobody reported this one, so nothing is "still" blocked.
  assert.deepEqual(answersFor(center), ['It’s blocked', 'It’s clear']);
  const west = findPlace(conditions, 17, NOW);
  assert.equal(west?.state, 'Reported by 2 students');
  assert.equal(west?.detail, 'Last report 25 min ago');
  assert.equal(findPlace(conditions, 20, NOW)?.state, 'Full');
  assert.equal(findPlace(conditions, 99, NOW), null);
});

test('a closed path is listed once, and an official closure takes no reports', () => {
  const places = reportPlaces(conditions, 'closure', NOW);
  assert.deepEqual(places.map(({ id }) => id), [7, 17, 18]);
  assert.deepEqual(places.map(({ official }) => official), [true, false, false]);
});

test('the map shows closures always, the rest when switched on, and never crossings', () => {
  const ids = (parking: boolean, study: boolean) =>
    markersFor(conditions, { parking, study }).map(({ id }) => id);
  assert.deepEqual(ids(false, false), [7, 17]);
  assert.deepEqual(ids(true, true), [7, 17, 28, 20]);
});

test('reports are limited like on the service', () => {
  const limits = { samePlaceMs: 120_000, windowMs: 600_000, most: 6 };
  const sent = (status: string, count: number) =>
    Array.from({ length: count }, (_, placeId) => ({ placeId, status, at: NOW - 130_000 }));
  const next = (placeId: number, status = 'blocked') => ({ placeId, status, at: NOW });
  assert.equal(refusalFor(sent('blocked', 5), next(9), limits), null);
  assert.match(refusalFor(sent('blocked', 6), next(9), limits) ?? '', /6 reports/);
  assert.equal(refusalFor(sent('blocked', 6), next(9, 'clear'), limits), null);
  assert.equal(refusalFor(sent('clear', 6), next(9), limits), null);
  const same = [{ placeId: 9, status: 'blocked', at: NOW - 60_000 }];
  assert.match(refusalFor(same, next(9, 'clear'), limits) ?? '', /just reported/);
});

test('only a blocked crossing waits for a second person', () => {
  assert.match(thanksText('crossing', 'blocked'), /second person/);
  assert.equal(thanksText('parking', 'full'), 'It counts for the next 90 minutes.');
});

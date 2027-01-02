import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  agoText,
  blockedCrossings,
  headline,
  quietFeeds,
  noShuttlesText,
  shuttleRows,
  SPOT_BUILDINGS,
  spotText,
  type Closure,
  type Conditions,
  type Crossing,
  type StudySpot,
} from '../lib/pulse.ts';

const NOW = Date.parse('2026-12-28T18:00:00Z');
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

const crossing = (slug: string, name: string, state: Crossing['state'] = 'no_reports'): Crossing => ({
  placeId: name.length,
  slug,
  name,
  state,
  reportedAt: null,
});
const closure = (source: Closure['source'], name: string): Closure => ({
  placeId: 1,
  slug: 'x',
  name,
  latitude: 0,
  longitude: 0,
  kind: null,
  reportedAt: source === 'students' ? ago(25) : null,
  reporters: 1,
  source,
});
const empty = { stale: false, items: [] };
const quiet: Conditions = {
  asOf: ago(0),
  crossings: [crossing('cooper', 'Cooper St'), crossing('davis', 'Davis Dr')],
  closures: [closure('official', 'University Center')],
  closurePlaces: [],
  parking: [],
  studySpots: [],
  roadWork: empty,
  weatherAlerts: empty,
  highwayTraffic: empty,
};
const alert = { id: '1', event: 'Tornado Warning', headline: null, description: null, instruction: null, endsAt: null };
const alerts = { stale: false, items: [alert] };

test('the line is quiet only when everything was reached', () => {
  assert.equal(headline(quiet).text, 'all quiet');
  assert.equal(headline({ ...quiet, weatherAlerts: null }).text, 'weather can’t be reached');
  assert.equal(headline({ ...quiet, roadWork: null }).kind, 'unknown');
  // An old empty answer proves nothing about now.
  assert.equal(headline({ ...quiet, weatherAlerts: { stale: true, items: [] } }).kind, 'unknown');
  assert.deepEqual(quietFeeds({ ...quiet, roadWork: null }), {
    quiet: ['weather', 'highway traffic'],
    missing: ['city road work'],
  });
});

test('the line names a crossing, then a closure, then the weather', () => {
  const closed = { ...quiet, weatherAlerts: alerts, closures: [closure('students', 'West St')] };
  const blocked = [crossing('davis', 'Davis Dr', 'likely'), crossing('cooper', 'Cooper St', 'confirmed')];
  assert.equal(headline({ ...closed, crossings: blocked }).text, 'Cooper blocked');
  assert.equal(headline(closed).text, 'West St closed');
  // A closure that stands for months must not hide a warning.
  assert.equal(headline({ ...quiet, weatherAlerts: alerts }).text, 'Tornado Warning');
});

test('two blocked crossings are counted, and one report is not called confirmed', () => {
  const both = (state: Crossing['state']) => [
    crossing('cooper', 'Cooper St', state),
    crossing('davis', 'Davis Dr', state),
  ];
  assert.equal(headline({ ...quiet, crossings: both('confirmed') }).text, '2 crossings blocked');
  const one = [crossing('bowen', 'Bowen Rd', 'reported')];
  assert.equal(headline({ ...quiet, crossings: one }).text, 'Bowen reported blocked');
});

test('routes go around confirmed crossings only, and only those that Routes knows', () => {
  const crossings = [
    crossing('bowen', 'Bowen Rd', 'confirmed'),
    crossing('davis', 'Davis Dr', 'likely'),
    crossing('center', 'Center St', 'reported'),
    crossing('mesquite', 'Mesquite St', 'clear'),
    crossing('fielder', 'Fielder Rd', 'confirmed'),
    crossing('cooper', 'Cooper St', 'confirmed'),
  ];
  assert.deepEqual(blockedCrossings(crossings), ['cooper', 'bowen']);
  assert.deepEqual(blockedCrossings(quiet.crossings), []);
});

test('a study spot is closed by its hours, whatever students said before', () => {
  const report = { status: 'open', reportedAt: ago(12), source: 'students' as const };
  const hours = { openNow: false, label: 'Closed today', source: 'official' as const, stale: false };
  const spot: StudySpot = { ...closure('official', 'Library'), report, hours, headcount: null };
  assert.equal(spotText(spot, NOW).look, 'closed');
  assert.deepEqual(spotText({ ...spot, hours: null }, NOW), {
    look: 'seats',
    chip: 'Seats open',
    lines: ['Student report, 12 min ago'],
  });
  const open = { ...spot, hours: { ...hours, openNow: true }, headcount: { level: 'full' as const, stale: false } };
  assert.equal(spotText(open, NOW).look, 'busy');
  assert.equal(spotText({ ...spot, hours: null, report: null }, NOW).chip, 'No reports');
});

test('every study spot opens a building that is on the map', () => {
  const table = JSON.parse(readFileSync('data/buildings.json', 'utf8')) as { name: string }[];
  const names = new Set(table.map(({ name }) => name));
  for (const name of Object.values(SPOT_BUILDINGS)) assert.ok(names.has(name), name);
});

test('a shuttle shows its nearest bus, and is left out when every position is old', () => {
  const route = { id: '1', name: 'Blue Route', color: '#000000', running: true, schedule: null };
  const bus = (minutes: number | null, stale = false) => ({ latitude: 0, longitude: 0, nextStop: `Stop ${minutes}`, minutes, stale });
  const rows = (buses: ReturnType<typeof bus>[], running = true) =>
    shuttleRows({ source: 'official', stale: false, routes: [{ ...route, running, buses }] });
  assert.deepEqual(rows([bus(8), bus(1, true), bus(3)])[0], {
    id: '1',
    name: 'Blue',
    color: '#000000',
    detail: 'Next: Stop 3',
    time: '3 min',
  });
  assert.equal(rows([bus(0)])[0].time, 'Now');
  assert.deepEqual(rows([bus(1, true)]), []);
  const [unknown] = shuttleRows({
    source: 'official',
    stale: false,
    routes: [{ ...route, buses: [{ ...bus(null), nextStop: null }] }],
  });
  assert.deepEqual([unknown.detail, unknown.time], ['Running', undefined]);
  const posted = { ...route, schedule: 'Running until 6:00 PM', buses: [] };
  assert.equal(shuttleRows({ source: 'posted', stale: false, routes: [posted] }).length, 1);
  assert.equal(rows([bus(2)], false).length, 0);
});

test('old positions are not called "not running"', () => {
  const old = { latitude: 0, longitude: 0, nextStop: 'A', minutes: 0, stale: true };
  const say = (running: boolean) =>
    noShuttlesText({
      source: 'official',
      stale: false,
      routes: [{ id: '1', name: 'Blue Route', color: '#000000', running, schedule: null, buses: running ? [old] : [] }],
    });
  assert.equal(say(true), 'No shuttle has a recent position.');
  assert.equal(say(false), 'No shuttles are running now.');
});

test('ages read in minutes, then hours', () => {
  assert.equal(agoText(ago(0), NOW), 'just now');
  assert.equal(agoText(ago(59), NOW), '59 min ago');
  assert.equal(agoText(ago(130), NOW), '2 h ago');
});

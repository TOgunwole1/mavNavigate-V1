/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Settings } from '../constants/settings.ts';
import { toGround } from '../lib/campus-coordinates.ts';
import type { Building } from '../lib/campus-model.ts';
import { buildingInPlace } from '../lib/event-building.ts';
import { fitFirst, fitView, screenAt } from '../lib/map-camera.ts';
import {
  clockText,
  createRerouteCheck,
  distanceText,
  metersBetween,
  minutesText,
  needsStreets,
  outsideMapUrl,
  progressAt,
  readRoute,
  routeBody,
  turnOf,
  type RouteReply,
} from '../lib/routes.ts';

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url)).toString());
/** A real answer: a drive that ends with a walk. */
const reply: RouteReply = json('./route-reply.json');
const buildings: Building[] = json('../data/buildings.json');
const route = readRoute(reply);

test('a route joins its legs into one line and one list of steps', () => {
  assert.equal(route.line.length, reply.legs[0].points.length + reply.legs[1].points.length);
  assert.equal(route.steps.length, reply.legs[0].steps.length + reply.legs[1].steps.length);
  assert.ok(Math.abs(route.along.at(-1)! - route.meters) < 30);
  assert.ok(route.steps.every((step, i) => i === 0 || step.from >= route.steps[i - 1].from));
  assert.equal(route.stairs, false);
  assert.equal(route.steps[1].meters, 558);
  assert.equal(route.steps.at(-1)!.meters, 0);
  assert.throws(() => readRoute({ ...reply, legs: [] }));
});

test('the street map gives way at the edge of campus without switching back and forth', () => {
  const steps = [5000, 40, 0, 20, 59, 0, 61, 20, 0];
  const shown: boolean[] = [];
  steps.reduce((showing, away) => {
    shown.push(needsStreets(away, showing, 60));
    return shown.at(-1)!;
  }, true);
  assert.deepEqual(shown, [true, true, false, false, false, false, true, true, false]);
});

test('a route says when it has stairs or passes a blocked crossing', () => {
  const [drive, walk] = reply.legs;
  const stairs = { ...walk, steps: walk.steps.map((step, i) => ({ ...step, stairs: i === 0 })) };
  assert.equal(readRoute({ ...reply, legs: [drive, stairs] }).stairs, true);
  assert.equal(readRoute({ ...reply, warning: 'blocked_crossing_on_route' }).blockedCrossing, true);
});

test('the request uses the names the service expects', () => {
  const from = { latitude: 32.7, longitude: -97.1 };
  const body = routeBody({ mode: 'walk', stepFree: true, blocked: [], from, to: from });
  assert.deepEqual(body.from, { lat: 32.7, lon: -97.1 });
  assert.deepEqual(Object.keys(body).sort(), ['blocked', 'from', 'mode', 'stepFree', 'to']);
});

test('progress runs from the whole route to none of it', () => {
  const start = progressAt(route, route.line[0]);
  assert.ok(start.offMeters < 0.1);
  assert.equal(start.step, route.steps[0]);
  assert.ok(Math.abs(start.secondsLeft - route.seconds) < 1);
  let left = Infinity;
  for (const point of route.line) {
    const { metersLeft, offMeters } = progressAt(route, point);
    assert.ok(metersLeft <= left + 1 && offMeters < 0.1);
    left = metersLeft;
  }
  const end = progressAt(route, route.line.at(-1)!);
  assert.ok(end.metersLeft < 0.1 && end.secondsLeft < 1);
});

test('progress names the next turn and how far it is', () => {
  const { next, metersToNext, bearing } = progressAt(route, route.line[1]);
  assert.match(next!.text, /^Turn right onto South Cooper/);
  assert.ok(Math.abs(metersToNext - (route.steps[1].from - route.along[1])) < 1);
  assert.ok(Math.abs(bearing + Math.PI / 2) < 0.1, 'west');
  assert.equal(turnOf(next!), 'right');
  assert.equal(turnOf({ ...next!, text: 'Your destination is on the left.' }), 'straight');
});

test('someone beside the line is that far off it', () => {
  const [a] = route.line;
  const beside = { latitude: a.latitude - 40 / 111_320, longitude: a.longitude - 0.0002 };
  assert.ok(Math.abs(progressAt(route, beside).offMeters - 40) < 1);
  assert.ok(Math.abs(metersBetween(a, { ...a, latitude: a.latitude + 0.001 }) - 111.3) < 1);
});

test('a new route is asked for after 10 seconds off the line, at most every 15', () => {
  const check = createRerouteCheck(Settings.route);
  assert.equal(check(40, 0), false);
  assert.equal(check(40, 9_000), false);
  assert.equal(check(10, 9_500), false, 'back on the line starts over');
  assert.equal(check(40, 10_000), false);
  assert.equal(check(31, 20_000), true);
  assert.equal(check(40, 30_000), false, 'too soon');
  assert.equal(check(40, 35_000), true);
});

test('a newly blocked crossing asks for a new route at once, but not again and again', () => {
  const check = createRerouteCheck(Settings.route);
  assert.equal(check(0, 0), false);
  assert.equal(check(0, 1_000, true), true);
  assert.equal(check(0, 2_000, true), false, 'the answer may still be on its way');
  assert.equal(check(0, 16_000, true), true, 'no answer came');
  assert.equal(check(0, 40_000, false), false);
});

test('distances, times and clocks read as in the designs', () => {
  assert.equal(distanceText(198), '650 ft');
  assert.equal(distanceText(12), '40 ft');
  assert.equal(distanceText(1), '10 ft');
  assert.equal(distanceText(661), '0.4 mi');
  assert.equal(minutesText(0.2), '1 min');
  assert.equal(minutesText(60), '1 hr');
  assert.equal(minutesText(75), '1 hr 15 min');
  assert.equal(clockText(new Date(2026, 11, 24, 0, 3).getTime()), '12:03');
  assert.equal(clockText(new Date(2026, 11, 24, 22, 3).getTime()), '10:03');
});

test('another map app gets the end, and a start only when a building was chosen', () => {
  const to = { latitude: 32.73, longitude: -97.11 };
  assert.ok(!outsideMapUrl('apple', { mode: 'walk', to, from: null }).includes('saddr'));
  assert.ok(outsideMapUrl('google', { mode: 'ride', to, from: to }).includes('bicycling&origin=32.73'));
});

test('the map backs away until the whole route is in the clear part of the screen', () => {
  const screen = { width: 390, height: 844, fov: Settings.map.fov };
  const area = { left: 40, top: 180, right: 350, bottom: 480 };
  const places = route.line.map(toGround);
  const view = fitView(places, area, Settings.map.open, screen, Settings.map.limits);
  for (const place of places) {
    const at = screenAt({ ...place, y: 0 }, view, screen)!;
    assert.ok(at.x >= 40 && at.x <= 350 && at.y >= 180 && at.y <= 480);
  }
  assert.ok(view.distance < Settings.map.limits.maxDistance, 'no farther than it needs');
});

test("an event's place finds its building", () => {
  const found = (place: string) => buildingInPlace(place, buildings)?.name;
  assert.equal(found('Special Collections, Central Library'), 'Central Library');
  assert.equal(found('Chemistry and Physics Building, room 100'), 'Chemistry & Physics Building');
  assert.equal(found('Life Sciences'), 'Life Sciences Building');
  assert.equal(found('The Commons'), 'The Commons');
  assert.equal(found('Business networking lunch, Dallas'), undefined);
  assert.equal(found(''), undefined);
});

test('a line too long for the map gives way to the next places', () => {
  const screen = { width: 390, height: 844, fov: Settings.map.fov };
  const area = { left: 39, top: 135, right: 351, bottom: 388 };
  const fit = (...groups: { x: number; z: number }[][]) =>
    fitFirst(groups, area, Settings.map.open, screen, Settings.map.limits);
  const long = [{ x: -7, z: 0 }, { x: 0, z: 10 }];
  const near = [{ x: 1, z: 0 }, { x: 0, z: 0.5 }];
  assert.deepEqual(fit(long, near), fit(near));
  assert.deepEqual(fit(near, long), fit(near));
  assert.deepEqual(fit(long, []), fit(long));
  for (const place of near) {
    const at = screenAt({ ...place, y: 0 }, fit(long, near), screen);
    assert.ok(at && at.x >= area.left && at.x <= area.right && at.y >= area.top && at.y <= area.bottom);
  }
});

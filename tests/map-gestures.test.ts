/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';

import { cameraPlacement, groundAt, screenAt, type MapView, type Point } from '../lib/map-camera.ts';
import { createMapGestures, type Finger } from '../lib/map-gestures.ts';
import { Settings } from '../constants/settings.ts';

const { open, limits, gestures: settings, fov } = Settings.map;
const screen = { width: 390, height: 844, fov };

function setup(view: Partial<MapView> = {}) {
  const map = createMapGestures({ ...open, ...view }, limits, settings);
  map.resize(screen);
  let at = 0;
  const touch = (...points: [number, number][]) => {
    at += 16;
    map.touch(points.map(([x, y], id): Finger => ({ id, x, y })), at);
  };
  /** Moves each finger from its first point to its last in even steps. */
  const slide = (from: [number, number][], to: [number, number][], steps = 20) => {
    for (let i = 0; i <= steps; i++) {
      const at = (a: number, b: number) => a + ((b - a) * i) / steps;
      touch(...from.map(([x, y], f): [number, number] => [at(x, to[f][0]), at(y, to[f][1])]));
    }
  };
  const under = (x: number, y: number) => groundAt({ x, y }, map.view, screen);
  return { map, touch, slide, under, wait: (ms: number) => (at += ms) };
}

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} vs ${b}`);
const sameGround = (a: { x: number; z: number }, b: { x: number; z: number }, by = 1e-6) => {
  near(a.x, b.x, by);
  near(a.z, b.z, by);
};

test('ground points match what a three.js camera draws', () => {
  const view = { x: 1, z: -0.5, distance: 3, heading: 0.8, tilt: 0.6 };
  const camera = new PerspectiveCamera(fov, screen.width / screen.height, 0.05, 40);
  const { position, up } = cameraPlacement(view);
  camera.position.set(...position);
  camera.up.set(...up);
  camera.lookAt(view.x, 0, view.z);
  camera.updateMatrixWorld();
  for (const point of [[0, 300], [390, 844], [195, 422], [60, 700]].map(([x, y]) => ({ x, y }))) {
    const ground = groundAt(point, view, screen);
    const drawn = new Vector3(ground.x, 0, ground.z).project(camera);
    near(((drawn.x + 1) / 2) * screen.width, point.x, 1e-6);
    near(((1 - drawn.y) / 2) * screen.height, point.y, 1e-6);
  }
});

test('one finger moves the map and never zooms, turns or tilts it', () => {
  const { map, slide, touch } = setup();
  const before = map.view;
  slide([[200, 400]], [[90, 650]]);
  slide([[90, 650]], [[300, 200]]);
  touch();
  while (map.step(1 / 60));
  assert.notEqual(map.view.x, before.x);
  near(map.view.distance, before.distance);
  near(map.view.heading, before.heading);
  near(map.view.tilt, before.tilt);
});

test('the ground stays under a dragging finger', () => {
  const { touch, slide, under } = setup();
  touch([200, 500]);
  touch([200, 511]);
  const held = under(200, 511);
  slide([[200, 511]], [[120, 600]]);
  sameGround(under(120, 600), held);
});

test('a pinch zooms toward the spot between the fingers', () => {
  const { map, touch, slide, under } = setup();
  touch([100, 400], [200, 400]);
  touch([95, 400], [205, 400]);
  const held = under(150, 400);
  const before = map.view;
  slide([[95, 400], [205, 400]], [[40, 400], [260, 400]]);
  near(map.view.distance, before.distance / 2);
  near(map.view.heading, before.heading);
  sameGround(under(150, 400), held);
});

test('looking straight down, both fingers keep their ground through a pinch and twist', () => {
  const { touch, slide, under } = setup({ tilt: 0 });
  touch([100, 400], [250, 400]);
  touch([105, 370], [245, 430]);
  touch([106, 366], [244, 434]);
  const held = [under(106, 366), under(244, 434)];
  slide([[106, 366], [244, 434]], [[140, 300], [230, 520]], 60);
  sameGround(under(140, 300), held[0], 1e-3);
  sameGround(under(230, 520), held[1], 1e-3);
});

test('a small twist during a pinch does not turn the map', () => {
  const { map, slide } = setup();
  slide([[150, 400], [250, 400]], [[80, 390], [320, 410]]);
  near(map.view.heading, 0);
});

test('two fingers moving up tilt the map without zooming or moving it', () => {
  const { map, slide } = setup();
  const before = map.view;
  slide([[120, 500], [270, 505]], [[120, 460], [270, 464]]);
  assert.ok(map.view.tilt > before.tilt);
  near(map.view.distance, before.distance);
  near(map.view.x, before.x);
});

test('adding or lifting a finger does not jump', () => {
  const { map, touch, slide } = setup();
  slide([[200, 400]], [[180, 440]]);
  let before = map.view;
  touch([180, 440], [320, 300]);
  assert.deepEqual(map.view, before);
  slide([[180, 440], [320, 300]], [[150, 470], [350, 270]]);
  before = map.view;
  map.touch([{ id: 1, x: 350, y: 270 }], 10_000);
  assert.deepEqual(map.view, before);
});

test('a flick glides to a stop, but a finger that paused first does not', () => {
  const flick = setup();
  flick.slide([[200, 400]], [[200, 600]], 8);
  flick.touch();
  const released = flick.map.view.z;
  let frames = 0;
  while (flick.map.step(1 / 60)) assert.ok(++frames < 300, 'never stops');
  assert.ok(flick.map.view.z > released + 0.05);

  const paused = setup();
  paused.slide([[200, 400]], [[200, 600]], 8);
  paused.wait(200);
  paused.touch();
  assert.equal(paused.map.step(1 / 60), false);
});

test('a double tap zooms in on its spot, a two-finger tap zooms out', () => {
  const { map, touch, under, wait } = setup();
  const spot: Point = { x: 120, y: 500 };
  const held = under(spot.x, spot.y);
  touch([spot.x, spot.y]);
  touch();
  assert.equal(map.step(1 / 60), false);
  touch([spot.x, spot.y]);
  touch();
  while (map.step(1 / 60));
  near(map.view.distance, open.distance / 2);
  sameGround(under(spot.x, spot.y), held);
  wait(1000);
  touch([150, 400]);
  touch([150, 400], [250, 400]);
  touch();
  while (map.step(1 / 60));
  near(map.view.distance, open.distance);
});

test('the map cannot be dragged or zoomed away', () => {
  const { map, slide, touch } = setup();
  for (let i = 0; i < 30; i++) {
    slide([[200, 200]], [[380, 800]], 5);
    touch();
  }
  assert.ok(map.view.x <= limits.west && map.view.z <= limits.north);
  for (let i = 0; i < 10; i++) {
    slide([[20, 200], [380, 800]], [[180, 400], [210, 440]], 5);
    touch();
  }
  assert.equal(map.view.distance, limits.maxDistance);
});

test('one tap is reported after a pause, a double tap or drag is not', async () => {
  const taps: Point[] = [];
  const map = createMapGestures(open, limits, { ...settings, doubleTapMs: 30 });
  map.listen((point) => taps.push(point));
  map.resize(screen);
  const tap = (at: number) => {
    map.touch([{ id: 0, x: 50, y: 60 }], at);
    map.touch([], at + 10);
  };
  const pause = () => new Promise((resolve) => setTimeout(resolve, 60));
  tap(0);
  await pause();
  assert.deepEqual(taps.map(({ x, y }) => [x, y]), [[50, 60]]);
  tap(1000);
  tap(1020);
  await pause();
  map.touch([{ id: 0, x: 50, y: 60 }], 2000);
  map.touch([{ id: 0, x: 90, y: 60 }], 2010);
  map.touch([], 2020);
  await pause();
  assert.equal(taps.length, 1);
});

test('a tap by a real finger counts, though it moves a little and lingers', async () => {
  const taps: Point[] = [];
  const map = createMapGestures(open, limits, { ...settings, doubleTapMs: 10 });
  map.listen((point) => taps.push(point));
  map.resize(screen);
  const press = async (dx: number, dy: number, ms: number) => {
    map.touch([{ id: 0, x: 200, y: 400 }], 0);
    map.touch([{ id: 0, x: 200 + dx, y: 400 + dy }], ms - 10);
    map.touch([], ms);
    await new Promise((resolve) => setTimeout(resolve, 30));
    return taps.splice(0).length;
  };
  assert.equal(await press(6, 3, 120), 1, 'a wobble');
  assert.equal(await press(0, 0, 400), 1, 'a slow tap');
  assert.deepEqual(map.view, createMapGestures(open, limits, settings).view);
  assert.equal(await press(0, 0, 700), 0, 'a long press');
  assert.equal(await press(20, 0, 120), 0, 'a drag');
});

test('flying to a building puts it at the chosen spot', () => {
  const { map, under } = setup();
  map.flyTo({ x: 3, z: 1 }, { x: 195, y: 300 }, 2, 0.5);
  while (map.step(1 / 60));
  sameGround(under(195, 300), { x: 3, z: 1 });
  near(map.view.distance, 2);
});

test('a hidden map that measures 0 by 0 keeps its place and still flies', () => {
  const { map, under } = setup();
  map.resize({ width: 0, height: 0, fov });
  map.flyTo({ x: 3, z: 1 }, { x: 195, y: 300 }, 2, 0);
  sameGround(under(195, 300), { x: 3, z: 1 });
  map.resize(screen);
  sameGround(under(195, 300), { x: 3, z: 1 });
});

test('2D keeps the same place, stays level with north up, and 3D gets its angle back', () => {
  const { map, slide, touch } = setup({ heading: 0.9, tilt: 0.8 });
  const before = map.view;
  map.setFlat(true);
  assert.deepEqual([map.view.heading, map.view.tilt], [0, 0]);
  sameGround(map.view, before);
  slide([[100, 400], [250, 400]], [[120, 300], [230, 520]]);
  touch();
  slide([[120, 500], [270, 505]], [[120, 400], [270, 405]]);
  touch();
  assert.deepEqual([map.view.heading, map.view.tilt], [0, 0]);
  assert.notEqual(map.view.z, before.z);
  map.setFlat(false);
  near(map.view.heading, 0.9);
  near(map.view.tilt, 0.8);
});

test('switching to 2D keeps a chosen building where it is on the screen', () => {
  const { map } = setup();
  const roof = { x: 0.5, y: 0.1, z: 0.4 };
  const at = screenAt(roof, map.view, screen)!;
  map.setFlat(true, roof);
  const now = screenAt(roof, map.view, screen)!;
  near(now.x, at.x);
  near(now.y, at.y);
});

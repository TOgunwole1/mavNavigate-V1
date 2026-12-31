/// <reference types="node" />
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { before, test } from 'node:test';
import { Group, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { Settings } from '../constants/settings.ts';
import { pickBuilding } from '../lib/building-picker.ts';
import { createBuildingSearch, nearestFirst, NOT_IN_SOCIAL, walkMinutes } from '../lib/building-search.ts';
import { METERS_PER_UNIT } from '../lib/campus-coordinates.ts';
import { prepareCampus, readBuildings, type Building } from '../lib/campus-model.ts';
import { groundAt, holdGround, screenAt } from '../lib/map-camera.ts';
import { chooseLabels, labelOrder, labelText } from '../lib/map-labels.ts';
import { colors } from './solid-colors.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const buildings: Building[] = JSON.parse(read('data/buildings.json').toString());
const { buildings: details } = JSON.parse(read('data/building-departments.json').toString());
const search = createBuildingSearch(buildings, details);
const names = (text: string) => search(text).map((building) => building.name);

const { open, fov, fingerRadius } = Settings.map;
const screen = { width: 390, height: 844, fov };
let scene: Object3D;

before(async () => {
  Object.assign(globalThis, { self: globalThis });
  const file = read('assets/models/uta_campus.glb');
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  scene = (await new GLTFLoader().parseAsync(data as ArrayBuffer, '')).scene;
  prepareCampus(scene, colors);
});

test("the app's building list matches the model", () => {
  assert.deepEqual(buildings, readBuildings(scene));
  const known = new Set(buildings.map((b) => b.name));
  assert.deepEqual(Object.keys(details).filter((name) => !known.has(name)), []);
});

for (const [name, view] of [
  ['tilted, as the map opens', open],
  // Any steeper, and the SEIR Building hides a small one behind it.
  ['tilted and facing southeast', { ...open, heading: 2.2, tilt: 0.9 }],
  ['straight down', { ...open, tilt: 0 }],
  ['in 2D', { ...open, tilt: 0, flat: true }],
] as const) {
  test(`tapping each of the 97 buildings picks it, ${name}`, () => {
    const middle = { x: screen.width / 2, y: screen.height / 2 };
    for (const { id, name, label_point: [x, y, z] } of buildings) {
      const over = holdGround({ x, z }, middle, { ...view, distance: 1.2 }, screen);
      const tap = screenAt({ x, y, z }, over, screen)!;
      const picked = pickBuilding(scene, tap, over, screen, fingerRadius);
      assert.equal(picked, id, `${name} gave ${picked === null ? null : buildings[picked].name}`);
    }
  });
}

test('tapping works when the model comes from another copy of three.js, as on phones', async () => {
  // On iPhone and Android, the loader uses three.cjs and the app's own code uses three.module.js.
  const require = createRequire(import.meta.url);
  const { GLTFLoader: PhoneLoader } = require('three-stdlib');
  const file = read('assets/models/uta_campus.glb');
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const model = await new Promise<{ scene: Object3D }>((resolve, reject) =>
    new PhoneLoader().parse(data, '', resolve, reject)
  );
  assert.ok(!(model.scene instanceof Group), 'both use the same copy, so this proves nothing');
  prepareCampus(model.scene, colors);
  const middle = { x: screen.width / 2, y: screen.height / 2 };
  for (const flat of [false, true]) {
    for (const { id, name, label_point: [x, y, z] } of buildings) {
      const view = { ...open, tilt: flat ? 0 : open.tilt, distance: 1.2, flat };
      const over = holdGround({ x, z }, middle, view, screen);
      const tap = screenAt({ x, y, z }, over, screen)!;
      assert.equal(pickBuilding(model.scene, tap, over, screen, fingerRadius), id, name);
    }
  }
});

test('tapping open ground picks nothing', () => {
  const corner = { ...open, x: 7.9, z: 3.4, distance: 1 };
  assert.equal(pickBuilding(scene, { x: 195, y: 422 }, corner, screen, fingerRadius), null);
});

test('screenAt undoes groundAt', () => {
  const view = { x: 1, z: -0.5, distance: 3, heading: 0.8, tilt: 0.6 };
  const ground = groundAt({ x: 60, y: 700 }, view, screen);
  const point = screenAt({ ...ground, y: 0 }, view, screen)!;
  assert.ok(Math.hypot(point.x - 60, point.y - 700) < 1e-6);
});

test('search finds every named building by its name and its short name', () => {
  for (const { name, abbr, generic } of buildings) {
    if (generic) continue;
    assert.equal(names(name.toUpperCase())[0], name);
    if (abbr) assert.equal(names(abbr.toLowerCase())[0], name);
  }
});

test('search matches other names, part names and any word order', () => {
  assert.equal(names('LSB')[0], 'Life Sciences Building');
  assert.equal(names('elb')[0], 'Engineering Lab Building');
  assert.equal(names('W.A. Baker')[0], 'Chemistry Research Building');
  assert.equal(names('chemistry and physics')[0], 'Chemistry & Physics Building');
  assert.equal(names('CH')[0], 'College Hall');
  assert.equal(names('ARC')[0], 'Amphibian and Reptile Diversity Research Center');
  assert.deepEqual(names('library central'), ['Central Library']);
  const sci = names('sci');
  for (const name of ['Science Hall', 'Life Sciences Building', 'Earth and Environmental Sciences'])
    assert.ok(sci.includes(name), name);
});

test('a post can be about each of the 91 buildings that Social knows', () => {
  const known = new Set(buildings.map(({ name }) => name));
  assert.deepEqual(NOT_IN_SOCIAL.filter((name) => !known.has(name)), []);
  assert.equal(buildings.length - NOT_IN_SOCIAL.length, 91);
});

test('search has no numbered buildings and says when nothing matches', () => {
  assert.equal(names('').length, 97);
  assert.deepEqual(names('Building 01'), []);
  assert.deepEqual(names('gymnasuim'), []);
  assert.deepEqual(names('???'), []);
});

test('the nearest building comes first, and none is lost', () => {
  const library = buildings.find(({ name }) => name === 'Central Library')!;
  const [x, , z] = library.center;
  const sorted = nearestFirst(buildings, { x: x + 0.01, z });
  assert.equal(sorted[0], library);
  assert.equal(sorted.length, buildings.length);
  const away = sorted.map(({ center }) => Math.hypot(center[0] - x - 0.01, center[2] - z));
  assert.deepEqual(away, [...away].sort((a, b) => a - b));
});

test('a walking time is estimated from the straight line, a bit longer', () => {
  const library = buildings.find(({ name }) => name === 'Central Library')!;
  const [x, , z] = library.center;
  assert.equal(walkMinutes(library, { x, z }, Settings.walk), 0);
  // 500 m away, a real walk is about 675 m, or 8 minutes.
  const minutes = walkMinutes(library, { x: x + 500 / METERS_PER_UNIT, z }, Settings.walk);
  assert.equal(Math.round(minutes), 8);
});

test('every named building has its picture, by day and by night', () => {
  const list = readFileSync(new URL('../data/place-pictures.ts', import.meta.url)).toString();
  for (const { id } of buildings.filter(({ generic }) => !generic))
    for (const time of ['day', 'night']) {
      assert.ok(list.includes(`/${id}-${time}.webp`), `${id} ${time}`);
      assert.ok(existsSync(new URL(`../assets/places/${id}-${time}.webp`, import.meta.url)));
    }
});

test('labels never touch, and ones already showing stay', () => {
  const box = (id: number, x: number) => ({ id, x, y: 100, width: 80, height: 15 });
  const rules = { most: 10, gap: 10 };
  assert.deepEqual(chooseLabels([box(1, 100), box(2, 150), box(3, 300)], new Set(), rules), [1, 3]);
  assert.deepEqual(chooseLabels([box(1, 100), box(2, 150)], new Set([2]), rules), [2]);
  assert.equal(labelText('Life Sciences Building'), 'Life Sciences');
  assert.equal(labelText('SEIR Building'), 'SEIR Building');
  assert.equal(labelOrder(buildings).length, 97);
});

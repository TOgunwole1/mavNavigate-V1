/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { Box3, Mesh, OrthographicCamera, Vector3, type Material, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { METERS_PER_UNIT, metersOffCampus, milesText, toCoordinate, toGround } from '../lib/campus-coordinates.ts';
import { drawFlat, prepareCampus, readBuildings } from '../lib/campus-model.ts';
import { screenAt } from '../lib/map-camera.ts';
import { createMapCameras } from '../lib/map-cameras.ts';
import { Settings } from '../constants/settings.ts';

/** Building heights were made at this scale, a little less than the ground's. */
const HEIGHT_METERS_PER_UNIT = 225;
let scene: Object3D;

before(async () => {
  // The loader expects a browser's `self`. Pictures don't load here, and these tests don't need them.
  Object.assign(globalThis, { self: globalThis });
  const file = readFileSync(new URL('../assets/models/uta_campus.glb', import.meta.url));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  scene = (await new GLTFLoader().parseAsync(data as ArrayBuffer, '')).scene;
  prepareCampus(scene);
});

test('the table has 131 buildings, 91 of them named', () => {
  const buildings = readBuildings(scene);
  assert.equal(buildings.length, 131);
  assert.equal(buildings.filter((b) => !b.generic).length, 91);
});

test('_building_id counts from 0 and matches the table', () => {
  const boxes = new Map<number, Box3>();
  const point = new Vector3();
  scene.getObjectByName('Buildings')!.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { position, _building_id: ids } = object.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const id = Math.round(ids.getX(i));
      if (!boxes.has(id)) boxes.set(id, new Box3());
      boxes.get(id)!.expandByPoint(
        point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld)
      );
    }
  });
  const buildings = readBuildings(scene);
  assert.deepEqual([...boxes.keys()].sort((a, b) => a - b), buildings.map((b) => b.id));
  for (const { id, name, center, height_m } of buildings) {
    const box = boxes.get(id)!.clone().expandByScalar(0.02);
    assert.ok(box.containsPoint(point.set(center[0], 0.01, center[2])), `${name}: center`);
    assert.ok(Math.abs(box.max.y - 0.02 - height_m / HEIGHT_METERS_PER_UNIT) < 0.02, `${name}: height`);
  }
});

test("the model's own labels are hidden", () => {
  assert.equal(scene.getObjectByName('Labels')!.visible, false);
});

/** The center of each building's roofs, by area. */
function roofCenters() {
  const sums = readBuildings(scene).map(() => ({ area: 0, x: 0, z: 0 }));
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  scene.getObjectByName('Buildings')!.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { index, attributes } = object.geometry;
    for (let i = 0; i < index.count; i += 3) {
      const corners = [0, 1, 2].map((corner) => index.getX(i + corner));
      [a, b, c].forEach((point, n) =>
        point.fromBufferAttribute(attributes.position, corners[n]).applyMatrix4(object.matrixWorld)
      );
      const area = ((c.x - a.x) * (b.z - a.z) - (b.x - a.x) * (c.z - a.z)) / 2;
      if (area <= 1e-9) continue; // Walls and undersides.
      const sum = sums[Math.round(attributes._building_id.getX(corners[0]))];
      sum.area += area;
      sum.x += (area * (a.x + b.x + c.x)) / 3;
      sum.z += (area * (a.z + b.z + c.z)) / 3;
    }
  });
  return sums.map(({ area, x, z }) => ({ x: x / area, z: z / area }));
}

test('real buildings land within the limit on the model, and back', () => {
  const file = new URL('building-coordinates.json', import.meta.url);
  const known: { name: string; latitude: number; longitude: number }[] = JSON.parse(
    readFileSync(file, 'utf8')
  ).buildings;
  const buildings = readBuildings(scene);
  const roofs = roofCenters();
  // Every second building set the converter's numbers. These are the others.
  const unseen = known.filter((_, i) => i % 2 === 1);
  assert.equal(unseen.length, 25);
  for (const { name, ...place } of unseen) {
    const roof = roofs[buildings.findIndex((building) => building.name === name)];
    const ground = toGround(place);
    const off = Math.hypot(ground.x - roof.x, ground.z - roof.z) * METERS_PER_UNIT;
    assert.ok(off < Settings.map.converterLimit, `${name} is ${off.toFixed(1)} m off`);
    const back = toCoordinate(ground);
    assert.ok(Math.abs(back.latitude - place.latitude) < 1e-9, name);
    assert.ok(Math.abs(back.longitude - place.longitude) < 1e-9, name);
  }
});

test('says how far off campus a place is', () => {
  const { limits } = Settings.map;
  assert.equal(metersOffCampus(toGround({ latitude: 32.7297, longitude: -97.11295 }), limits), 0);
  // Downtown Fort Worth is about 12 miles west.
  const away = metersOffCampus(toGround({ latitude: 32.7555, longitude: -97.3308 }), limits);
  assert.ok(away > 18_000 && away < 21_000, `${away}`);
  assert.deepEqual([20, 4828, 20_000].map(milesText), ['0.1 mi', '3 mi', '12 mi']);
});

test('the 2D style hides trees and paints everything, and 3D gets its own look back', () => {
  const looks = () => {
    const all = new Map<string, Material | Material[]>();
    for (const part of ['Ground', 'Buildings'])
      scene.getObjectByName(part)!.traverse((object) => {
        if (object instanceof Mesh) all.set(object.uuid, object.material);
      });
    return all;
  };
  const before = looks();
  const colors = { ground: { Water: 'blue' }, buildings: 'tan', shadows: 'gray' };
  drawFlat(scene, colors);
  drawFlat(scene, colors);
  assert.equal(scene.getObjectByName('Trees')!.visible, false);
  for (const [id, material] of looks()) assert.notEqual(material, before.get(id));
  assert.equal(scene.children.filter((child) => child.name === 'Flat_Shadows').length, 1);
  prepareCampus(scene);
  assert.equal(scene.getObjectByName('Trees')!.visible, true);
  assert.equal(scene.getObjectByName('Flat_Shadows')!.visible, false);
  assert.deepEqual(looks(), before);
});

test('screen points match what the 2D camera draws, roofs included', () => {
  const screen = { width: 390, height: 844, fov: 40 };
  const view = { x: 1, z: -0.5, distance: 3, heading: 0, tilt: 0, flat: true };
  const camera = createMapCameras()(view, screen);
  assert.ok(camera instanceof OrthographicCamera);
  for (const point of [{ x: 1.3, y: 0, z: 0.2 }, { x: 0.6, y: 0.2, z: -1 }]) {
    const drawn = new Vector3(point.x, point.y, point.z).project(camera);
    const at = screenAt(point, view, screen)!;
    assert.ok(Math.abs(((drawn.x + 1) / 2) * screen.width - at.x) < 1e-6);
    assert.ok(Math.abs(((1 - drawn.y) / 2) * screen.height - at.y) < 1e-6);
  }
});

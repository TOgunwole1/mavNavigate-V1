/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { Box3, Mesh, OrthographicCamera, Vector3, type Material, type MeshLambertMaterial, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { METERS_PER_UNIT, metersOffCampus, milesText, toCoordinate, toGround } from '../lib/campus-coordinates.ts';
import { drawFlat, fadeSolid, paintBuildings, paintCampus, prepareCampus, readBuildings, setRise } from '../lib/campus-model.ts';
import { screenAt } from '../lib/map-camera.ts';
import { createMapCameras } from '../lib/map-cameras.ts';
import { Settings } from '../constants/settings.ts';
import { colors } from './solid-colors.ts';

/** Buildings are drawn 1.3 times as tall as they are, at a scale a little less than the ground's. */
const HEIGHT_METERS_PER_UNIT = 225 / 1.3;
let scene: Object3D;

before(async () => {
  // The loader expects a browser's `self`. Pictures don't load here, and these tests don't need them.
  Object.assign(globalThis, { self: globalThis });
  const file = readFileSync(new URL('../assets/models/uta_campus.glb', import.meta.url));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  scene = (await new GLTFLoader().parseAsync(data as ArrayBuffer, '')).scene;
  prepareCampus(scene, colors);
});

test('the table has 97 buildings, all with their own name', () => {
  const buildings = readBuildings(scene);
  assert.equal(buildings.length, 97);
  assert.equal(new Set(buildings.map((b) => b.name)).size, 97);
  assert.ok(buildings.every((b) => !b.generic && !/^Building \d/.test(b.name)));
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

test('the city keeps off the campus, and every part gets its own look', () => {
  const buildings = readBuildings(scene);
  const box = new Box3();
  scene.getObjectByName('City_Buildings')!.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { position } = object.geometry.attributes;
    const { index } = object.geometry;
    const at = new Vector3();
    for (let i = 0; i < index.count; i += 3) {
      at.fromBufferAttribute(position, index.getX(i)).applyMatrix4(object.matrixWorld);
      box.expandByPoint(at);
      for (const { name, center } of buildings)
        assert.ok(Math.hypot(at.x - center[0], at.z - center[2]) > 0.01, name);
    }
  });
  assert.ok(box.max.x > 11 && box.min.x < -6, 'the city reaches past campus');
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    assert.notEqual((object.material as Material).type, 'MeshStandardMaterial', object.name);
  });
});

test('night changes the colors and lights the windows, and day puts them back', () => {
  const wall = () => (scene.getObjectByName('Buildings_Walls_fac_brick_tan') as Mesh).material as MeshLambertMaterial;
  const day = wall().color.getHex();
  const lamps = { bright: 'yellow', dim: 'orange', strength: 0.85 };
  paintCampus(scene, { ...colors, walls: { ...colors.walls, tan: 'navy' }, lamps });
  assert.notEqual(wall().color.getHex(), day);
  const { data } = wall().emissiveMap!.image as { data: Uint8Array };
  const lit = data.filter((value, i) => i % 4 === 0 && value > 0).length;
  assert.ok(lit > 1000 && lit < 256 * 256 * 0.2, `${lit} lit points`);
  paintCampus(scene, colors);
  assert.equal(wall().color.getHex(), day);
  assert.equal(wall().emissiveMap, null);
});

test('buildings rise from the ground, and cast shadows once they are up', () => {
  const top = () => new Box3().setFromObject(scene.getObjectByName('Buildings')!).max.y;
  const full = top();
  setRise(scene, 0.5);
  assert.ok(Math.abs(top() - full / 2) < 1e-6);
  assert.equal(scene.getObjectByName('Solid_Shadows')!.visible, false);
  setRise(scene, 1);
  assert.ok(Math.abs(top() - full) < 1e-6);
  assert.equal(scene.getObjectByName('Solid_Shadows')!.visible, true);
});

test('painted buildings lie exactly over their own, and leave the model as it was', () => {
  const buildings = readBuildings(scene);
  const parts = () => scene.children.length;
  const before = parts();
  const ids = ['Nedderman Hall', 'Woolf Hall'].map((name) => buildings.find((one) => one.name === name)!);
  const look = { walls: '#0064B1', roofs: '#4080C0' };
  for (const flat of [false, true]) {
    if (flat) drawFlat(scene, { ground: {}, city: 'white', buildings: 'gray', shadows: 'gray' });
    // As when the schedule is ready while the buildings still rise.
    setRise(scene, 0.4);
    paintBuildings(scene, new Map(ids.map(({ id }) => [id, look])), flat);
    setRise(scene, 1);
    const group = scene.getObjectByName('Painted_Buildings')!;
    const box = new Box3().setFromObject(group);
    for (const { center } of ids) assert.ok(box.containsPoint(new Vector3(center[0], 0.1, center[2])));
    const top = Math.max(...ids.map(({ height_m }) => height_m)) / HEIGHT_METERS_PER_UNIT;
    assert.ok(Math.abs(box.max.y - top) < 0.02, `${box.max.y} is not ${top}`);
    assert.ok(box.max.x - box.min.x < 1.5, 'only those two');
  }
  paintBuildings(scene, new Map(), false);
  drawFlat(scene, false);
  assert.equal(scene.getObjectByName('Painted_Buildings'), undefined);
  assert.ok(parts() <= before + 1, 'only the 2D shadows may be new');
});

test('fading makes colors paler, and none stays out', () => {
  const day = { ...colors, ground: { Lawns: '#00FF00' }, lamps: { bright: 'yellow', dim: 'orange', strength: 1 } };
  const faded = fadeSolid(day, '#FFFFFF', { buildings: 0.5, ground: 0.25 });
  assert.notEqual(faded.ground.Lawns, day.ground.Lawns);
  assert.deepEqual(Object.keys(faded.walls), Object.keys(day.walls));
  assert.equal(faded.lamps!.strength, 0.5);
  assert.deepEqual(fadeSolid(day, '#FFFFFF', { buildings: 0, ground: 0 }).ground, { Lawns: '#00ff00' });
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
  const flat = { ground: { Water: 'blue' }, city: 'white', buildings: 'tan', shadows: 'gray' };
  drawFlat(scene, flat);
  drawFlat(scene, flat);
  assert.equal(scene.getObjectByName('Trees')!.visible, false);
  for (const [id, material] of looks()) assert.notEqual(material, before.get(id));
  assert.equal(scene.children.filter((child) => child.name === 'Flat_Shadows').length, 1);
  prepareCampus(scene, colors);
  assert.equal(scene.getObjectByName('Trees')!.visible, true);
  assert.equal(scene.getObjectByName('Flat_Shadows')!.visible, false);
  assert.equal(scene.getObjectByName('Solid_Shadows')!.visible, true);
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

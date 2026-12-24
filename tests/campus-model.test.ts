/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { prepareCampus, readBuildings } from '../lib/campus-model.ts';

const METERS_PER_UNIT = 225;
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
    assert.ok(Math.abs(box.max.y - 0.02 - height_m / METERS_PER_UNIT) < 0.02, `${name}: height`);
  }
});

test("the model's own labels are hidden", () => {
  assert.equal(scene.getObjectByName('Labels')!.visible, false);
});

import type { Mesh, Object3D } from 'three';

export type Building = {
  /** Its place in the model's table, and its vertices' `_building_id`. */
  id: number;
  name: string;
  abbr?: string;
  type: string;
  floors: number;
  height_m: number;
  center: [number, number, number];
  label_point: [number, number, number];
  /** No known name: leave it out of search and of the post location picker. */
  generic: boolean;
};

/** Flat layers lie about 2 cm apart, too close for a phone's depth buffer, so draw them bottom to top. */
const GROUND_ORDER = [
  'Ground_Base',
  'Water',
  'Parking_Lots',
  'Streets',
  'Lawns_Curbs',
  'Athletic_Fields_Curbs',
  'Walkways',
  'Lawns',
  'Athletic_Fields',
];

const isMesh = (object: Object3D): object is Mesh => (object as Mesh).isMesh === true;

/** Gets the loaded model ready to draw. Safe to run twice on the same model. */
export function prepareCampus(scene: Object3D) {
  // The model's own labels lie flat and read upside down from the south.
  const labels = scene.getObjectByName('Labels');
  if (labels) labels.visible = false;

  GROUND_ORDER.forEach((name, index) => {
    const mesh = scene.getObjectByName(name);
    if (!mesh || !isMesh(mesh)) return;
    mesh.renderOrder = index - GROUND_ORDER.length;
    for (const material of [mesh.material].flat()) material.depthWrite = false;
  });

  // Nothing in the model moves.
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    object.matrixAutoUpdate = false;
  });
}

export function readBuildings(scene: Object3D): Building[] {
  const table = scene.getObjectByName('Buildings')?.userData.buildings;
  if (!Array.isArray(table)) return [];
  return table.map((entry, id) => ({ ...entry, id }));
}

/** How many visible surfaces should have a picture, and how many got one. A failed picture is silent. */
export function countTextures(scene: Object3D) {
  let expected = 0;
  let loaded = 0;
  scene.traverseVisible((object) => {
    if (!isMesh(object) || !object.geometry.attributes.uv) return;
    for (const material of [object.material].flat()) {
      expected += 1;
      if ('map' in material && material.map) loaded += 1;
    }
  });
  return { expected, loaded };
}

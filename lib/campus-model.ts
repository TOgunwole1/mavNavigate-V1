import {
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';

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

/** Never use `instanceof` here: on phones, the model comes from another copy of three.js. */
export const isMesh = (object: Object3D): object is Mesh => (object as Mesh).isMesh === true;

/** Gets the loaded model ready to draw. Safe to run twice on the same model. */
export function prepareCampus(scene: Object3D, groundColors: Record<string, string> = {}) {
  drawFlat(scene, false);

  // The model's own labels lie flat and read upside down from the south.
  const labels = scene.getObjectByName('Labels');
  if (labels) labels.visible = false;

  GROUND_ORDER.forEach((name, index) => {
    const mesh = scene.getObjectByName(name);
    if (!mesh || !isMesh(mesh)) return;
    mesh.renderOrder = index - GROUND_ORDER.length;
    for (const material of [mesh.material].flat() as MeshStandardMaterial[]) {
      material.depthWrite = false;
      if (groundColors[name]) {
        material.map = null;
        material.color.set(groundColors[name]);
        material.needsUpdate = true;
      }
    }
  });

  // Nothing in the model moves.
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    object.matrixAutoUpdate = false;
  });
}

export type FlatColors = { ground: Record<string, string>; buildings: string; shadows: string };

const SHADOWS = 'Flat_Shadows';
/** How far a shadow reaches east and north of its building, in model units. */
const SHADOW = 0.02;
const solidMaterials = new WeakMap<Mesh, Material | Material[]>();

/** Restyles the same model for the 2D map: plain colors, soft shadows and no trees. */
export function drawFlat(scene: Object3D, colors: FlatColors | false) {
  const trees = scene.getObjectByName('Trees');
  if (trees) trees.visible = !colors;

  const shadows = scene.getObjectByName(SHADOWS);
  if (shadows) shadows.visible = Boolean(colors);
  else if (colors) scene.add(flatShadows(scene, colors.shadows));

  const paint = (mesh: Mesh, material: () => MeshBasicMaterial) => {
    const solid = solidMaterials.get(mesh);
    if (colors && !solid) {
      solidMaterials.set(mesh, mesh.material);
      mesh.material = material();
    } else if (!colors && solid) {
      for (const flat of [mesh.material].flat()) flat.dispose();
      mesh.material = solid;
      solidMaterials.delete(mesh);
    }
  };
  for (const name of GROUND_ORDER) {
    const mesh = scene.getObjectByName(name);
    if (!mesh || !isMesh(mesh)) continue;
    const color = (colors && colors.ground[name]) || 'white';
    paint(mesh, () => new MeshBasicMaterial({ color, depthWrite: false }));
  }
  scene.getObjectByName('Buildings')?.traverse((object) => {
    if (!isMesh(object)) return;
    paint(object, () => new MeshBasicMaterial({ color: (colors && colors.buildings) || 'white' }));
  });
}

/** Copies of the buildings, drawn after the ground and under the buildings themselves. */
function flatShadows(scene: Object3D, color: string) {
  const group = new Group();
  group.name = SHADOWS;
  const material = new MeshBasicMaterial({ color, depthWrite: false });
  const aside = new Matrix4().makeTranslation(-SHADOW, 0, SHADOW);
  scene.getObjectByName('Buildings')?.traverse((object) => {
    if (!isMesh(object)) return;
    const shadow = new Mesh(object.geometry, material);
    shadow.renderOrder = -0.5;
    shadow.matrixAutoUpdate = false;
    shadow.matrix.multiplyMatrices(aside, object.matrixWorld);
    group.add(shadow);
  });
  group.updateMatrixWorld(true);
  return group;
}

export function readBuildings(scene: Object3D): Building[] {
  const table = scene.getObjectByName('Buildings')?.userData.buildings;
  if (!Array.isArray(table)) return [];
  return table.map((entry, id) => ({ ...entry, id }));
}

/** How many building surfaces should have a picture, and how many got one. A failed picture is silent. */
export function countTextures(scene: Object3D) {
  let expected = 0;
  let loaded = 0;
  scene.getObjectByName('Buildings')?.traverse((object) => {
    if (!isMesh(object) || !object.geometry.attributes.uv) return;
    for (const material of [object.material].flat()) {
      expected += 1;
      if ('map' in material && material.map) loaded += 1;
    }
  });
  return { expected, loaded };
}

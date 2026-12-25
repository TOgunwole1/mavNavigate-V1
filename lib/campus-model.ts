import {
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MinEquation,
  OneFactor,
  RepeatWrapping,
  type LineSegments,
  type Material,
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
  'City_Green',
  'City_Water',
  'City_Rail',
  'City_Streets',
  'City_Roads',
  'Water',
  'Parking_Lots',
  'Streets',
  'Lawns_Curbs',
  'Athletic_Fields_Curbs',
  'Walkways',
  'Lawns',
  'Athletic_Fields',
];

export type SolidColors = {
  ground: Record<string, string>;
  city: string;
  walls: { tan: string; red: string; glass: string };
  windows: { plain: string; glass: string };
  roofs: string;
  roofEdges: string;
  trees: string;
  shadows: string;
};
export type FlatColors = {
  ground: Record<string, string>;
  city: string;
  buildings: string;
  shadows: string;
};

/** Never use `instanceof` here: on phones, the model comes from another copy of three.js. */
export const isMesh = (object: Object3D): object is Mesh => (object as Mesh).isMesh === true;

function eachMesh(scene: Object3D, group: string, use: (mesh: Mesh) => void) {
  scene.getObjectByName(group)?.traverse((object) => {
    if (isMesh(object)) use(object);
  });
}

function eachGround(scene: Object3D, use: (mesh: Mesh, name: string, order: number) => void) {
  GROUND_ORDER.forEach((name, order) => {
    const mesh = scene.getObjectByName(name);
    if (mesh && isMesh(mesh)) use(mesh, name, order);
  });
}

const PREPARED = 'prepared';

/** Gets the loaded model ready to draw. Safe to run twice on the same model. */
export function prepareCampus(scene: Object3D, colors: SolidColors) {
  drawFlat(scene, false);
  setRise(scene, 1);
  if (scene.userData[PREPARED]) return;
  scene.userData[PREPARED] = true;

  eachGround(scene, (mesh, name, order) => {
    mesh.renderOrder = order - GROUND_ORDER.length - 1;
    mesh.material = new MeshBasicMaterial({
      color: colors.ground[name] ?? 'white',
      depthWrite: false,
      side: DoubleSide,
    });
  });
  const city = new MeshBasicMaterial({ color: colors.city, vertexColors: true, side: DoubleSide });
  eachMesh(scene, 'City_Buildings', (mesh) => {
    mesh.material = city;
  });
  const trees = new MeshLambertMaterial({ color: colors.trees, vertexColors: true });
  eachMesh(scene, 'Trees', (mesh) => {
    mesh.material = trees;
  });

  const windows = {
    plain: windowTexture(colors.windows.plain, { across: [16, 48], up: [32, 94] }),
    glass: windowTexture(colors.windows.glass, { across: [4, 60], up: [14, 114] }),
  };
  eachMesh(scene, 'Buildings', (mesh) => {
    if (mesh.name === 'Buildings_Roofs') {
      mesh.material = new MeshLambertMaterial({ color: colors.roofs });
      return;
    }
    const kind = /glass/.test(mesh.name) ? 'glass' : /red/.test(mesh.name) ? 'red' : 'tan';
    mesh.material = new MeshLambertMaterial({
      color: colors.walls[kind],
      map: kind === 'glass' ? windows.glass : windows.plain,
      vertexColors: true,
    });
  });
  const edges = scene.getObjectByName('Roof_Edges') as LineSegments | undefined;
  if (edges) edges.material = new LineBasicMaterial({ color: colors.roofEdges });

  // Nothing in the model moves.
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    object.matrixAutoUpdate = false;
  });
  scene.add(copies(scene, SOLID_SHADOWS, solidShadow(colors.shadows), LYING_DOWN));
}

/** One window on a white wall, 64 by 128, which repeats twice for each unit of the model's own mapping. */
function windowTexture(color: string, { across, up }: { across: number[]; up: number[] }) {
  const [width, height] = [64, 128];
  const { r, g, b } = new Color(color);
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let y = up[0]; y < up[1]; y++)
    for (let x = across[0]; x < across[1]; x++)
      data.set([r * 255, g * 255, b * 255], (y * width + x) * 4);
  const texture = new DataTexture(data, width, height);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.magFilter = LinearFilter;
  // Smaller copies for far away, or the windows would flicker while the map moves.
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const SOLID_SHADOWS = 'Solid_Shadows';
const FLAT_SHADOWS = 'Flat_Shadows';
/** Presses a building onto the ground, away from the sun. */
const LYING_DOWN = new Matrix4().set(1, -1.15, 0, 0, 0, 0, 0, 0.0005, 0, 0.9, 1, 0, 0, 0, 0, 1);
/** How far a 2D shadow reaches east and north of its building, in model units. */
const ASIDE = new Matrix4().makeTranslation(-0.02, 0, 0.02);

/** Keeps the darker of the ground and the shadow, so shadows that overlap don't get darker still. */
const solidShadow = (color: string) =>
  new MeshBasicMaterial({
    color,
    blending: CustomBlending,
    blendEquation: MinEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  });

/** Copies of the buildings, drawn after the ground and under the buildings themselves. */
function copies(scene: Object3D, name: string, material: Material, matrix: Matrix4) {
  const group = new Group();
  group.name = name;
  eachMesh(scene, 'Buildings', (mesh) => {
    const shadow = new Mesh(mesh.geometry, material);
    shadow.renderOrder = -0.5;
    shadow.frustumCulled = false;
    shadow.matrixAutoUpdate = false;
    shadow.matrix.multiplyMatrices(matrix, mesh.matrixWorld);
    group.add(shadow);
  });
  group.updateMatrixWorld(true);
  return group;
}

const show = (scene: Object3D, name: string, visible: boolean) => {
  const object = scene.getObjectByName(name);
  if (object) object.visible = visible;
};

/** How much of their height the buildings have, from 0 to 1, for the map's opening. */
export function setRise(scene: Object3D, rise: number) {
  for (const name of ['Buildings', 'Roof_Edges_Group', 'City_Buildings']) {
    const group = scene.getObjectByName(name);
    if (!group) continue;
    group.scale.y = Math.max(0.01, rise);
    group.updateMatrix();
    group.updateMatrixWorld(true);
  }
  const flat = scene.getObjectByName(FLAT_SHADOWS)?.visible;
  show(scene, SOLID_SHADOWS, !flat && rise > 0.95);
}

const solidMaterials = new WeakMap<Mesh, Material | Material[]>();

/** Restyles the same model for the 2D map: plain colors, soft shadows and no trees. */
export function drawFlat(scene: Object3D, colors: FlatColors | false) {
  for (const name of ['Trees', 'Roof_Edges_Group', SOLID_SHADOWS]) show(scene, name, !colors);
  if (colors && !scene.getObjectByName(FLAT_SHADOWS)) {
    const material = new MeshBasicMaterial({ color: colors.shadows, depthWrite: false });
    scene.add(copies(scene, FLAT_SHADOWS, material, ASIDE));
  }
  show(scene, FLAT_SHADOWS, Boolean(colors));

  const paint = (mesh: Mesh, color: string, ground = false) => {
    const solid = solidMaterials.get(mesh);
    if (colors && !solid) {
      solidMaterials.set(mesh, mesh.material);
      mesh.material = new MeshBasicMaterial({ color, depthWrite: !ground, side: DoubleSide });
    } else if (!colors && solid) {
      for (const flat of [mesh.material].flat()) flat.dispose();
      mesh.material = solid;
      solidMaterials.delete(mesh);
    }
  };
  eachGround(scene, (mesh, name) => paint(mesh, (colors && colors.ground[name]) || 'white', true));
  eachMesh(scene, 'City_Buildings', (mesh) => paint(mesh, (colors && colors.city) || 'white'));
  eachMesh(scene, 'Buildings', (mesh) => paint(mesh, (colors && colors.buildings) || 'white'));
}

export function readBuildings(scene: Object3D): Building[] {
  const table = scene.getObjectByName('Buildings')?.userData.buildings;
  if (!Array.isArray(table)) return [];
  return table.map((entry, id) => ({ ...entry, id }));
}

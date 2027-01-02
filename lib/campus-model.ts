import {
  BufferGeometry,
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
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
  /** Some windows are lit, or none. */
  lamps: { bright: string; dim: string; strength: number } | null;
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
  if (!scene.userData[PREPARED]) {
    scene.userData[PREPARED] = true;
    build(scene, colors);
  }
  paintCampus(scene, colors);
}

/** Gives every part its material, whose colors `paintCampus` sets. */
function build(scene: Object3D, colors: SolidColors) {

  eachGround(scene, (mesh, _name, order) => {
    mesh.renderOrder = order - GROUND_ORDER.length - 1;
    mesh.material = new MeshBasicMaterial({
      depthWrite: false,
      side: DoubleSide,
    });
  });
  const city = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  eachMesh(scene, 'City_Buildings', (mesh) => {
    mesh.material = city;
  });
  const trees = new MeshLambertMaterial({ vertexColors: true });
  eachMesh(scene, 'Trees', (mesh) => {
    mesh.material = trees;
  });

  const windows = {
    plain: windowTexture(colors.windows.plain, WINDOWS.plain),
    glass: windowTexture(colors.windows.glass, WINDOWS.glass),
  };
  eachMesh(scene, 'Buildings', (mesh) => {
    if (mesh.name === 'Buildings_Roofs') {
      mesh.material = new MeshLambertMaterial();
      return;
    }
    mesh.material = new MeshLambertMaterial({
      map: wallKind(mesh) === 'glass' ? windows.glass : windows.plain,
      vertexColors: true,
    });
  });
  const edges = scene.getObjectByName('Roof_Edges') as LineSegments | undefined;
  if (edges) edges.material = new LineBasicMaterial();

  // Nothing in the model moves.
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    object.matrixAutoUpdate = false;
  });
  scene.add(copies(scene, SOLID_SHADOWS, solidShadow(), LYING_DOWN));
}

const wallKind = ({ name }: Mesh) =>
  /glass/.test(name) ? 'glass' : /red/.test(name) ? 'red' : 'tan';

/** Changes the 3D map's colors, such as between day and night. The model must not be in its 2D style. */
export function paintCampus(scene: Object3D, colors: SolidColors) {
  const tint = (mesh: Object3D | undefined, color: string) =>
    ((mesh as Mesh | undefined)?.material as MeshBasicMaterial | undefined)?.color.set(color);
  eachGround(scene, (mesh, name) => tint(mesh, colors.ground[name] ?? 'white'));
  eachMesh(scene, 'City_Buildings', (mesh) => tint(mesh, colors.city));
  eachMesh(scene, 'Trees', (mesh) => tint(mesh, colors.trees));
  eachMesh(scene, SOLID_SHADOWS, (mesh) => tint(mesh, colors.shadows));
  tint(scene.getObjectByName('Roof_Edges'), colors.roofEdges);

  const { lamps } = colors;
  if (lamps) scene.userData[LAMPS] ??= lampTextures(lamps);
  eachMesh(scene, 'Buildings', (mesh) => {
    if (mesh.name === 'Buildings_Roofs') return tint(mesh, colors.roofs);
    const kind = wallKind(mesh);
    tint(mesh, colors.walls[kind]);
    const material = mesh.material as MeshLambertMaterial;
    material.emissiveMap = lamps ? scene.userData[LAMPS][kind === 'glass' ? 'glass' : 'plain'] : null;
    material.emissive.set(lamps ? 'white' : 'black');
    material.emissiveIntensity = lamps?.strength ?? 1;
    material.needsUpdate = true;
  });
}

const LAMPS = 'lamps';
/** The part of a wall that each window covers, across and up, out of 64 by 128. */
const WINDOWS = {
  plain: { across: [16, 48], up: [32, 94] },
  glass: { across: [4, 60], up: [14, 114] },
};

/** About half the windows lit, eight across and four up before they repeat. */
function lampTextures({ bright, dim }: { bright: string; dim: string }) {
  const make = ({ across, up }: { across: number[]; up: number[] }) => {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    // The same "random" windows every time.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let row = 0; row < 4; row++)
      for (let column = 0; column < 8; column++) {
        const luck = random();
        if (luck < 0.52) continue;
        const { r, g, b } = new Color(luck > 0.8 ? bright : dim);
        for (let y = row * 64 + up[0] / 2; y < row * 64 + up[1] / 2; y++)
          for (let x = column * 32 + across[0] / 2; x < column * 32 + across[1] / 2; x++)
            data.set([r * 255, g * 255, b * 255], (y * size + x) * 4);
      }
    const texture = repeating(data, size, size);
    texture.repeat.set(0.25, 0.25);
    return texture;
  };
  return { plain: make(WINDOWS.plain), glass: make(WINDOWS.glass) };
}

/** One window on a white wall, 64 by 128, which repeats twice for each unit of the model's own mapping. */
function windowTexture(color: string, { across, up }: { across: number[]; up: number[] }) {
  const [width, height] = [64, 128];
  const { r, g, b } = new Color(color);
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let y = up[0]; y < up[1]; y++)
    for (let x = across[0]; x < across[1]; x++)
      data.set([r * 255, g * 255, b * 255], (y * width + x) * 4);
  const texture = repeating(data, width, height);
  texture.repeat.set(2, 1);
  return texture;
}

function repeating(data: Uint8Array<ArrayBuffer>, width: number, height: number) {
  const texture = new DataTexture(data, width, height);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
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
const solidShadow = () =>
  new MeshBasicMaterial({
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
  for (const name of ['Buildings', 'Roof_Edges_Group', 'City_Buildings', PAINTED]) {
    const group = scene.getObjectByName(name);
    if (!group) continue;
    group.scale.y = Math.max(0.01, rise);
    group.updateMatrix();
    group.updateMatrixWorld(true);
  }
  const flat = scene.getObjectByName(FLAT_SHADOWS)?.visible;
  show(scene, SOLID_SHADOWS, !flat && rise > 0.95);
}

const PAINTED = 'Painted_Buildings';

/**
 * Gives some buildings a color of their own, by id: `walls`, and lighter `roofs`. The model has all its
 * buildings in a few meshes, so these are copies, drawn right over them. An empty map takes them away.
 */
export function paintBuildings(scene: Object3D, colors: ReadonlyMap<number, { walls: string; roofs: string }>, flat: boolean) {
  const old = scene.getObjectByName(PAINTED);
  if (old) {
    eachMesh(scene, PAINTED, (mesh) => {
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
    });
    old.removeFromParent();
  }
  if (colors.size === 0) return;

  const buildings = scene.getObjectByName('Buildings');
  if (!buildings) return;
  // The copies need the places of buildings at their full height.
  const rise = buildings.scale.y;
  setRise(scene, 1);
  const group = new Group();
  group.name = PAINTED;
  eachMesh(scene, 'Buildings', (mesh) => {
    const roofs = mesh.name === 'Buildings_Roofs';
    // The 2D map looks the same from every side, and the 3D one keeps its windows and darker wall feet.
    const { map } = (solidMaterials.get(mesh) ?? mesh.material) as MeshLambertMaterial;
    for (const [id, color] of colors) {
      const geometry = partOf(mesh.geometry, id);
      if (!geometry) continue;
      const look = {
        color: color[roofs ? 'roofs' : 'walls'],
        // In front of the building it covers, which is in the very same place.
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      };
      const part = new Mesh(
        geometry,
        flat
          ? new MeshBasicMaterial({ ...look, side: DoubleSide })
          : new MeshLambertMaterial({ ...look, map: roofs ? null : map, vertexColors: 'color' in geometry.attributes })
      );
      part.matrixAutoUpdate = false;
      part.matrix.copy(mesh.matrixWorld);
      group.add(part);
    }
  });
  scene.add(group);
  setRise(scene, rise);
}

/** The triangles of one building, with points of their own, so that letting go of them can't harm the model. */
function partOf({ index, attributes }: BufferGeometry, id: number) {
  const corners: number[] = [];
  const count = index?.count ?? attributes.position.count;
  for (let i = 0; i < count; i += 3) {
    const three = [i, i + 1, i + 2].map((at) => (index ? index.getX(at) : at));
    if (Math.round(attributes._building_id.getX(three[0])) === id) corners.push(...three);
  }
  if (corners.length === 0) return null;
  const part = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
    const from = attributes[name];
    if (!from) continue;
    const values = corners.flatMap((corner) =>
      [from.getX(corner), from.getY(corner), size === 3 ? from.getZ(corner) : 0].slice(0, size)
    );
    part.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  return part;
}

const mix = (color: string, into: string, share: number) => `#${new Color(color).lerp(new Color(into), share).getHexString()}`;
const mixAll = (colors: Record<string, string>, into: string, share: number) =>
  Object.fromEntries(Object.entries(colors).map(([name, color]) => [name, mix(color, into, share)]));

export type Fade = { buildings: number; ground: number };

/** The same 3D look, paler, so that painted buildings stand out. `into` is the color it fades to. */
export function fadeSolid<T extends SolidColors>(colors: T, into: string, { buildings, ground }: Fade): T {
  return {
    ...colors,
    ground: mixAll(colors.ground, into, ground),
    walls: mixAll(colors.walls, into, buildings),
    roofs: mix(colors.roofs, into, ground),
    trees: mix(colors.trees, into, ground),
    shadows: mix(colors.shadows, into, ground),
    lamps: colors.lamps && { ...colors.lamps, strength: colors.lamps.strength * (1 - buildings) },
  };
}

/** The same for the 2D look. */
export const fadeFlat = <T extends FlatColors>(colors: T, into: string, { buildings, ground }: Fade): T => ({
  ...colors,
  ground: mixAll(colors.ground, into, ground),
  buildings: mix(colors.buildings, into, buildings),
  shadows: mix(colors.shadows, into, ground),
});

/** A roof's color: its walls', but lighter. */
export const lighter = (color: string, share: number) => mix(color, '#FFFFFF', share);

const solidMaterials = new WeakMap<Mesh, Material | Material[]>();

/** Restyles the same model for the 2D map: plain colors, soft shadows and no trees. */
export function drawFlat(scene: Object3D, colors: FlatColors | false) {
  for (const name of ['Trees', 'Roof_Edges_Group', SOLID_SHADOWS]) show(scene, name, !colors);
  if (colors && !scene.getObjectByName(FLAT_SHADOWS)) {
    const material = new MeshBasicMaterial({ color: colors.shadows, depthWrite: false });
    scene.add(copies(scene, FLAT_SHADOWS, material, ASIDE));
  }
  if (colors)
    eachMesh(scene, FLAT_SHADOWS, (mesh) => (mesh.material as MeshBasicMaterial).color.set(colors.shadows));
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

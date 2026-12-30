// Builds assets/models/uta_campus.glb: the campus model, the real city around it, and everything the
// phone would otherwise work out while loading (roof edges, darker wall bases). Photos are left out.
//
// node --import ./tests/register.mjs scripts/campus-scene.mjs <uta_campus_mobile_plain.glb> <buildings.json> <lines.json>
// then: node scripts/building-table.mjs
//
// The two JSON files are Overpass replies (`out geom`) for the area around campus: every way and relation
// with `building`, and roads, railways, water, parks and `landuse=construction`. campus-shapes.mjs gives
// the campus buildings their outlines from the first one. City data © OpenStreetMap contributors, ODbL.
import { readFileSync, writeFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, EdgesGeometry, ShapeUtils, Vector2 } from 'three';

import { METERS_PER_UNIT, toGround } from '../lib/campus-coordinates.ts';
import { matchShapes, outlineOf, overlap, squaresIn } from './campus-shapes.mjs';

const [modelPath, buildingsPath, linesPath] = process.argv.slice(2);
if (!linesPath) throw new Error('Give the plain model and the two Overpass files.');

/** Buildings are drawn taller than they are, so they read well from above. */
const TALLER = 1.3;
const HEIGHT_METERS_PER_UNIT = 225;
/** The campus model's ground, and how far the city reaches past it, in model units. */
const CAMPUS = { east: -3.48, west: 8.43, south: -4.89, north: 3.88 };
const CITY_REACH = 5;
/** Past this far from campus, small houses are left out: the haze hides them. */
const SMALL_REACH = 1.6;
const TILE = 4;

// Reading the model

const file = readFileSync(modelPath);
const jsonLength = file.readUInt32LE(12);
const source = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
const readers = {
  5121: ['readUInt8', 1, 255],
  5122: ['readInt16LE', 2, 32767],
  5123: ['readUInt16LE', 2, 65535],
  5125: ['readUInt32LE', 4, 1],
  5126: ['readFloatLE', 4, 1],
};

/** An accessor's numbers, with normalized ones turned back into fractions. */
function read(index) {
  const { bufferView, byteOffset = 0, componentType, count, normalized, type } = source.accessors[index];
  const view = source.bufferViews[bufferView];
  const [method, bytes, most] = readers[componentType];
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
  const start = 28 + jsonLength + (view.byteOffset ?? 0) + byteOffset;
  const stride = view.byteStride ?? size * bytes;
  const values = [];
  for (let i = 0; i < count; i++)
    for (let n = 0; n < size; n++)
      values.push(file[method](start + i * stride + n * bytes) / (normalized ? most : 1));
  return values;
}

const meshes = new Map(
  source.nodes
    .filter((node) => node.mesh !== undefined)
    .map((node) => [node.name, { node, primitive: source.meshes[node.mesh].primitives[0] }])
);

// Writing the scene

const out = {
  asset: { version: '2.0', generator: 'campus-scene.mjs', copyright: '© OpenStreetMap contributors (ODbL)' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'Campus', children: [] }],
  meshes: [],
  accessors: [],
  bufferViews: [],
};
const chunks = [];
let length = 0;

function accessor(data, size, { stride = size, normalized = false, target = 34962, bounds = false } = {}) {
  const count = data.length / size;
  const padded = stride === size ? data : new data.constructor(count * stride);
  if (padded !== data)
    for (let i = 0; i < count; i++) for (let n = 0; n < size; n++) padded[i * stride + n] = data[i * size + n];
  const bytes = Buffer.from(padded.buffer);
  const view = { buffer: 0, byteOffset: length, byteLength: bytes.length, target };
  if (stride !== size) view.byteStride = stride * data.BYTES_PER_ELEMENT;
  const type = ['SCALAR', 'VEC2', 'VEC3', 'VEC4'][size - 1];
  const componentType = { Int8Array: 5120, Uint8Array: 5121, Int16Array: 5122, Uint16Array: 5123, Uint32Array: 5125, Float32Array: 5126 }[data.constructor.name];
  const entry = { bufferView: out.bufferViews.push(view) - 1, componentType, count, type, normalized };
  if (bounds) {
    const axis = (n) => data.filter((_, i) => i % size === n);
    entry.min = [0, 1, 2].map((n) => axis(n).reduce((a, b) => Math.min(a, b)));
    entry.max = [0, 1, 2].map((n) => axis(n).reduce((a, b) => Math.max(a, b)));
  }
  const gap = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(gap));
  length += bytes.length + gap;
  return out.accessors.push(entry) - 1;
}

const whole = (values, most, Type) => Type.from(values, (value) => Math.round(value * most));

/** `position` is in fractions of `scale`, moved by `translation`, as in the campus model. */
function mesh(parent, name, { position, index, normal, uv, id, color, scale, translation, mode = 4 }) {
  const attributes = {
    POSITION: accessor(whole(position, 32767, Int16Array), 3, { stride: 4, normalized: true, bounds: true }),
  };
  if (normal) attributes.NORMAL = accessor(whole(normal, 127, Int8Array), 3, { stride: 4, normalized: true });
  if (uv) attributes.TEXCOORD_0 = accessor(Float32Array.from(uv), 2);
  if (id) attributes._BUILDING_ID = accessor(Float32Array.from(id), 1);
  if (color) attributes.COLOR_0 = accessor(whole(color, 255, Uint8Array), 4, { normalized: true });
  const primitive = { attributes, mode };
  if (index) {
    const Type = position.length / 3 > 65535 ? Uint32Array : Uint16Array;
    primitive.indices = accessor(Type.from(index), 1, { target: 34963 });
  }
  const node = { name, mesh: out.meshes.push({ name, primitives: [primitive] }) - 1, scale, translation };
  out.nodes[parent].children.push(out.nodes.push(node) - 1);
}

/** The same, for points in model units. */
function meshAt(parent, name, points, rest) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  points.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  const translation = low.map((value, n) => (value + high[n]) / 2);
  const scale = Math.max(...low.map((value, n) => (high[n] - value) / 2));
  const position = points.map((value, i) => (value - translation[i % 3]) / scale);
  mesh(parent, name, { ...rest, position, translation, scale: [scale, scale, scale] });
}

function group(name, extras) {
  const index = out.nodes.push({ name, children: [], ...(extras && { extras }) }) - 1;
  out.nodes[0].children.push(index);
  return index;
}

/** Flat colors need no normals, so points that only differed by them become one. */
function weld(position, index) {
  const seen = new Map();
  const kept = [];
  const moved = index.map((i) => {
    const key = position.slice(i * 3, i * 3 + 3).join();
    if (!seen.has(key)) {
      seen.set(key, kept.length / 3);
      kept.push(...position.slice(i * 3, i * 3 + 3));
    }
    return seen.get(key);
  });
  return { position: kept, index: moved };
}

const taller = ({ scale = [1, 1, 1], translation = [0, 0, 0] }) => ({
  scale: [scale[0], scale[1] * TALLER, scale[2]],
  translation: [translation[0], translation[1] * TALLER, translation[2]],
});

// The campus

const ground = group('Ground');
meshAt(ground, 'Ground_Base', [-60, 0, -60, 60, 0, -60, 60, 0, 60, -60, 0, 60], { index: [0, 2, 1, 0, 3, 2] });
for (const name of ['Water', 'Parking_Lots', 'Streets', 'Lawns_Curbs', 'Athletic_Fields_Curbs', 'Walkways', 'Lawns', 'Athletic_Fields']) {
  const { node, primitive } = meshes.get(name);
  const flat = weld(read(primitive.attributes.POSITION), read(primitive.indices));
  mesh(ground, name, { ...flat, scale: node.scale, translation: node.translation });
}

const trees = group('Trees');
for (const name of ['Tree_Crowns', 'Tree_Trunks']) {
  const { node, primitive } = meshes.get(name);
  mesh(trees, name, {
    position: read(primitive.attributes.POSITION),
    normal: read(primitive.attributes.NORMAL),
    color: read(primitive.attributes.COLOR_0),
    index: primitive.indices === undefined ? undefined : read(primitive.indices),
    scale: node.scale,
    translation: node.translation,
  });
}

const table = source.nodes.find((node) => node.name === 'Buildings').extras.buildings;
/** The model's walls and roofs in model units, with buildings at their drawn height. */
const parts = [...meshes].filter(([name]) => name.startsWith('Buildings_')).map(([name, { node, primitive }]) => {
  const { attributes } = primitive;
  const { scale, translation } = taller(node);
  return {
    name,
    position: read(attributes.POSITION).map((value, i) => value * scale[i % 3] + translation[i % 3]),
    normal: read(attributes.NORMAL),
    uv: attributes.TEXCOORD_0 === undefined ? undefined : read(attributes.TEXCOORD_0),
    id: read(attributes._BUILDING_ID).map(Math.round),
    index: read(primitive.indices),
  };
});
const ROOFS = 'Buildings_Roofs';
const footprints = table.map(() => new Set());
/** Which kind of wall each building has most of. */
const walls = table.map(() => new Map());
for (const { name, position, id, index } of parts)
  for (let i = 0; i < index.length; i += 3) {
    const ring = index.slice(i, i + 3).map((n) => [position[n * 3], position[n * 3 + 2]]);
    squaresIn([ring]).forEach((square) => footprints[id[index[i]]].add(square));
    if (name !== ROOFS) walls[id[index[i]]].set(name, (walls[id[index[i]]].get(name) ?? 0) + 1);
  }
const outlines = JSON.parse(readFileSync(buildingsPath)).elements.map(outlineOf);
const campus = matchShapes(table, footprints, outlines);

const FOOT = 0.74;
/** The model's windows repeat this often along a wall, and once a floor. */
const WINDOWS_PER_UNIT = 56.25;
const built = new Map(parts.map(({ name }) => [name, { position: [], normal: [], uv: [], id: [], color: [], index: [] }]));
function point(part, at, normal, uv, id, gray) {
  part.position.push(...at);
  part.normal.push(...normal);
  part.uv.push(...uv);
  part.color.push(gray, gray, gray, 1);
  return part.id.push(id) - 1;
}
/** Kept shapes of buildings with no name. The city draws them. */
const nameless = [];
for (const { name, position, normal, uv, id, index } of parts) {
  const part = built.get(name);
  const moved = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const old = id[index[i]];
    if (!campus.keeps.has(old)) continue;
    const corners = index.slice(i, i + 3);
    if (campus.now[old] === null) {
      nameless.push({ roof: name === ROOFS, corners: corners.map((n) => position.slice(n * 3, n * 3 + 3)) });
      continue;
    }
    for (const n of corners) {
      if (!moved.has(n)) {
        const at = position.slice(n * 3, n * 3 + 3);
        moved.set(n, point(part, at, normal.slice(n * 3, n * 3 + 3), uv?.slice(n * 2, n * 2 + 2) ?? [0, 0], campus.now[old], at[1] < 0.0005 ? FOOT : 1));
      }
      part.index.push(moved.get(n));
    }
  }
}
/** Rings that turn the right way for walls and roofs: the outer one, then the holes. */
function turned({ outer, holes }) {
  const turn = (ring, sign) => {
    const corners = simplify(ring.map(([x, z]) => ({ x, z }))).map(({ x, z }) => new Vector2(x, z));
    return Math.sign(ShapeUtils.area(corners)) === sign ? corners : corners.reverse();
  };
  return [turn(outer, 1), ...holes.map((hole) => turn(hole, -1))];
}
for (const { id, like, floors, height_m, ...shape } of campus.shapes) {
  const top = (height_m / HEIGHT_METERS_PER_UNIT) * TALLER;
  const kind = like === null ? (campus.list[id].type === 'garage' ? 'Buildings_Walls_fac_garage' : 'Buildings_Walls_fac_plain') : [...walls[like]].sort((a, b) => b[1] - a[1])[0][0];
  const roof = built.get(ROOFS);
  const wall = built.get(kind);
  const rings = turned(shape);
  const first = roof.id.length;
  for (const { x, y } of rings.flat()) point(roof, [x, top, y], [0, 1, 0], [0, 0], id, 1);
  for (const [a, b, c] of ShapeUtils.triangulateShape(rings[0], rings.slice(1))) roof.index.push(first + a, first + c, first + b);
  for (const ring of rings) {
    let along = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const span = a.distanceTo(b);
      if (span === 0) return;
      const out = [(b.y - a.y) / span, 0, -(b.x - a.x) / span];
      const [from, to] = [along * WINDOWS_PER_UNIT, (along + span) * WINDOWS_PER_UNIT];
      along += span;
      const [p, q, r, s] = [[a, 0, from], [b, 0, to], [b, 1, to], [a, 1, from]].map(([{ x, y }, up, u]) =>
        point(wall, [x, up * top, y], out, [u, up * (floors + 0.24)], id, up ? 1 : FOOT)
      );
      wall.index.push(p, r, q, p, s, r);
    });
  }
}

const raise = ([x, y, z]) => [x, +(y * TALLER).toFixed(5), z];
const buildings = group('Buildings', {
  buildings: campus.list.map((entry) => ({ ...entry, center: raise(entry.center), label_point: raise(entry.label_point) })),
});
for (const [name, { position, uv, color, ...rest }] of built)
  meshAt(buildings, name, position, name === ROOFS ? rest : { ...rest, uv, color });
{
  const { position, index } = built.get(ROOFS);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  geometry.setIndex(index);
  meshAt(group('Roof_Edges_Group'), 'Roof_Edges', [...new EdgesGeometry(geometry, 25).attributes.position.array], { mode: 1 });
}

// The city around it

const near = ({ x, z }, reach) =>
  x > CAMPUS.east - reach && x < CAMPUS.west + reach && z > CAMPUS.south - reach && z < CAMPUS.north + reach;
/** Well inside the campus ground, where the model has its own streets. */
const inside = (point) => near(point, -0.28);

/** Leaves out corners that barely change the shape. */
function simplify(ring) {
  const kept = ring.filter((b, i) => {
    const a = ring.at(i - 1);
    const c = ring[(i + 1) % ring.length];
    const off = Math.abs((c.x - a.x) * (b.z - a.z) - (b.x - a.x) * (c.z - a.z));
    return off / Math.max(Math.hypot(c.x - a.x, c.z - a.z), 1e-9) > 0.5 / METERS_PER_UNIT;
  });
  return kept.length >= 3 ? kept : ring;
}

const taken = new Set(campus.covered.flatMap((squares) => [...squares]));
/** Part of a named campus building already. */
const onCampus = (shape) => {
  const squares = squaresIn([shape.outer, ...shape.holes]);
  return overlap(squares, taken) > 0.1 * squares.size;
};

const tiles = new Map();
let cityBuildings = 0;
function tileAt({ x, z }) {
  const key = `${Math.floor(x / TILE)}_${Math.floor(z / TILE)}`;
  if (!tiles.has(key)) tiles.set(key, { points: [], color: [], index: [] });
  return tiles.get(key);
}
const cityShapes = outlines.flatMap((outline) => (campus.used.has(outline) ? [] : outline.shapes.map((shape) => ({ ...shape, tags: outline.tags }))));
for (const { tags, ...shape } of cityShapes) {
  const middle = {
    x: shape.outer.reduce((sum, [x]) => sum + x, 0) / shape.outer.length,
    z: shape.outer.reduce((sum, [, z]) => sum + z, 0) / shape.outer.length,
  };
  if (!near(middle, CITY_REACH) || onCampus(shape)) continue;
  const rings = turned(shape);
  const area = Math.abs(rings.reduce((sum, ring) => sum + ShapeUtils.area(ring), 0)) * METERS_PER_UNIT ** 2;
  if (area < (near(middle, SMALL_REACH) ? 40 : 260)) continue;

  const meters = parseFloat(tags.height) || Number(tags['building:levels'] ?? 0) * 3.3 || (area > 1500 ? 8 : 4.5);
  const height = meters / HEIGHT_METERS_PER_UNIT;
  const { points, color, index } = tileAt(middle);
  const corners = rings.flat();
  const first = points.length / 3;
  const n = corners.length;
  // Three rings: the roof, then the top and the darker foot of the walls.
  for (const [y, gray] of [[height, 1], [height, 0.95], [0, 0.87]])
    for (const corner of corners) {
      points.push(corner.x, y, corner.y);
      color.push(gray, gray, gray, 1);
    }
  for (const [a, b, c] of ShapeUtils.triangulateShape(rings[0], rings.slice(1))) index.push(first + a, first + c, first + b);
  let start = first + n;
  for (const ring of rings) {
    ring.forEach((_, i) => {
      const [top, nextTop] = [start + i, start + ((i + 1) % ring.length)];
      index.push(top, nextTop, top + n, nextTop, nextTop + n, top + n);
    });
    start += ring.length;
  }
  cityBuildings += 1;
}
for (const { roof, corners } of nameless) {
  const { points, color, index } = tileAt({ x: corners[0][0], z: corners[0][2] });
  for (const [x, y, z] of corners) {
    const gray = roof ? 1 : y > 0.0005 ? 0.95 : 0.87;
    index.push(points.push(x, y / TALLER, z) / 3 - 1);
    color.push(gray, gray, gray, 1);
  }
}
const city = group('City_Buildings');
for (const [key, { points, color, index }] of tiles) meshAt(city, `City_Buildings_${key}`, points, { color, index });

const WIDTHS = { motorway: 26, trunk: 24, primary: 15, secondary: 13, tertiary: 11, motorway_link: 8, primary_link: 8, secondary_link: 8 };
const layers = { City_Green: [], City_Water: [], City_Rail: [], City_Streets: [], City_Roads: [], Construction: [] };
for (const name in layers) layers[name] = { points: [], index: [] };

function ribbon({ points, index }, line, meters, skipInside) {
  const half = meters / 2 / METERS_PER_UNIT;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if ((skipInside && inside(a) && inside(b)) || !near(a, CITY_REACH + 4)) continue;
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    if (!span) continue;
    const [dx, dz] = [((b.x - a.x) / span) * half, ((b.z - a.z) / span) * half];
    // Each piece reaches a little past its ends, which fills the corners.
    const [ex, ez] = [dx / 2, dz / 2];
    const first = points.length / 3;
    points.push(a.x - ex - dz, 0, a.z - ez + dx, a.x - ex + dz, 0, a.z - ez - dx);
    points.push(b.x + ex + dz, 0, b.z + ez - dx, b.x + ex - dz, 0, b.z + ez + dx);
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}

for (const { geometry, tags = {} } of JSON.parse(readFileSync(linesPath)).elements) {
  const line = geometry.map(({ lat, lon }) => toGround({ latitude: lat, longitude: lon }));
  if (tags.highway) {
    const wide = /motor|trunk|prim|second/.test(tags.highway);
    ribbon(wide ? layers.City_Roads : layers.City_Streets, line, WIDTHS[tags.highway] ?? 7, true);
  } else if (tags.railway) ribbon(layers.City_Rail, line, 3, false);
  else if (tags.waterway) ribbon(layers.City_Water, line, tags.waterway === 'river' ? 14 : 5, true);
  else {
    const ring = line.slice(0, -1);
    const site = tags.landuse === 'construction';
    // Campus has its own grass and water, but not its building sites.
    if (ring.length < 3 || (site ? !inside(ring[0]) : !near(ring[0], CITY_REACH + 4) || ring.every(inside))) continue;
    const { points, index } = site ? layers.Construction : tags.natural === 'water' ? layers.City_Water : layers.City_Green;
    const first = points.length / 3;
    for (const { x, z } of ring) points.push(x, 0, z);
    const corners = ring.map(({ x, z }) => new Vector2(x, z));
    for (const triangle of ShapeUtils.triangulateShape(corners, [])) index.push(...triangle.map((i) => first + i));
  }
}
for (const name in layers) meshAt(ground, name, layers[name].points, { index: layers[name].index });

// The file

out.buffers = [{ byteLength: length }];
const json = Buffer.from(JSON.stringify(out));
const text = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, ' ')]);
const header = Buffer.alloc(20);
header.write('glTF');
[2, 28 + text.length + length, text.length].forEach((value, i) => header.writeUInt32LE(value, 4 + i * 4));
header.write('JSON', 16);
const binary = Buffer.alloc(8);
binary.writeUInt32LE(length);
binary.write('BIN\0', 4);
const glb = Buffer.concat([header, text, binary, ...chunks]);
writeFileSync(new URL('../assets/models/uta_campus.glb', import.meta.url), glb);

const count = (type) => out.accessors.filter((_, i) => out.meshes.some(({ primitives: [p] }) => (type === 'points' ? p.attributes.POSITION : p.indices) === i)).reduce((sum, a) => sum + a.count, 0);
console.log(`${cityBuildings} city buildings in ${tiles.size} tiles, ${count('points')} points, ${count('index') / 3} triangles, ${(glb.length / 1e6).toFixed(1)} MB`);

// Used by campus-scene.mjs. Gives each campus building its outline from OpenStreetMap, and decides
// which buildings have a name. Building outlines © OpenStreetMap contributors, ODbL.
import { METERS_PER_UNIT, toGround } from '../lib/campus-coordinates.ts';

/** Our shape has more of the real outline, or nobody has checked the difference on campus yet. */
const KEEP_OURS = ['Carlisle Hall', 'Life Sciences Building'];

const numbered = (...numbers) => numbers.map((n) => `Building ${String(n).padStart(2, '0')}`);
/** The model's numbered buildings that belong to a place with a name. The rest become plain city buildings. */
const NAMED = [
  { name: 'Centennial Court Apartments', from: numbered(29, 30, 31, 32, 33, 34, 35, 36, 37) },
  { name: 'Timber Brook Apartments', from: numbered(38) },
  { name: 'Studio Arts Center', from: numbered(13, 14, 15) },
  { name: 'Brazos Park', type: 'venue', from: numbered(24) },
  { name: 'University Police (west campus)', type: 'admin', from: numbered(17, 21) },
  { name: 'Facilities Management Complex', type: 'utility', from: numbered(2, 3, 4, 5, 6, 8, 9, 10) },
];
/** In OpenStreetMap, not in our model. Heights are guesses. */
const ADDED = {
  'Park North': { type: 'garage', floors: 4, height_m: 13.2 },
  'Park Central': { type: 'garage', floors: 4, height_m: 13.2 },
  // As tall as the bookstore it's attached to.
  Starbucks: { type: 'dining', floors: 2, height_m: 8.8 },
};

// Shapes are compared by the square meters they cover, on a grid over campus.
const [WIDE, LONG, LEFT, BOTTOM] = [3200, 2400, -3.9, -5.2];
const onGrid = ([x, z]) => [(x - LEFT) * METERS_PER_UNIT, (z - BOTTOM) * METERS_PER_UNIT];
const least = (values) => values.reduce((a, b) => Math.min(a, b));
const most = (values) => values.reduce((a, b) => Math.max(a, b));

/** The squares inside some rings. A ring within another is a hole. */
export function squaresIn(rings) {
  const squares = new Set();
  const lines = rings.map((ring) => ring.map(onGrid));
  const ys = lines.flat().map((point) => point[1]);
  for (let y = Math.max(0, Math.floor(least(ys))); y <= Math.min(LONG - 1, most(ys)); y++) {
    const crossings = [];
    for (const line of lines)
      line.forEach((a, i) => {
        const b = line[(i + 1) % line.length];
        if (a[1] > y + 0.5 !== b[1] > y + 0.5)
          crossings.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      });
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2)
      for (let x = Math.max(0, Math.ceil(crossings[i] - 0.5)); x < Math.min(WIDE, crossings[i + 1] - 0.5); x++)
        squares.add(y * WIDE + x);
  }
  return squares;
}

export function overlap(a, b) {
  let shared = 0;
  for (const square of a) if (b.has(square)) shared += 1;
  return shared;
}

/** Joins the pieces of an outline into closed rings of [x, z] in model units. */
function closedRings(lines) {
  const left = lines.map((line) => line.map(({ lat, lon }) => [lat, lon]));
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const rings = [];
  while (left.length > 0) {
    let ring = left.pop();
    while (!same(ring[0], ring.at(-1))) {
      const next = left.findIndex((line) => same(line[0], ring.at(-1)) || same(line.at(-1), ring.at(-1)));
      if (next < 0) break;
      const [line] = left.splice(next, 1);
      ring = ring.concat((same(line[0], ring.at(-1)) ? line : line.reverse()).slice(1));
    }
    if (ring.length < 4 || !same(ring[0], ring.at(-1))) continue;
    rings.push(ring.slice(0, -1).map(([latitude, longitude]) => {
      const { x, z } = toGround({ latitude, longitude });
      return [x, z];
    }));
  }
  return rings;
}

/** One OpenStreetMap building as shapes, each an outer ring with its holes. */
export function outlineOf({ type, tags = {}, geometry, members }) {
  const parts = type === 'way' ? [{ geometry }] : (members ?? []).filter((member) => member.geometry);
  const outer = closedRings(parts.filter(({ role }) => role !== 'inner').map((part) => part.geometry));
  const holes = closedRings(parts.filter(({ role }) => role === 'inner').map((part) => part.geometry));
  const shapes = outer.map((ring) => {
    const inside = squaresIn([ring]);
    return { outer: ring, holes: outer.length === 1 ? holes : holes.filter((hole) => overlap(squaresIn([hole]), inside) > 0) };
  });
  return { tags, shapes };
}

/** The square farthest from the edge, where a label or a pointer stands well. */
function middleOf(squares) {
  let edge = squares;
  // Peel the shape until the next layer would leave nothing.
  for (;;) {
    const inner = new Set([...edge].filter((s) => edge.has(s - 1) && edge.has(s + 1) && edge.has(s - WIDE) && edge.has(s + WIDE)));
    if (inner.size === 0) break;
    edge = inner;
  }
  const left = [...edge];
  const square = left[Math.floor(left.length / 2)];
  return [
    ((square % WIDE) + 0.5) / METERS_PER_UNIT + LEFT,
    (Math.floor(square / WIDE) + 0.5) / METERS_PER_UNIT + BOTTOM,
  ];
}

/**
 * `table` is the model's building list, `footprints` the squares each one covers in the model, and
 * `outlines` OpenStreetMap's buildings. Returns the new list; for each old building, its new place in the
 * list (or null) and whether its own shape stays; the shapes to draw; and the outlines now in use.
 */
export function matchShapes(table, footprints, outlines) {
  const measured = outlines
    .map((outline) => ({ ...outline, squares: squaresIn(outline.shapes.flatMap(({ outer, holes }) => [outer, ...holes])) }))
    .filter(({ shapes, squares }) => shapes.length > 0 && squares.size > 15);
  const given = table.map(() => []);
  const touching = table.map(() => []);
  const loose = [];
  for (const outline of measured) {
    const hits = footprints
      .map((footprint, id) => ({ id, shared: overlap(outline.squares, footprint) }))
      .filter(({ shared }) => shared > 0)
      .sort((a, b) => b.shared - a.shared);
    const strong = hits.filter(({ id, shared }) => shared > 0.3 * outline.squares.size || shared > 0.5 * footprints[id].size);
    if (strong.length === 0 && (hits.length === 0 || hits[0].shared < 0.1 * outline.squares.size)) {
      loose.push(outline);
      continue;
    }
    // With only a small overlap, our building stands beside where it should be.
    const all = strong.length > 0 ? strong : [hits[0]];
    outline.owner = (all.find(({ id }) => !table[id].generic) ?? all[0]).id;
    given[outline.owner].push(outline);
    all.forEach(({ id }) => touching[id].push(outline));
  }

  // Two named buildings on one outline: it can't say where one ends, so both keep our shape.
  const keeps = new Set(table.flatMap(({ name }, id) => (KEEP_OURS.includes(name) ? [id] : [])));
  table.forEach(({ generic }, id) => {
    if (generic || given[id].length > 0 || touching[id].length === 0) return;
    keeps.add(id);
    touching[id].forEach(({ owner }) => keeps.add(owner));
  });
  table.forEach((_, id) => {
    if (touching[id].length === 0) keeps.add(id);
  });

  const group = new Map(NAMED.flatMap(({ name, from }) => from.map((old) => [old, name])));
  const list = [];
  const places = new Map();
  const placeOf = (entry) => {
    if (!places.has(entry.name)) places.set(entry.name, list.push({ ...entry, generic: false }) - 1);
    return places.get(entry.name);
  };
  // Named buildings first, in the model's order, then the new places.
  table.forEach((entry) => !entry.generic && placeOf(entry));
  const now = table.map((entry) => {
    if (!entry.generic) return places.get(entry.name);
    const name = group.get(entry.name);
    if (!name) return null;
    return placeOf({ ...entry, name, type: NAMED.find((place) => place.name === name).type });
  });

  const shapes = [];
  const used = new Set();
  const draw = (id, outline, like, { floors, height_m }) => {
    used.add(outline);
    for (const shape of outline.shapes) shapes.push({ ...shape, id, like, floors, height_m });
  };
  const add = (outline) => {
    const { name } = outline.tags;
    const entry = { name, ...ADDED[name] };
    draw(placeOf(entry), outline, null, entry);
  };
  table.forEach((entry, old) => {
    for (const outline of given[old]) {
      if (outline.tags.name in ADDED) add(outline);
      // Without a name it isn't used here, so the city draws it.
      else if (now[old] === null) continue;
      else if (keeps.has(old)) used.add(outline);
      else draw(now[old], outline, old, entry);
    }
  });
  for (const outline of loose) {
    const { name } = outline.tags;
    const same = table.findIndex((entry) => !entry.generic && entry.name === name);
    if (name in ADDED && outline.squares.size > 40) {
      const [x, z] = outline.shapes[0].outer[0];
      // Only the one by campus: a chain has other shops in the city.
      if (footprints.some((footprint, id) => !table[id].generic && near(footprint, onGrid([x, z]), 80))) add(outline);
    } else if (same >= 0) draw(now[same], outline, same, table[same]);
  }
  for (const name of Object.keys(ADDED)) if (!places.has(name)) throw new Error(`${name} isn't in the data`);

  // Where each label stands: on our point if the new shape still covers it, or else in its middle.
  const covered = list.map(() => new Set());
  shapes.forEach(({ id, outer, holes }) => squaresIn([outer, ...holes]).forEach((square) => covered[id].add(square)));
  table.forEach((_, old) => {
    if (keeps.has(old) && now[old] !== null) footprints[old].forEach((square) => covered[now[old]].add(square));
  });
  list.forEach((entry, id) => {
    const on = (point) => {
      if (!point) return false;
      const [x, y] = onGrid([point[0], point[2]]).map(Math.floor);
      // Not right at the edge either.
      return [-2, 0, 2].every((dx) => [-2, 0, 2].every((dy) => covered[id].has((y + dy) * WIDE + x + dx)));
    };
    const roof = entry.label_point?.[1] ?? entry.height_m / 225;
    if (on(entry.center) && on(entry.label_point)) return;
    const [x, z] = middleOf(covered[id]).map((value) => +value.toFixed(5));
    entry.center = [x, 0, z];
    entry.label_point = [x, roof, z];
  });
  return { list, now, keeps, shapes, used, covered };
}

function near(footprint, [x, y], meters) {
  for (const square of footprint) if (Math.hypot((square % WIDE) - x, Math.floor(square / WIDE) - y) < meters) return true;
  return false;
}

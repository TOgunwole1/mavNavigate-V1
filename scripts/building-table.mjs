// Copies the building table out of the campus model, so search works without loading the model.
// Run it after scripts/campus-scene.mjs makes a new model: node scripts/building-table.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const file = readFileSync(new URL('../assets/models/uta_campus.glb', import.meta.url));
const model = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8'));
const table = model.nodes.find((node) => node.name === 'Buildings').extras.buildings;
const lines = table.map((building, id) => `  ${JSON.stringify({ id, ...building })}`);
writeFileSync(new URL('../data/buildings.json', import.meta.url), `[\n${lines.join(',\n')}\n]\n`);
console.log(`${table.length} buildings`);

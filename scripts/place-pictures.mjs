// Draws the small picture of the campus that a post shows for its building: assets/places/, by day and
// by night, and the list data/place-pictures.ts. The phone then never loads the 3D model for a post.
// Run it again when the model or the map's colors change.
//
// node scripts/place-pictures.mjs <folder of playwright-core> [building ids, to try a few]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const [playwright, ...only] = process.argv.slice(2);
if (!playwright) throw new Error('Give the folder of playwright-core.');
const { chromium } = createRequire(import.meta.url)(playwright);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'assets/places');
const buildings = JSON.parse(readFileSync(join(ROOT, 'data/buildings.json'), 'utf8')).filter(({ generic }) => !generic);
const chosen = only.length > 0 ? buildings.filter(({ id }) => only.includes(String(id))) : buildings;
/** Pages drawing at once. */
const PAGES = 2;

/** Runs in the browser, with the map's own scene code. */
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/":"/node_modules/three/","react-native":"data:text/javascript,export const Platform={OS:'ios',select:(o)=>o.ios??o.default}"}}</script>
<script type="module">
import { Color, DirectionalLight, HemisphereLight, Scene, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { prepareCampus, paintCampus } from '/lib/campus-model.ts';
import { groundAt, screenAt } from '/lib/map-camera.ts';
import { createHaze, createMapCameras } from '/lib/map-cameras.ts';
import { SolidMapColors } from '/constants/theme.ts';
import { Settings } from '/constants/settings.ts';

const { width, height, tip, view: look } = Settings.placePicture;
const screen = { width, height, fov: look.fov };
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(width, height);
const small = Object.assign(document.createElement('canvas'), { width, height });
const paper = small.getContext('2d');
paper.imageSmoothingQuality = 'high';

const campus = (await new GLTFLoader().loadAsync('/assets/models/uta_campus.glb')).scene;
prepareCampus(campus, SolidMapColors.day);
const scene = new Scene();
const sky = new HemisphereLight();
const sun = new DirectionalLight();
sun.position.set(5, 8, -6);
scene.add(campus, sky, sun);
const aim = createMapCameras();
const haze = createHaze(Settings.map.haze);

window.dress = (time) => {
  const colors = SolidMapColors[time];
  paintCampus(campus, colors);
  scene.background = new Color(colors.background);
  sky.color.set(colors.sky);
  sky.groundColor.set(colors.bounce);
  sky.intensity = colors.skyStrength;
  sun.color.set(colors.sun);
  sun.intensity = colors.sunStrength;
};
window.draw = ([x, y, z], time) => {
  const view = { x, z, distance: look.distance, tilt: look.tilt, heading: 0 };
  // Moves the camera until the roof, where the pointer stands, is at the tip.
  for (let i = 0; i < 6; i++) {
    const at = screenAt({ x, y, z }, view, screen);
    const now = groundAt(at, view, screen);
    const wanted = groundAt({ x: width / 2, y: height * tip }, view, screen);
    view.x += now.x - wanted.x;
    view.z += now.z - wanted.z;
  }
  haze(scene, view, SolidMapColors[time].background);
  renderer.render(scene, aim(view, screen));
  paper.drawImage(renderer.domElement, 0, 0, width, height);
  return small.toDataURL('image/webp', Settings.placePicture.quality).split(',')[1];
};
window.ready = true;
</script>`;

const toJavaScript = (source) =>
  ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;

const types = { '.js': 'text/javascript', '.ts': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/') return response.setHeader('content-type', 'text/html').end(PAGE);
  const path = normalize(join(ROOT, pathname));
  const type = types[extname(path)];
  // Only what the page needs, so nothing else in the project is served.
  if (!type || !/^\/(node_modules\/three|lib|constants|assets\/models)\//.test(pathname) || !path.startsWith(ROOT))
    return response.writeHead(404).end();
  const file = readFileSync(path);
  response.setHeader('content-type', type).end(path.endsWith('.ts') ? toJavaScript(file.toString()) : file);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
let bytes = 0;
try {
  const draw = async (part) => {
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction('window.ready', null, { timeout: 60_000 });
    for (const time of ['day', 'night']) {
      await page.evaluate((name) => window.dress(name), time);
      for (const { id, label_point } of part) {
        const picture = Buffer.from(await page.evaluate(([at, name]) => window.draw(at, name), [label_point, time]), 'base64');
        bytes += picture.length;
        writeFileSync(join(OUT, `${id}-${time}.webp`), picture);
      }
    }
  };
  await Promise.all(Array.from({ length: PAGES }, (_, n) => draw(chosen.filter((_, i) => i % PAGES === n))));
} finally {
  await browser.close();
  server.close();
}

if (only.length === 0) {
  const lines = buildings.map(({ id }) => `  ${id}: { day: require('@/assets/places/${id}-day.webp'), night: require('@/assets/places/${id}-night.webp') },`);
  writeFileSync(
    join(ROOT, 'data/place-pictures.ts'),
    `// Written by scripts/place-pictures.mjs: each named building's picture, by its id.\n/* eslint-disable @typescript-eslint/no-require-imports -- Metro needs each path written out. */\nexport const PLACE_PICTURES: Readonly<Record<number, { day: number; night: number }>> = {\n${lines.join('\n')}\n};\n`
  );
}
console.log(`${chosen.length} buildings, ${Math.round(bytes / 1024)} KB`);

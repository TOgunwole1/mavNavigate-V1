import { Raycaster, Vector2, type Object3D } from 'three';

import { isMesh } from './campus-model.ts';
import type { MapView, Point, Screen } from './map-camera.ts';
import { createMapCameras } from './map-cameras.ts';

const NEARBY = 8;
const aim = createMapCameras();

/**
 * The building under a tap, or null for open ground. When the tap itself misses, it looks a
 * finger's width around, because some buildings are only a few points wide on the screen.
 */
export function pickBuilding(
  scene: Object3D,
  point: Point,
  view: MapView,
  screen: Screen,
  fingerRadius: number
): number | null {
  const buildings = scene.getObjectByName('Buildings');
  if (!buildings) return null;

  const camera = aim(view, screen);
  const raycaster = new Raycaster();
  const at = (x: number, y: number) => {
    raycaster.setFromCamera(
      new Vector2((2 * x) / screen.width - 1, 1 - (2 * y) / screen.height),
      camera
    );
    const [hit] = raycaster.intersectObject(buildings, true);
    if (!hit?.face || !isMesh(hit.object)) return null;
    return Math.round(hit.object.geometry.attributes._building_id.getX(hit.face.a));
  };

  const direct = at(point.x, point.y);
  if (direct !== null) return direct;
  for (let i = 0; i < NEARBY; i++) {
    const angle = (i / NEARBY) * 2 * Math.PI;
    const near = at(
      point.x + Math.cos(angle) * fingerRadius,
      point.y + Math.sin(angle) * fingerRadius
    );
    if (near !== null) return near;
  }
  return null;
}

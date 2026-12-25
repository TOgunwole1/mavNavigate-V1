import { Fog, OrthographicCamera, PerspectiveCamera, type Scene } from 'three';

import { cameraPlacement, type MapView, type Screen } from './map-camera.ts';

const NEAR = 0.05;
const FAR = 40;

/** Makes the 3D and 2D cameras, and returns a function that aims the right one at a view. */
export function createMapCameras() {
  const solid = new PerspectiveCamera(40, 1, NEAR, FAR);
  const flat = new OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);

  return (view: MapView, screen: Screen) => {
    const shape = screen.width / screen.height;
    solid.fov = screen.fov;
    solid.aspect = shape;
    // Shows as much ground as the 3D camera does from the same distance.
    flat.top = view.distance * Math.tan((screen.fov * Math.PI) / 360);
    flat.bottom = -flat.top;
    flat.right = flat.top * shape;
    flat.left = -flat.right;

    const camera = view.flat ? flat : solid;
    const { position, up } = cameraPlacement(view);
    camera.position.set(...position);
    camera.up.set(...up);
    camera.lookAt(view.x, 0, view.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return camera;
  };
}

/** Returns a function that fades the city out with distance. The 2D map has no haze. */
export function createHaze({ near, far }: { near: number; far: number }) {
  const fog = new Fog('white');
  return (scene: Scene, { distance, flat }: MapView, color: string) => {
    fog.color.set(color);
    fog.near = distance * near;
    fog.far = distance + Math.max(far, distance * 1.1);
    scene.fog = flat ? null : fog;
  };
}

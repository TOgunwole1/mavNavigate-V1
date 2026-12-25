import type { SolidColors } from '../lib/campus-model.ts';

/** Stand-ins: the theme needs React Native, which these tests run without. */
export const colors: SolidColors = {
  ground: {},
  city: 'gray',
  walls: { tan: 'tan', red: 'red', glass: 'blue' },
  windows: { plain: 'gray', glass: 'white' },
  roofs: 'white',
  roofEdges: 'white',
  trees: 'green',
  shadows: 'gray',
  lamps: null,
};

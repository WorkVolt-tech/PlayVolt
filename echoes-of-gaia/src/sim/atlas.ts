// The designed part of the world. Terrain between these places is generated from the seed.
// Units are tiles; x grows east, y grows south. Landmark order is saved as a bitmask: only append.
export type Biome = 'meadow' | 'amber' | 'frost' | 'fen';
export type LandmarkKind = 'town' | 'camp' | 'shrine' | 'ruin' | 'tower' | 'hollow';
/** A hollow is a secret off the roads: a ring of boulders with a way in for those who can slide or glide. */
export interface Landmark { name: string; kind: LandmarkKind; x: number; y: number; r: number; way: boolean }

export const WORLD_SEED = 7;
export const COAST = 430;          // average distance from the centre to the sea
export const WORLD_HALF = 512;     // the map covers -512..512 on both axes

export const LANDMARKS: readonly Landmark[] = [
  { name: 'Hearthhome', kind: 'town', x: 0, y: 0, r: 13, way: true },
  { name: 'Old Mill Ford', kind: 'camp', x: 70, y: 62, r: 7, way: false },
  { name: "Watcher's Rise", kind: 'tower', x: -70, y: -84, r: 7, way: false },
  { name: 'Amberfall Camp', kind: 'camp', x: 200, y: -30, r: 8, way: true },
  { name: 'Cinderbark Ruins', kind: 'ruin', x: 300, y: -130, r: 9, way: false },
  { name: 'Harvest Gate', kind: 'shrine', x: 325, y: 70, r: 8, way: true },
  { name: 'Snowmelt Shrine', kind: 'shrine', x: 20, y: -210, r: 8, way: true },
  { name: 'The Hushed Stones', kind: 'ruin', x: -110, y: -315, r: 9, way: false },
  { name: 'Northlight Tower', kind: 'tower', x: 125, y: -325, r: 7, way: false },
  { name: 'Lanternmoss', kind: 'camp', x: -200, y: 60, r: 8, way: true },
  { name: 'Sunken Arches', kind: 'ruin', x: -320, y: -25, r: 9, way: false },
  { name: 'Murkwater Shrine', kind: 'shrine', x: -290, y: 190, r: 8, way: true },
  { name: 'Gullrest', kind: 'camp', x: 60, y: 285, r: 8, way: true },
  { name: "Shipwright's Folly", kind: 'tower', x: 200, y: 250, r: 7, way: false },
  { name: 'Driftstone Circle', kind: 'ruin', x: -100, y: 325, r: 9, way: false },
  { name: 'Quiet Hollow', kind: 'hollow', x: 75, y: -30, r: 5, way: false },
  { name: 'Ember Hollow', kind: 'hollow', x: 250, y: -106, r: 5, way: false },
  { name: 'Frozen Hollow', kind: 'hollow', x: 79, y: -246, r: 5, way: false },
  { name: 'Drowned Hollow', kind: 'hollow', x: -253, y: 46, r: 5, way: false },
  { name: 'Tidesong Hollow', kind: 'hollow', x: 103, y: 257, r: 5, way: false },
];
/** Roads by landmark index. Every landmark but the hollows is on the network and most of it forms loops. */
export const ROADS: readonly (readonly [number, number])[] = [
  [0, 1], [1, 12], [0, 2], [2, 6], [6, 7], [6, 8], [0, 3], [3, 4], [3, 5], [0, 9], [9, 10], [9, 11], [12, 13], [12, 14], [11, 14], [5, 13], [4, 8],
];
export const REGIONS: readonly { name: string; biome: Biome; x: number; y: number }[] = [
  { name: 'Hearthmeadow', biome: 'meadow', x: 0, y: 20 }, { name: 'Saltgrass Shore', biome: 'meadow', x: 60, y: 300 },
  { name: 'Emberwold', biome: 'amber', x: 300, y: -40 }, { name: 'Palefrost', biome: 'frost', x: 0, y: -300 }, { name: 'Gloamfen', biome: 'fen', x: -300, y: 80 },
];

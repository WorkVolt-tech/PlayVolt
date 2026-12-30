// Shared game state. Values that several systems reassign live on `S`; arrays are mutated in place.

// This module imports nothing, so every system can read it safely at load time.

// VW (view width in game units) is 960 normally; portrait phones use a narrower, taller-looking view (setVW).
export let VW = 960;
export const VH = 390;
export function setVW(w) { VW = w; }          // view size (the Phaser canvas texture)
// Size of the map currently loaded (world/world.js loadMap sets these). GROUND is the y of the map's lowest floor.
export let WORLD_W = 2400;
export let GROUND = 350;
export let MAP_H = 390;                     // map height (≥ VH); maps taller than the view scroll vertically
export function setWorld(w, h, floor) { WORLD_W = w; MAP_H = Math.max(h, 390); GROUND = floor; }

export let ctx = null;                    // 2D context of the canvas the game draws into
export function setCtx(c) { ctx = c; }

export const S = {
  kit: null,            // resolved loadout: look, gear, summed stats
  ATK: null,            // the knight's current move set (depends on weapon)
  binds: null, byCode: null,
  armoryOpen: false, uiInputBlocked:false, networkInputBlocked:false, gamePaused: false, focusLost: false,
  hitStop: 0,           // ms of impact freeze left
  flashAlpha: 0, flashColor: '#fff',
  clash: null,          // active blade lock, if any
  onArmoryKey: null, onEquipmentSwitch:null, restart: null,
  regionLevel: 1,
  foeDmg: 1,            // damage multiplier of the current map's enemies (region level)
  mode: 'world',        // 'world' (explore regions) or 'survival' (the wave arena)
  abilities: new Set(), // movement abilities learned in the world (e.g. 'walljump')
};

export const cam = { x: 0, y: 0 };
export const shake = { x: 0, y: 0, t: 0 };
export const particles = [], floatTexts = [], soulOrbs = [], projectiles = [];
export const fxs = [], enemyShots = [];
export const soulInv = {};

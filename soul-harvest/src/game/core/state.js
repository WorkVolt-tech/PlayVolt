// Shared game state. Values that several systems reassign live on `S`; arrays are mutated in place.

// This module imports nothing, so every system can read it safely at load time.

export const VW = 960, VH = 390;          // view size in game units (all gameplay and drawing coordinates)
// Render scale: the canvas has RS× as many pixels as game units, so art is drawn sharper. ?lowres forces 1×.
// Touch devices (phones/tablets) get 1.5× to keep frame times down.
export const RS = typeof location === 'undefined' ? 1
  : /[?&]lowres\b/.test(location.search) ? 1
  : typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
export const WORLD_W = 2400;              // level width
export const GROUND = 350;                // y of the castle floor

export let ctx = null;                    // 2D context of the canvas the game draws into
export function setCtx(c) { ctx = c; }

export const S = {
  kit: null,            // resolved loadout: look, gear, summed stats
  ATK: null,            // the knight's current move set (depends on weapon)
  binds: null, byCode: null,
  armoryOpen: false, gamePaused: false, focusLost: false,
  hitStop: 0,           // ms of impact freeze left
  flashAlpha: 0, flashColor: '#fff',
  clash: null,          // active blade lock, if any
  onArmoryKey: null, restart: null,
};

export const cam = { x: 0 };
export const shake = { x: 0, y: 0, t: 0 };
export const particles = [], floatTexts = [], soulOrbs = [], projectiles = [];
export const fxs = [], enemyShots = [];
export const soulInv = {};

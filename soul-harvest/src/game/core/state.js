// Shared game state. Values that several systems reassign live on `S`; arrays are mutated in place.

// This module imports nothing, so every system can read it safely at load time.

// VW (view width in game units) is 960 normally; portrait phones use a narrower, taller-looking view (setVW).
export let VW = 960;
export const VH = 390;
export function setVW(w) { VW = w; }          // view size (the Phaser canvas texture)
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

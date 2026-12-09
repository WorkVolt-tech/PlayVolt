// Shared game state. Values that several systems reassign live on `S`; arrays are mutated in place.

// This module imports nothing, so every system can read it safely at load time.

export const VW = 960, VH = 390;          // view size in game units (all gameplay and drawing coordinates)
// Render scale: the canvas has RS× as many pixels as game units, so art is drawn sharper.
// Starts at 2× (1.5× on touch devices, or the level saved last time) and steps down automatically
// if the device can't hold its frame rate. ?lowres forces 1×, ?hires forces 2×.
const RS_KEY = 'soulHarvest.renderScale.v1';
function startRS() {
  if (typeof location === 'undefined') return 1;
  if (/[?&]lowres\b/.test(location.search)) return 1;
  if (/[?&]hires\b/.test(location.search)) return 2;
  try { const v = parseFloat(localStorage.getItem(RS_KEY)); if (v === 1 || v === 1.5 || v === 2) return v; } catch (e) { /* storage blocked */ }
  return typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
}
export const RS = startRS();
export function saveRS(v) { try { localStorage.setItem(RS_KEY, String(v)); } catch (e) { /* storage blocked */ } }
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
  rs: RS,               // current render scale (may drop while playing)
};

export const cam = { x: 0 };
export const shake = { x: 0, y: 0, t: 0 };
export const particles = [], floatTexts = [], soulOrbs = [], projectiles = [];
export const fxs = [], enemyShots = [];
export const soulInv = {};

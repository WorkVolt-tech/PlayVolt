// Rebindable keyboard/touch input: actions, held/tapped state, focus handling.
import { clashDodge, clashTap } from '../combat/clash.js';
import { codeMap } from '../controls.js';
import { S } from './state.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { updatePotions, updateSkillBar } from '../ui/hud.js';

// ── input (rebindable actions; keyboard and touch both call press/release) ──
export const held = {}, taps = {};
const sources=new Map();
export function clearHeld(){sources.clear();for(const k in held)held[k]=false;for(const k in taps)delete taps[k];S.interact=false;document.querySelectorAll('.controller .pressed').forEach(el=>el.classList.remove('pressed'));}
// Menu boundaries must discard both held actions and buffered movement, not just wait for keyup.
export function stopUIInput(){
  clearHeld();
  player.jumpBuf=0;player.buffer=0;player.queued=0;
  // Preserve genuine dash, wall-kick and damage knockback; stop ordinary running momentum.
  if(!player.dashing&&!(player.wallKick>0)&&!(player.stunT>0)&&!player.plunging)player.vx=0;
}
export function setUIInputBlocked(blocked){S.uiInputBlocked=!!blocked;stopUIInput();}
function releaseSource(source){for(const [action,set] of sources){if(set.has(source))release(action,source);}}
function releaseTouch(e){releaseSource('touch:'+e.pointerId);if(e.pointerType==='mouse')releaseSource('touch');}
export function press(action,source='touch') {
  if (action === 'armory') { stopUIInput(); if (S.onArmoryKey) S.onArmoryKey(); return; }
  if (action === 'map') { stopUIInput(); if (!S.armoryOpen && !S.gamePaused && S.openWorldUI && S.mode === 'world') S.openWorldUI({ kind: 'map' }); return; }
  if(action==='equipmentSet'){if(!S.armoryOpen&&!S.uiInputBlocked&&!S.gamePaused&&!S.networkInputBlocked&&!player.dead)return S.onEquipmentSwitch?.();return;}
  if (S.armoryOpen || S.uiInputBlocked || S.gamePaused || S.networkInputBlocked || document.hidden) return;
  if(!sources.has(action))sources.set(action,new Set());
  const set=sources.get(action);if(set.has(source))return;set.add(source);
  if (S.clash && !S.clash.result) {
    if (action === 'attack' && !held.attack) clashTap();
    else if (action === 'dash' && !held.dash) clashDodge();          // dash cancels the lock
    held[action] = true; return;
  }
  if (!held[action]) taps[action] = true;
  held[action] = true;
  if (action === 'restart' && player.dead) S.restart();
  if (S.gamePaused || player.dead) return;
  if (action === 'up') S.interact = true;           // Up: use a portal, talk, open a chest, fast travel
  if (action.startsWith('skill')) game.useSkill(Number(action.slice(5)) - 1);
  if (action === 'hpPotion') player.drinkPotion('hp');
  if (action === 'mpPotion') player.drinkPotion('mp');
}
export function release(action,source='touch') { const set=sources.get(action);set?.delete(source);held[action]=!!set?.size;if(!held[action])sources.delete(action); }
document.addEventListener('keydown', e => {
  if (!S.byCode) return; // Other game modes own their keyboard input before the solo engine starts.
  if (e.target && (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||e.target.isContentEditable)) return;
  if (e.key === 'Escape') {                       // Escape only ever closes things (Armory, skill strip); world panels close themselves
    if (S.onEscape && S.onEscape()) { stopUIInput(); e.preventDefault(); return; }
    if (S.armoryOpen) { e.preventDefault(); return; }
  }
  // Tab would move keyboard focus to the Armory button and then out of the page into the browser's
  // address bar, cutting the game off from the keyboard. Swallow it while playing (it still works in the Armory).
  if (e.code === 'Tab' && !S.armoryOpen && !S.byCode.Tab) { e.preventDefault(); return; }
  const acts = S.byCode[e.code]; if (!acts) return;
  // Never translate menu navigation into gameplay; keyup still clears sources globally.
  if(S.uiInputBlocked&&!acts.some(a=>a==='armory'||a==='map'))return;
  e.preventDefault();
  if (e.repeat) return;
  acts.forEach(a=>press(a,'key:'+e.code));
});
// Capture releases even when a focused menu consumes the event or bindings changed.
window.addEventListener('keyup',e=>releaseSource('key:'+e.code),true);
// Controller buttons also receive their own release; global fallback handles a
// release outside the button, lost capture, and mouse leaving the viewport.
window.addEventListener('pointerup',releaseTouch,true);
window.addEventListener('pointercancel',releaseTouch,true);
window.addEventListener('pagehide',clearHeld);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHeld();});
document.addEventListener('fullscreenchange',clearHeld);
document.addEventListener('focusin',e=>{if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName||'')||e.target?.isContentEditable)stopUIInput();});
// Capture the opening/closing gesture before React or a replaced HUD button can swallow it.
// Ordinary attack, jump, potion and skill presses are deliberately excluded.
const panelControls='.sk-swap,.soul-toggle,#soul-entries,.skill-strip,.armory-btn:not(.quick-set-button),.sh-menu-toggle,.picker-back,.armory-overlay';
document.addEventListener('pointerdown',e=>{if(S.byCode&&e.target?.closest?.(panelControls))stopUIInput();},true);
// If the browser window loses keyboard focus (another app, a system pop-up such as Windows' Sticky Keys
// prompt, the address bar…), key presses stop reaching the game. Pause and say so instead of silently
// ignoring input; any click or key press on the page resumes.
window.addEventListener('blur', () => { clearHeld(); if (!player.dead) S.focusLost = true; });
window.addEventListener('focus', () => { S.focusLost = false; });
document.addEventListener('pointerdown', () => { if (S.focusLost) { S.focusLost = false; window.focus(); } });
document.addEventListener('keydown', () => { S.focusLost = false; }, true);
export function setBinds(b) { S.binds = b; S.byCode = codeMap(b); clearHeld(); updateSkillBar(); updatePotions(); }

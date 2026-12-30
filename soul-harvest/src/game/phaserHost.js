// Phaser owns the loop, scaling and the on-page canvas; the Crimson Keep draws into a canvas texture each frame.
import Phaser from 'phaser';
import { startKeep } from './keep.js';

export const VIEW_W = 960, VIEW_H = 390;
// Canvas pixels per game unit. Everything still draws in game units; slow devices fall back to 1.
const SHARP = 2;
// Portrait phones see a narrower slice of the level so the game fills the screen above the controller:
// the view width is chosen so the game's height uses what the HUD and controller leave free.
const CONTROLS_H = 300;                     // controller + HUD + margins in CSS px (portrait)
function wantViewW() {
  const stage = document.getElementById('stage');
  if (stage?.closest('.sh-keyboard-fullscreen') && stage.clientWidth && stage.clientHeight) {
    const vw = Math.round(VIEW_H * stage.clientWidth / stage.clientHeight / 20) * 20;
    return Math.max(420, Math.min(VIEW_W, vw));
  }
  if (!(matchMedia('(pointer: coarse)').matches && matchMedia('(orientation: portrait)').matches)) return VIEW_W;
  const w = innerWidth, h = (window.visualViewport ? visualViewport.height : innerHeight) - CONTROLS_H;
  const vw = Math.round(VIEW_H * w / Math.max(200, h) / 20) * 20;   // steps of 20 so browser-bar changes don't thrash
  return Math.max(420, Math.min(VIEW_W, vw));
}

function fitStage(vw) { const el = document.getElementById('stage'); if (el) el.style.aspectRatio = vw + '/' + VIEW_H; }

export function startPhaser({ parent, loadout, onArmoryKey, onWorldUI, onEscape, onEquipmentSwitch }) {
  let keep = null, pending = { loadout: null, armory: null, panelInput:false, network: false };
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: wantViewW() * SHARP,
    height: VIEW_H * SHARP,
    backgroundColor: '#060008',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
    scene: {
      key: 'crimson-keep',
      create() {
        const vw = wantViewW();
        // Our own context first: Phaser would ask for a read-back canvas, which browsers draw without the GPU.
        const canvas = document.createElement('canvas'), res = this.res = SHARP;
        canvas.width = vw * res; canvas.height = VIEW_H * res; canvas.getContext('2d').setTransform(res, 0, 0, res, 0, 0);
        const tex = this.textures.addCanvas('keep', canvas);
        this.add.image(0, 0, 'keep').setOrigin(0);
        keep = startKeep({ canvas: tex.canvas, loadout, onArmoryKey, onWorldUI, onEscape, onEquipmentSwitch });
        window.soulHarvest = keep; window.__phaser = this.game; // handles for automated playtests
        if (pending.loadout) keep.applyLoadout(pending.loadout);
        if (pending.armory !== null) keep.setArmoryOpen(pending.armory);
        keep.setNetworkPaused(pending.network);keep.setPanelInputBlocked(pending.panelInput);
        this.keepTex = tex; this.vw = vw; this.slow = 0;
        keep.setViewWidth(vw); fitStage(vw);
        this.stageSize = '';
      },
      update(time) {
        const vw = wantViewW();
        // About 3 s at the lowest effects tier: draw at normal resolution for the rest of this visit.
        this.slow = keep.visualTier() > 1 ? this.slow + 1 : 0;
        const res = this.slow > 90 ? 1 : this.res;
        if (vw !== this.vw || res !== this.res) {                // rotated or too slow: change the view width and canvas size
          if (vw !== this.vw) { keep.setViewWidth(vw); fitStage(vw); }
          this.vw = vw; this.res = res;
          this.keepTex.setSize(vw * res, VIEW_H * res); this.keepTex.context.setTransform(res, 0, 0, res, 0, 0);
          this.scale.setGameSize(vw * res, VIEW_H * res);
        }
        const stage = document.getElementById(parent);
        const size = stage ? stage.clientWidth + ':' + stage.clientHeight : '';
        if (size !== this.stageSize) {
          this.stageSize = size;
          this.scale.refresh();
        }
        keep.step(time);
        this.keepTex.refresh();
      },
    },
  });
  return {
    partyPose(){return keep?.partyPose()||null;},
    setPartyPeers(rows){keep?.setPartyPeers(rows);},
    press(a,source) { if (keep) return keep.press(a,source); },
    release(a,source) { if (keep) keep.release(a,source); },
    clearHeld() { keep?.clearHeld(); },
    stopUIInput(){keep?.stopUIInput();},
    setPanelInputBlocked(v){pending.panelInput=!!v;keep?.setPanelInputBlocked(v);},
    setBinds(b) { if (keep) keep.setBinds(b); },
    getSkills() { return keep ? keep.getSkills() : { equip: [], list: [] }; },
    setEquip(slot, id) { if (keep) keep.setEquip(slot, id); },
    cycleEquip(slot, dir) { if (keep) keep.cycleEquip(slot, dir); },
    applyLoadout(l) { if (keep) keep.applyLoadout(l); else pending.loadout = l; },
    setArmoryOpen(v) { if (keep) keep.setArmoryOpen(v); else pending.armory = v; },
    setNetworkPaused(v) { pending.network=!!v;keep?.setNetworkPaused(v); },
    world() { return keep ? keep.world : null; },
    destroy() { keep?.clearHeld(); game.destroy(true); },
  };
}

// Phaser owns the loop, scaling and the on-page canvas; the Crimson Keep draws into a canvas texture each frame.
import Phaser from 'phaser';
import { startKeep } from './keep.js';
import { RS } from './core/state.js';

export const VIEW_W = 960, VIEW_H = 390;

export function startPhaser({ parent, loadout, onArmoryKey }) {
  let keep = null, pending = { loadout: null, armory: null };
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: VIEW_W * RS,
    height: VIEW_H * RS,
    backgroundColor: '#060008',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
    scene: {
      key: 'crimson-keep',
      create() {
        const tex = this.textures.createCanvas('keep', VIEW_W * RS, VIEW_H * RS);
        this.add.image(0, 0, 'keep').setOrigin(0);
        keep = startKeep({ canvas: tex.canvas, loadout, onArmoryKey });
        window.soulHarvest = keep; window.__phaser = this.game; // handles for automated playtests
        if (pending.loadout) keep.applyLoadout(pending.loadout);
        if (pending.armory !== null) keep.setArmoryOpen(pending.armory);
        this.keepTex = tex; this.rs = RS;
      },
      update(time) {
        if (keep.renderScale !== this.rs) {                      // resolution stepped down: resize canvas + texture
          this.rs = keep.renderScale;
          this.keepTex.setSize(VIEW_W * this.rs, VIEW_H * this.rs);
          this.scale.setGameSize(VIEW_W * this.rs, VIEW_H * this.rs);
        }
        keep.step(time);
        this.keepTex.refresh();
      },
    },
  });
  return {
    press(a) { if (keep) keep.press(a); },
    release(a) { if (keep) keep.release(a); },
    setBinds(b) { if (keep) keep.setBinds(b); },
    getSkills() { return keep ? keep.getSkills() : { equip: [], list: [] }; },
    setEquip(slot, id) { if (keep) keep.setEquip(slot, id); },
    applyLoadout(l) { if (keep) keep.applyLoadout(l); else pending.loadout = l; },
    setArmoryOpen(v) { if (keep) keep.setArmoryOpen(v); else pending.armory = v; },
    destroy() { game.destroy(true); },
  };
}

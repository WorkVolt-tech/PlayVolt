import {createPixelCache} from './visualBudget.js';
import {paintingSprite} from './pixelSprite.js';
import {ctx} from './state.js';
// Canvas shadowBlur is very slow on iPhones (it blurs on the CPU every frame), so glows are pre-drawn once
// into small sprites and stamped with drawImage.
export const glowCache = createPixelCache();
export function glow(x, y, col, r, alpha = 1) {
  if(!Number.isFinite(r)||r<=0)return;
  r=Math.max(2,Math.min(512,Math.round(r)));const bucket=Math.max(2,Math.min(128,Math.round(r/2)*2));const soft=paintingSprite(),key=(soft?'s:':'')+col+':'+bucket;   // sprites are painted in ordinary memory: keep a matching copy
  let g = glowCache.get(key);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = bucket * 4; const c = g.getContext('2d',{willReadFrequently:soft});
    const gr = c.createRadialGradient(bucket * 2,bucket * 2,0,bucket * 2,bucket * 2,bucket * 2); gr.addColorStop(0, col); gr.addColorStop(.35, col + '99'); gr.addColorStop(1, col + '00');
    c.fillStyle = gr; c.fillRect(0,0,bucket*4,bucket*4);glowCache.set(key,g,g.width*g.height);
  }
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha; ctx.drawImage(g,x-r*2,y-r*2,r*4,r*4); ctx.globalAlpha = a;
}
// a glowing stroke without shadowBlur: wide faint pass, then the real line
export function glowStroke(col, w, path) {
  const a = ctx.globalAlpha; ctx.save(); if (ctx.clay) { ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; } ctx.strokeStyle = col; ctx.globalAlpha = a * .28; ctx.lineWidth = w * (ctx.clay ? 2.2 : 3); ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
}

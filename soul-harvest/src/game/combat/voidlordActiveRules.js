// Shared Voidlord effects with cast-local state and renderer-independent upkeep.
import {moveRakeLunge} from './ghoulRakeRules.js';
export const VOIDLORD_ACTIVE_IDS=Object.freeze(['singularity','timestop','beam']);
const noop=()=>{};
export function createVoidlordActives({player,treeRank,skillDmg,skillHit,targets,addFx,heal,platforms=()=>[],width=()=>Infinity,isCurrent=e=>targets().includes(e)&&!e.dead&&!e.hidden,ctx=null,worldToScreen=x=>x,glow=noop,ring=noop,impact=noop,flash=noop,addPart=noop,floatTxt=noop,updateMP=noop}){
 const active=()=>!player.dead&&player.hp>0&&player.connected!==false;
 const foes=()=>targets().filter(isCurrent);
 return {
  // ⚫ a black hole drags foes in, then collapses
  singularity(r, k) {
    const c = treeRank('collapse'), d = skillDmg('singularity', r) * k * (1 + .2 * c), R = 160 + 40 * c;
    const t = foes().filter(e => (e.wx - player.x) * player.dir > 0 && Math.abs(e.wx - player.x) < 360 && Math.abs(e.y - player.y) < 140).sort((a, b) => Math.abs(a.wx - player.x) - Math.abs(b.wx - player.x))[0];
    const x = Math.max(0,Math.min(width(),t ? t.wx : player.x + player.dir * 200)), y = t ? t.y : player.y - 10;
    addFx({ t: 0, next: 200, update(dt) { if(!active())return false; const span=Math.min(dt,Math.max(0,2000-this.t)); this.t += dt;
        if (span>0) { for (const e of foes()) { const dx = x - e.wx, dy = y - e.y, dd = Math.hypot(dx, dy); if (dd < 240 && dd > 8 && !e.isBoss) { const b={x:e.wx,y:e.y,w:e.w,h:e.h}; moveRakeLunge(b,dx/dd*2.2*span/(1000/60),platforms(),width()); e.wx=b.x; e.vx=(e.vx||0)*Math.pow(.8,span/(1000/60)); } }
          while (this.next<2000 && this.t+1e-7>=this.next) { this.next+=200; for (const e of foes()) if (Math.hypot(e.wx - x, e.y - y) < 70) skillHit(e, d * .03, 'singularity', '#c080ff'); } }
        if (this.t+1e-7>=2000 && !this.boom) { this.boom = true; impact(10); ring(x, y, '#a06aff', R, 450, .7); addPart(x, y, '#c080ff', 24, 7); for (const e of foes()) if (Math.hypot(e.wx - x, e.y - y) < R) skillHit(e, d, 'singularity', '#c080ff'); }
        return this.t+1e-7 < 2100; },
      visualKind:'class_singularity',visualData(){return {x,y};},draw() { if(!ctx)return; const sx = worldToScreen(x), kk = Math.min(1, this.t / 300); ctx.save(); ctx.fillStyle = '#05000a'; ctx.beginPath(); ctx.arc(sx, y, 16 * kk, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a06aff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(sx, y, (26 + i * 14) * kk, (8 + i * 4) * kk, this.t * .004 * (i % 2 ? 1 : -1), 0, Math.PI * 1.6); ctx.stroke(); } ctx.restore(); glow(sx, y, '#8a3aff', 30 * kk, .35); } });
    floatTxt(player.x, player.y - 64, 'SINGULARITY', '#c080ff');
  },
  // ⏳ everything on screen freezes
  timestop(r) {
    const ms = (2.5 + .25 * r) * 1000, rw = treeRank('rewind');
    for (const e of foes()) if (Math.abs(e.wx - player.x) < 700) { if (e.isBoss) e.slowT = Math.max(e.slowT || 0, ms); else e.frozen = Math.max(e.frozen || 0, ms); }
    flash('#a06aff', .35); floatTxt(player.x, player.y - 64, 'TIME STOP', '#c8a8ff');
    if (rw) { const f = [.15, .25, .35][rw - 1]; heal(Math.round(player.maxHp * f)); player.mp = Math.min(player.maxMp, player.mp + Math.round(player.maxMp * f)); updateMP(); }
    addFx({ t: 0, update(dt) { this.t += dt; return active()&&this.t < ms; }, visualKind:'class_timestop',visualData(){return {ms};},draw() { if(!ctx)return; ctx.save(); ctx.globalAlpha = .1 * (1 - this.t / ms); ctx.fillStyle = '#6a4aaa'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); } });
  },
  // 💠 a void beam forward (Prism: two angled beams too)
  beam(r, k) {
    const d = skillDmg('beam', r) * k, p = treeRank('prism'), dir = player.dir, angs = p ? [0, -.22, .22] : [0], mul = [1, [.5, .75, 1][p - 1] || 0, [.5, .75, 1][p - 1] || 0];
    addFx({ t: 0, next:120, update(dt) { if(!active())return false; const span=Math.min(dt,Math.max(0,1200-this.t)); this.t+=span; player.vx=(player.vx||0)*Math.pow(.5,span/(1000/60));
        while(this.next<=1200&&this.t+1e-7>=this.next){this.next+=120;
          angs.forEach((a, i) => { const c = Math.cos(a), s = Math.sin(a);
            for (const e of foes()) { const dx = (e.wx - player.x) * dir, dy = e.y - (player.y - 8); const along = dx * c + dy * s, across = Math.abs(-dx * s + dy * c); if (along > 0 && along < 600 && across < 18 + e.h / 2) skillHit(e, d * mul[i], 'beam', '#c080ff'); } }); }
        return this.t+1e-7 < 1200; },
      visualKind:'class_beam',visualData(){return {dir,angs};},draw() { if(!ctx)return; const sx = worldToScreen(player.x), y = player.y - 8; ctx.save(); ctx.globalCompositeOperation = 'lighter';
        angs.forEach((a, i) => { const w = (i ? 8 : 14) * (1 + Math.sin(this.t * .05) * .15); ctx.strokeStyle = '#8a3aff'; ctx.globalAlpha = .55; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(sx + dir * 14, y); ctx.lineTo(sx + dir * Math.cos(a) * 600, y + Math.sin(a) * 600); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = .9; ctx.lineWidth = w * .25; ctx.stroke(); });
        ctx.restore(); } });
    floatTxt(player.x, player.y - 64, 'ANNIHILATION', '#c080ff');
  },
 };
}

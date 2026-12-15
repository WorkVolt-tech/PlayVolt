// Shared original persistent class buff renderers. Read-only, no gameplay updates.
export function drawClassBuffs(fx,player,{ctx,worldToScreen,glow}){


  const w = fx.ward;
  if (w) {
    const sx = worldToScreen(player.x), k = w.hp / w.max;
    ctx.save(); ctx.globalAlpha = .25 + .35 * k; ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; const x = sx + Math.cos(a) * 26, y = player.y - 4 + Math.sin(a) * 30; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    ctx.globalAlpha *= .3; ctx.fillStyle = '#ffd27a'; ctx.fill(); ctx.restore();
  }
  if (fx.deadeye) { const sx = worldToScreen(player.x); ctx.save(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.2; ctx.globalAlpha = .7;
    for (let i = 0; i < fx.deadeye.n; i++) { ctx.beginPath(); ctx.arc(sx - (fx.deadeye.n - 1) * 5 + i * 10, player.y - 50, 3, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); }
  const sp = fx.spirits;
  if (sp) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sp.n; i++) {
      const a = sp.t * .004 + i * Math.PI * 2 / sp.n, x = worldToScreen(player.x + Math.cos(a) * 52), y = player.y - 6 + Math.sin(a) * 30;
      glow(x, y, '#7ab8ff', 10, .55); glow(x, y, '#e8f4ff', 4, .9);
      ctx.fillStyle = 'rgba(200,230,255,.5)'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.quadraticCurveTo(x - Math.cos(a + 1.57) * 12, y + 8, x + 4, y); ctx.fill();
    }
    ctx.restore();
  }

}
export function drawAscendedBuffs(asc,player,{ctx,worldToScreen,glow,drawBat}){

  const eg = asc.eternal;
  if (eg) { const sx = worldToScreen(player.x); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + Math.sin(eg.t * .02) * .2; ctx.strokeStyle = '#e8d0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, player.y, 34, 40, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(sx, player.y, '#e8d0ff', 40, .2); }
  const th = asc.thralls;
  if (th) for (let i = 0; i < th.n; i++) { const x = player.x + Math.cos(th.ang + i * 6.28 / th.n) * 40, y = player.y - 20 + Math.sin(th.ang * 1.3 + i) * 12; drawBat(worldToScreen(x), y, th.ang * 8 + i, 1, Math.cos(th.ang + i) > 0 ? -1 : 1); glow(worldToScreen(x), y, '#ff2a3a', 7, .4); }

}

// Original blade-lock spark and local-only clash HUD. No gameplay updates.
export function drawClashVisual(c,{ctx,worldToScreen,cam,VW,VH,key='Attack',dk='Dash',local=true}) {
  if(!c)return;
  const sx = worldToScreen(c.cx), cy = c.y - cam.y, fade = c.result ? Math.max(0, c.endT / 450) : 1;
  ctx.save();
  // vignette: the fighters stay fully visible in a clear circle, the rest of the screen dims
  const vg = ctx.createRadialGradient(sx, cy + 10, 70, sx, cy + 10, 330);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (.6 * fade) + ')');
  if(local){ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);}
  if (!c.result) {
    // small, see-through spark exactly where the blades touch
    ctx.globalCompositeOperation = 'lighter';
    const r = 14 + c.pop * 8 + Math.random() * 3;
    const g = ctx.createRadialGradient(sx, cy, 0, sx, cy, r);
    g.addColorStop(0, 'rgba(255,245,210,.9)'); g.addColorStop(.4, 'rgba(255,170,60,.45)'); g.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,.75)'; ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + c.t * .004, l = 8 + (k % 2) * 6 + c.pop * 6; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 4, cy + Math.sin(a) * 4); ctx.lineTo(sx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    if(!local){ctx.restore();return;}
    // tug-of-war bar along the top, away from the action
    const bw = Math.min(300,VW-24), bx = VW / 2 - bw / 2, by = 54;
    ctx.fillStyle = 'rgba(10,0,8,.85)'; ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
    const left = c.side > 0;                                           // your colour on your side of the screen
    ctx.fillStyle = '#7a1020'; ctx.fillRect(bx, by, bw, 14);
    ctx.fillStyle = '#e8c870'; if (left) ctx.fillRect(bx, by, bw * c.v, 14); else ctx.fillRect(bx + bw * (1 - c.v), by, bw * c.v, 14);
    ctx.fillStyle = '#fff'; ctx.fillRect(bx + bw * (left ? c.v : 1 - c.v) - 1.5, by - 3, 3, 20);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx, by + 16, bw * (1 - c.t / c.max), 2);
    ctx.font = 'bold 10px "Cinzel",serif'; ctx.textBaseline = 'middle';
    ctx.textAlign = left ? 'left' : 'right'; ctx.fillStyle = '#e8c870'; ctx.fillText('YOU', left ? bx : bx + bw, by - 12);
    ctx.textAlign = left ? 'right' : 'left'; ctx.fillStyle = '#ff6677'; ctx.fillText(c.name, left ? bx + bw : bx, by - 12);

    ctx.textAlign = 'center'; ctx.font = 'bold ' + (16 + c.pop * 5) + 'px "Cinzel",serif'; ctx.fillStyle = Math.floor(c.t / 150) % 2 ? '#ffffff' : '#ffdd66';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText('CLASH!  MASH ' + key + '!', VW / 2, by + 40);

    ctx.font = '10px "Cinzel",serif'; ctx.fillStyle = 'rgba(200,225,255,.8)'; ctx.shadowBlur = 4; ctx.fillText('Push to their end to win  ·  ' + dk + ' to disengage', VW / 2, by + 60);
  }
  ctx.restore();
}

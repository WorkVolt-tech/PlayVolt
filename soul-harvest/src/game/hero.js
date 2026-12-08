// Soul Harvest — the hooded knight, drawn from his look + equipment.
// Local space: facing right (+x forward, +y down), body center at (0,0), feet at y = 19.

const SHOULDER = { x: 2, y: -8 }, ARM = 9;

function shade(hex, f) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16), c = k => Math.round(((n >> k) & 255) * f);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}

// Two-segment leg: hip -> knee -> foot, knee always bends forward. Boot covers the shin's lower part.
function leg(ctx, hip, foot, pants, boots, w) {
  const SEG = 6.4, dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const mx = hip[0] + dx / 2, my = hip[1] + dy / 2, h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2));
  let px = -dy / (d || 1), py = dx / (d || 1); if (px < 0) { px = -px; py = -py; }
  const knee = [mx + px * h, my + py * h];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = w; ctx.strokeStyle = pants;
  ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(knee[0], knee[1]); ctx.lineTo(foot[0], foot[1]); ctx.stroke();
  const bx = knee[0] + (foot[0] - knee[0]) * .35, by = knee[1] + (foot[1] - knee[1]) * .35;
  ctx.lineWidth = w + 1; ctx.strokeStyle = boots;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(foot[0], foot[1]); ctx.stroke();
  ctx.fillStyle = boots; ctx.fillRect(foot[0] - 2, foot[1] - 1.5, 6, 3);
}

function hairBack(ctx, look, head) {
  if (look.hairStyle !== 'long' && look.hairStyle !== 'braid') return;
  ctx.fillStyle = look.hairColor;
  if (look.hairStyle === 'long') {
    ctx.beginPath(); ctx.moveTo(-6, -26); ctx.quadraticCurveTo(-11, -14, -9, -4); ctx.lineTo(-3, -6); ctx.quadraticCurveTo(-4, -16, -1, -24); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(-8, -22, 4, 6);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-7 - i * .6, -14 + i * 4, 2.2 - i * .2, 0, Math.PI * 2); ctx.fill(); }
  }
}

function hairFront(ctx, look, headKind) {
  const s = look.hairStyle; if (s === 'none') return;
  ctx.fillStyle = look.hairColor;
  if (headKind === 'none' || headKind === 'crown') {
    // full top of the head visible
    ctx.beginPath(); ctx.moveTo(-7, -21); ctx.quadraticCurveTo(-8, -30, 0, -30); ctx.quadraticCurveTo(8, -30, 7, -23); ctx.lineTo(6, -25); ctx.lineTo(-5, -25); ctx.lineTo(-5, -20); ctx.closePath(); ctx.fill();
    if (s === 'swept') { ctx.beginPath(); ctx.moveTo(-2, -29); ctx.quadraticCurveTo(9, -31, 9, -23); ctx.lineTo(5, -25); ctx.closePath(); ctx.fill(); }
    if (s === 'short') { ctx.fillRect(3, -26, 4, 2); }
    return;
  }
  if (headKind === 'helm') return;
  // fringe peeking out under the hood's front edge
  if (s === 'swept') { ctx.beginPath(); ctx.moveTo(-1, -26); ctx.lineTo(7, -25); ctx.lineTo(6, -21); ctx.lineTo(2, -24); ctx.closePath(); ctx.fill(); }
  else ctx.fillRect(0, -26, 6, 3);
}

function headGear(ctx, head, wraith) {
  if (head.kind === 'hood') {
    ctx.fillStyle = wraith ? 'rgba(90,120,220,.5)' : head.color;
    ctx.beginPath(); ctx.moveTo(-8, -25); ctx.quadraticCurveTo(-1, -35, 8, -25); ctx.lineTo(8, -21); ctx.quadraticCurveTo(-2, -24, -8, -14); ctx.closePath(); ctx.fill();
    if (head.trim) { ctx.strokeStyle = head.trim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8, -25); ctx.quadraticCurveTo(-1, -35, -8, -25); ctx.stroke(); }
  } else if (head.kind === 'helm') {
    ctx.fillStyle = head.color;
    ctx.beginPath(); ctx.moveTo(-7, -17); ctx.lineTo(-7, -26); ctx.quadraticCurveTo(0, -35, 8, -26); ctx.lineTo(8, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = head.trim; ctx.fillRect(-7, -27, 15, 2); ctx.fillRect(4, -26, 2, 9);
    ctx.fillStyle = '#0a0a10'; ctx.fillRect(0, -22, 8, 2.5);              // visor slit
  } else if (head.kind === 'crown') {
    ctx.fillStyle = head.color; ctx.fillRect(-6, -29, 13, 3);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-6 + i * 4, -29); ctx.lineTo(-4.5 + i * 4, -34); ctx.lineTo(-3 + i * 4, -29); ctx.fill(); }
    ctx.fillStyle = head.trim; ctx.fillRect(0, -28, 2, 1.5);
  }
}

function torso(ctx, chest) {
  ctx.fillStyle = chest.body; ctx.fillRect(-8, -14, 16, 25);
  if (chest.kind === 'robe') { ctx.beginPath(); ctx.moveTo(-9, 6); ctx.lineTo(9, 6); ctx.lineTo(11, 16); ctx.lineTo(-11, 16); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = chest.light; ctx.fillRect(-6, -12, 6, 20);
  if (chest.kind === 'mail') {
    ctx.fillStyle = 'rgba(20,20,26,.55)';
    for (let y = -12; y < 8; y += 3) for (let x = -7 + (y & 1) * 1.5; x < 7; x += 3) ctx.fillRect(x, y, 1.2, 1.2);
  } else if (chest.kind === 'plate') {
    ctx.fillStyle = chest.light; ctx.beginPath(); ctx.moveTo(-7, -13); ctx.lineTo(7, -13); ctx.lineTo(6, 2); ctx.lineTo(0, 6); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = chest.trim; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 5); ctx.stroke();
  } else if (chest.kind === 'robe') {
    ctx.strokeStyle = chest.trim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(2, 15); ctx.stroke();
  }
  ctx.fillStyle = chest.trim; ctx.fillRect(-8, 7, 16, 3);                 // belt
  const big = chest.kind === 'plate' ? 2 : 0;
  ctx.fillStyle = chest.pauldron; ctx.fillRect(-11 - big, -15 - big, 8 + big, 7 + big); ctx.fillRect(3, -15 - big, 8 + big, 7 + big);
  ctx.fillStyle = chest.trim; ctx.fillRect(-11 - big, -15 - big, 8 + big, 2); ctx.fillRect(3, -15 - big, 8 + big, 2);
}

function face(ctx, look) {
  ctx.fillStyle = look.skin; ctx.fillRect(-5, -26, 11, 12);
  ctx.save(); ctx.shadowColor = look.eyes; ctx.shadowBlur = 4;
  ctx.fillStyle = look.eyes; ctx.fillRect(0, -21, 3, 2); ctx.fillRect(4, -21, 2, 2);
  ctx.restore();
}

// Weapon in the main hand at angle `ang` (0 = forward). Returns nothing; draws blade/shaft.
function weapon(ctx, w, ang, len, live, heavy) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const hx = SHOULDER.x + c * ARM, hy = SHOULDER.y + s * ARM;
  ctx.lineCap = 'round';
  if (w.type === 'scythe') {
    // shaft runs through the hand, curved blade at the far end bending back
    ctx.strokeStyle = w.guard; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - c * 14, hy - s * 14); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke();
    const tx = hx + c * len, ty = hy + s * len, back = ang - Math.PI / 2;
    ctx.save(); if (live) { ctx.shadowColor = w.trail[0]; ctx.shadowBlur = 14; }
    ctx.fillStyle = live ? '#f4fbff' : w.blade;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(back) * 18 + c * 6, ty + Math.sin(back) * 18 + s * 6, tx + Math.cos(back) * 24 - c * 14, ty + Math.sin(back) * 24 - s * 14);
    ctx.quadraticCurveTo(tx + Math.cos(back) * 12 + c * 1, ty + Math.sin(back) * 12 + s * 1, tx - c * 3, ty - s * 3);
    ctx.closePath(); ctx.fill(); ctx.restore();
    return { hx, hy };
  }
  ctx.save();
  if (live || w.glow) { ctx.shadowColor = w.glow || '#ffaa00'; ctx.shadowBlur = live ? 14 : 6; }
  ctx.strokeStyle = live ? '#fff4e0' : w.blade; ctx.lineWidth = heavy ? 4 : w.type === 'daggers' ? 2.6 : 3;
  ctx.beginPath(); ctx.moveTo(hx + c * 3, hy + s * 3); ctx.lineTo(hx + c * len, hy + s * len); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = w.guard; ctx.lineWidth = 3;
  const gw = w.type === 'daggers' ? 3 : 5;
  ctx.beginPath(); ctx.moveTo(hx + c * 3 - s * gw, hy + s * 3 + c * gw); ctx.lineTo(hx + c * 3 + s * gw, hy + s * 3 - c * gw); ctx.stroke();
  ctx.strokeStyle = '#3a2a1a';
  ctx.beginPath(); ctx.moveTo(hx - c * 3, hy - s * 3); ctx.lineTo(hx + c * 2, hy + s * 2); ctx.stroke();
  return { hx, hy };
}

function slashTrail(ctx, p, w, ang, len) {
  const a = p.atk; if (!a || a.def.id === 'plunge' || a.t < a.def.a0) return;
  const d = a.def, sg = Math.sign(d.to - d.from), start = d.from - sg * .4;
  const fade = a.t <= d.a1 ? 1 : Math.max(0, 1 - (a.t - d.a1) / 120);
  if (fade <= 0) return;
  const rO = ARM + len + 5, rI = rO - (d.heavy ? 28 : w.type === 'daggers' ? 12 : 18), ccw = ang < start;
  const [glow, core] = d.heavy && w.type === 'sword' && !w.glow ? ['#ff9a3a', '#fff1c9'] : w.trail;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = .6 * fade; ctx.fillStyle = glow; ctx.shadowColor = glow; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(SHOULDER.x, SHOULDER.y, rO, start, ang, ccw); ctx.arc(SHOULDER.x, SHOULDER.y, rI, ang, start, !ccw); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = .95 * fade; ctx.strokeStyle = core; ctx.lineWidth = 2.5; ctx.shadowBlur = 6;
  const tail = Math.abs(ang - start) > 1 ? ang - (ccw ? -1 : 1) : start;
  ctx.beginPath(); ctx.arc(SHOULDER.x, SHOULDER.y, rO, tail, ang, ccw); ctx.stroke();
  ctx.restore();
}

// p: hero state (dir, squash, flip, lean, vx, vy, onGround, dashing, plunging, atk, runPhase, animT, wraith, swordAngle())
// kit: resolved loadout { look, gear }
export function drawHero(ctx, sx, y, p, kit, { shadow = true } = {}) {
  const { look, gear } = kit, W = p.wraith;
  const w = gear.weapon, chest = gear.chest, cloak = gear.cloak, head = gear.head;
  ctx.save();
  ctx.globalAlpha = W ? (.5 + Math.sin(p.animT * .4) * .3) : 1;
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, y + 20, 12 + p.squash * 4, 3, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(sx, y); ctx.scale(p.dir, 1);
  const sq = p.squash; ctx.translate(0, 19); ctx.scale(1 + sq * .22, 1 - sq * .22); ctx.translate(0, -19);
  if (p.flip > 0) ctx.rotate((1 - p.flip) * Math.PI * 2);
  ctx.rotate(p.lean);

  const run = p.onGround && Math.abs(p.vx) > .8 && !p.atk, ph = p.runPhase;
  let f1, f2;
  if (p.dashing) { f1 = [-10, 17]; f2 = [5, 19]; }
  else if (!p.onGround) { f1 = [-6, 14]; f2 = [5, 12]; }
  else if (run) { f1 = [Math.sin(ph) * 9, 19 - Math.max(0, Math.cos(ph)) * 6]; f2 = [-Math.sin(ph) * 9, 19 - Math.max(0, -Math.cos(ph)) * 6]; }
  else if (p.atk) { f1 = [-8, 19]; f2 = [8, 19]; }
  else { f1 = [-4, 19]; f2 = [4, 19]; }
  const pants = W ? 'rgba(80,110,200,.5)' : gear.feet.pants, boots = W ? 'rgba(80,110,200,.5)' : gear.feet.color;

  // off-hand dagger rides behind the body
  const ang = p.swordAngle();
  const len = p.atk ? p.atk.def.blade : (w.type === 'scythe' ? 40 : w.type === 'daggers' ? 20 : 32);
  if (w.type === 'daggers') {
    const oa = ang + (p.atk ? .9 : .5), c = Math.cos(oa), s = Math.sin(oa), ox = -6, oy = -9;
    ctx.strokeStyle = chest.body; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + c * 8, oy + s * 8); ctx.stroke();
    ctx.strokeStyle = w.blade; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(ox + c * 10, oy + s * 10); ctx.lineTo(ox + c * 26, oy + s * 26); ctx.stroke();
  }

  // cloak reacts to speed and falling
  if (cloak.color) {
    const drag = Math.min(14, Math.abs(p.vx) * 2.6 + (p.dashing ? 8 : 0));
    const capeY = 21 - Math.max(0, Math.min(10, p.vy)) * 1.3 + Math.sin(p.animT * .18) * 1.2;
    ctx.save(); if (cloak.alpha) ctx.globalAlpha *= cloak.alpha;
    ctx.fillStyle = W ? 'rgba(100,150,255,.35)' : cloak.color;
    ctx.beginPath(); ctx.moveTo(8, -15); ctx.lineTo(9, 14);
    ctx.quadraticCurveTo(-2, 23, -13 - drag + Math.sin(p.animT * .2) * 2, capeY);
    ctx.quadraticCurveTo(-19 - drag * .6, 2, -10, -15); ctx.closePath(); ctx.fill();
    if (cloak.lining) { ctx.strokeStyle = cloak.lining; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.restore();
  }
  hairBack(ctx, look);
  leg(ctx, [-2, 8], [f2[0] - 1, f2[1]], W ? pants : shade(pants, .55), W ? boots : shade(boots, .6), 4.2);

  leg(ctx, [2, 8], [f1[0] + 1, f1[1]], W ? pants : shade(pants, 1.35), boots, 4.5);
  torso(ctx, chest);
  face(ctx, look);
  headGear(ctx, head, W);
  hairFront(ctx, look, head.kind);
  if (head.kind === 'helm') { ctx.save(); ctx.shadowColor = look.eyes; ctx.shadowBlur = 5; ctx.fillStyle = look.eyes; ctx.fillRect(2, -21.5, 2, 1.5); ctx.fillRect(5, -21.5, 2, 1.5); ctx.restore(); }

  slashTrail(ctx, p, w, ang, len);
  if (p.plunging) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,200,100,.6)'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -30); ctx.lineTo(i * 8, -52 - Math.random() * 12); ctx.stroke(); }
    ctx.restore();
  }
  // arm (sleeve in chest colour, glove at the hand) + weapon
  const c = Math.cos(ang), s = Math.sin(ang), hx = SHOULDER.x + c * ARM, hy = SHOULDER.y + s * ARM;
  ctx.lineCap = 'round'; ctx.strokeStyle = chest.body; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(SHOULDER.x, SHOULDER.y); ctx.lineTo(hx, hy); ctx.stroke();
  const live = p.atk && ((p.atk.t >= p.atk.def.a0 && p.atk.t <= p.atk.def.a1) || p.plunging);
  weapon(ctx, w, ang, len, live, p.atk && p.atk.def.heavy);
  ctx.fillStyle = gear.hands.color; ctx.beginPath(); ctx.arc(hx, hy, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

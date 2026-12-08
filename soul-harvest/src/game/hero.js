// Soul Harvest — the hooded knight, drawn from his look + equipment.
// Local space: facing right (+x forward, +y down), body center at (0,0), feet at y = 19.

const SHOULDER = { x: 2, y: -8 }, ARM = 9;
const LIFT = 6, HEAD_S = .8;   // upper body sits higher (longer legs); head scaled to adult proportions

function shade(hex, f) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16), c = k => Math.round(((n >> k) & 255) * f);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}

// Two-segment leg: hip -> knee -> foot, knee always bends forward. Boot covers the shin's lower part.
function leg(ctx, hip, foot, pants, boots, w) {
  const SEG = 9.3, dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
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

function hairBack(ctx, look) {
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
    const col = wraith ? 'rgba(90,120,220,.5)' : head.color;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-7, -21);
    ctx.quadraticCurveTo(-7.5, -33, 1, -31.5); ctx.quadraticCurveTo(7.5, -30.5, 7.2, -25);   // crown + brim
    ctx.lineTo(5, -25.6); ctx.quadraticCurveTo(-.2, -26, -1, -20.5);                          // brim edge over the forehead
    ctx.quadraticCurveTo(-2, -15, 1.5, -12.5); ctx.lineTo(-6, -12); ctx.quadraticCurveTo(-9, -16, -7, -21);
    ctx.closePath(); ctx.fill();
    if (!wraith) { ctx.strokeStyle = shade(head.color, .55); ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(5, -25.6); ctx.quadraticCurveTo(-.2, -26, -1, -20.5); ctx.quadraticCurveTo(-2, -15, 1.5, -12.5); ctx.stroke(); }
    if (head.trim) { ctx.strokeStyle = head.trim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-7, -21); ctx.quadraticCurveTo(-7.5, -33, 1, -31.5); ctx.quadraticCurveTo(7.5, -30.5, 7.2, -25); ctx.stroke(); }
  } else if (head.kind === 'helm') {
    ctx.fillStyle = head.color;
    ctx.beginPath(); ctx.moveTo(-7, -16); ctx.lineTo(-7, -25); ctx.quadraticCurveTo(0, -34, 7.5, -25); ctx.lineTo(7.5, -17); ctx.quadraticCurveTo(5, -14, 1, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = head.trim; ctx.fillRect(-7, -26, 14.5, 2); ctx.fillRect(3.5, -25, 2, 10);
    ctx.fillStyle = '#0a0a10'; ctx.fillRect(.5, -22, 7, 2.5);                 // visor slit
  } else if (head.kind === 'crown') {
    ctx.fillStyle = head.color; ctx.fillRect(-5.5, -28.5, 12, 2.6);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-5.5 + i * 3.8, -28.5); ctx.lineTo(-4 + i * 3.8, -33); ctx.lineTo(-2.5 + i * 3.8, -28.5); ctx.fill(); }
    ctx.fillStyle = head.trim; ctx.fillRect(0, -27.8, 2, 1.4);
  }
}

function torsoPath(ctx) {
  ctx.beginPath(); ctx.moveTo(-7.5, -14); ctx.lineTo(7, -14);
  ctx.quadraticCurveTo(9.6, -7, 6.6, 1); ctx.lineTo(6.8, 10); ctx.lineTo(-6.6, 10); ctx.lineTo(-6.4, 1);
  ctx.quadraticCurveTo(-8.6, -6, -7.5, -14); ctx.closePath();
}

function torso(ctx, chest, breath) {
  if (chest.kind === 'robe') { ctx.fillStyle = chest.body; ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(7, 6); ctx.lineTo(10, 16 + LIFT); ctx.lineTo(-10, 16 + LIFT); ctx.closePath(); ctx.fill(); }
  ctx.save();
  ctx.translate(0, 10); ctx.scale(1 + breath * .025, 1 + breath * .03); ctx.translate(0, -10);   // chest swells on the in-breath
  torsoPath(ctx); ctx.fillStyle = chest.body; ctx.fill();
  ctx.clip();
  ctx.fillStyle = chest.light; ctx.beginPath(); ctx.ellipse(2.5, -6, 4.6, 7.5, .15, 0, Math.PI * 2); ctx.fill();   // light on the chest
  ctx.fillStyle = shade(chest.body, .7); ctx.fillRect(-8, -14, 3, 24);                                           // shadowed back
  if (chest.kind === 'mail') {
    ctx.fillStyle = 'rgba(20,20,26,.5)';
    for (let y = -13; y < 9; y += 2.6) for (let x = -8 + ((y * 10) & 1) * 1.3; x < 9; x += 2.6) ctx.fillRect(x, y, 1.1, 1.1);
  } else if (chest.kind === 'plate') {
    ctx.fillStyle = chest.light; ctx.beginPath(); ctx.moveTo(-5, -13); ctx.lineTo(7, -13); ctx.quadraticCurveTo(9, -5, 5.5, 3); ctx.lineTo(0, 5); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = chest.trim; ctx.lineWidth = .9; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2.5, -12); ctx.quadraticCurveTo(4, -4, 2, 4); ctx.stroke();
  } else if (chest.kind === 'robe') {
    ctx.strokeStyle = chest.trim; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(4, -14); ctx.quadraticCurveTo(5.5, -4, 3, 10); ctx.stroke();
  } else {
    ctx.strokeStyle = shade(chest.body, .6); ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(4.5, -13); ctx.quadraticCurveTo(6, -5, 4, 6); ctx.stroke();   // tunic seam
  }
  ctx.restore();
  ctx.fillStyle = chest.trim; ctx.fillRect(-6.8, 6, 13.8, 2.6);                      // belt
  ctx.fillStyle = shade(chest.trim, 1.3); ctx.fillRect(3.5, 5.6, 3, 3.4);             // buckle
  pauldron(ctx, chest, -4.5, -12.5, .85);                                              // far shoulder
}

function pauldron(ctx, chest, x, y, f) {
  const big = chest.kind === 'plate' ? 1.4 : 1;
  ctx.fillStyle = shade(chest.pauldron, f); ctx.beginPath(); ctx.ellipse(x, y, 4.3 * big, 3.3 * big, -.15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = chest.trim; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 4.3 * big, 3.3 * big, -.15, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
}

function face(ctx, look, t, headY) {
  const skin = look.skin, dark = shade(skin, .78);
  ctx.save(); ctx.translate(0, headY);
  ctx.fillStyle = dark; ctx.fillRect(-1.6, -15.5, 4.2, 3.5);                           // neck
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(.6, -20.6, 5.5, 6.1, 0, 0, Math.PI * 2); ctx.fill();   // skull
  ctx.beginPath(); ctx.moveTo(1, -16.5); ctx.quadraticCurveTo(5.8, -16.2, 5.6, -14.8); ctx.lineTo(1.5, -14.3); ctx.closePath(); ctx.fill();   // jaw / chin
  ctx.beginPath(); ctx.moveTo(5.7, -21.2); ctx.lineTo(7.4, -18.6); ctx.lineTo(5.6, -18.2); ctx.closePath(); ctx.fill();                     // nose
  ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(-2.2, -19.8, 1.4, 2, 0, 0, Math.PI * 2); ctx.fill();                                  // ear
  ctx.fillStyle = shade(skin, .9); ctx.beginPath(); ctx.ellipse(-1.2, -18, 3, 3.4, 0, 0, Math.PI * 2); ctx.fill();                        // cheek shadow
  ctx.strokeStyle = shade(skin, .55); ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(3.4, -16.4); ctx.lineTo(5.2, -16.6); ctx.stroke(); // mouth
  ctx.strokeStyle = shade(look.hairColor, 1); ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(1.8, -23); ctx.lineTo(5.6, -23.2); ctx.stroke();   // brow
  const blink = (t % 230) < 7;
  ctx.save(); ctx.shadowColor = look.eyes; ctx.shadowBlur = 3; ctx.fillStyle = look.eyes;
  if (blink) { ctx.fillRect(2, -21, 1.6, .5); ctx.fillRect(4.4, -21, 1.8, .5); }
  else { ctx.fillRect(2.2, -21.6, 1.3, 1.4); ctx.fillRect(4.6, -21.6, 1.5, 1.5); }
  ctx.restore();
  ctx.restore();
}

// Two-segment arm; elbow bends to the side that keeps it below / behind the hand.
function armTo(ctx, sh, hand, sleeve, glove, w) {
  const SEG = 5.2, dx = hand[0] - sh[0], dy = hand[1] - sh[1], d = Math.min(Math.hypot(dx, dy), SEG * 2 - .01);
  const h = Math.sqrt(SEG * SEG - (d / 2) * (d / 2)), n = Math.hypot(dx, dy) || 1;
  const elbow = [sh[0] + dx / 2 - dy / n * h, sh[1] + dy / 2 + dx / n * h];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = sleeve; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(elbow[0], elbow[1]); ctx.lineTo(hand[0], hand[1]); ctx.stroke();
  ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(hand[0], hand[1], 2.3, 0, Math.PI * 2); ctx.fill();
}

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
  const idle = p.onGround && !run && !p.atk && !p.dashing;
  // breathing (idle) and stride bob (running) lift the upper body; legs stay planted
  const breath = idle ? (Math.sin(p.animT * .045) + 1) / 2 : run ? .4 : 0;
  const upY = idle ? -breath * .9 : run ? -Math.abs(Math.sin(ph)) * 1.5 : 0;
  const headY = idle ? -breath * .25 + Math.sin(p.animT * .045 - .6) * .15 : 0;
  let f1, f2;
  if (p.dashing) { f1 = [-10, 17]; f2 = [5, 19]; }
  else if (!p.onGround) { f1 = [-6, 14]; f2 = [5, 12]; }
  else if (run) { f1 = [Math.sin(ph) * 11, 19 - Math.max(0, Math.cos(ph)) * 7]; f2 = [-Math.sin(ph) * 11, 19 - Math.max(0, -Math.cos(ph)) * 7]; }
  else if (p.atk) { f1 = [-8, 19]; f2 = [8, 19]; }
  else { f1 = [-4, 19]; f2 = [4, 19]; }
  const pants = W ? 'rgba(80,110,200,.5)' : gear.feet.pants, boots = W ? 'rgba(80,110,200,.5)' : gear.feet.color;
  const sleeve = W ? 'rgba(80,110,200,.5)' : chest.body, glove = W ? 'rgba(120,150,230,.6)' : gear.hands.color;
  const ang = p.swordAngle();
  const len = p.atk ? p.atk.def.blade : (w.type === 'scythe' ? 40 : w.type === 'daggers' ? 20 : 32);
  const upper = fn => { ctx.save(); ctx.translate(0, upY - LIFT); fn(); ctx.restore(); };
  const headSpace = fn => { ctx.save(); ctx.translate(.6, -14); ctx.scale(HEAD_S, HEAD_S); ctx.translate(-.6, 14); fn(); ctx.restore(); };

  // cloak hangs from the shoulders and reacts to speed and falling
  if (cloak.color) upper(() => {
    const drag = Math.min(14, Math.abs(p.vx) * 2.6 + (p.dashing ? 8 : 0));
    const capeY = 21 + LIFT - upY - Math.max(0, Math.min(10, p.vy)) * 1.3 + Math.sin(p.animT * .18) * 1.2 + (idle ? breath * .6 : 0);
    ctx.save(); if (cloak.alpha) ctx.globalAlpha *= cloak.alpha;
    ctx.fillStyle = W ? 'rgba(100,150,255,.35)' : cloak.color;
    ctx.beginPath(); ctx.moveTo(7, -15); ctx.lineTo(8, 14 + LIFT);
    ctx.quadraticCurveTo(-2, 23, -13 - drag + Math.sin(p.animT * .2) * 2, capeY);
    ctx.quadraticCurveTo(-19 - drag * .6, 2, -9, -15); ctx.closePath(); ctx.fill();
    if (cloak.lining) { ctx.strokeStyle = cloak.lining; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.restore();
  });

  // far arm swings opposite the near leg; holds the second dagger
  upper(() => {
    let a;
    if (p.dashing) a = 2.6; else if (p.plunging) a = .4; else if (!p.onGround) a = p.vy < 0 ? .5 : 1.0;
    else if (p.atk) a = 2.3; else if (run) a = 1.57 - Math.sin(ph) * .75; else a = 1.66 + breath * .05;
    const sh = [-3.5, -11], hand = [sh[0] + Math.cos(a) * 8.6, sh[1] + Math.sin(a) * 8.6 + .5];
    const darkSleeve = W ? sleeve : shade(chest.body, .65);
    armTo(ctx, sh, hand, darkSleeve, W ? glove : shade(gear.hands.color, .7), 3.4);
    if (w.type === 'daggers') {
      const oa = ang + (p.atk ? .9 : .5), c = Math.cos(oa), s = Math.sin(oa);
      ctx.strokeStyle = w.blade; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(hand[0] + c * 2, hand[1] + s * 2); ctx.lineTo(hand[0] + c * 17, hand[1] + s * 17); ctx.stroke();
    }
    headSpace(() => hairBack(ctx, look));
  });

  leg(ctx, [-2, 8 - LIFT], [f2[0] - 1, f2[1]], W ? pants : shade(pants, .55), W ? boots : shade(boots, .6), 4.2);
  leg(ctx, [2, 8 - LIFT], [f1[0] + 1, f1[1]], W ? pants : shade(pants, 1.35), boots, 4.5);

  ctx.save(); ctx.translate(0, upY - LIFT);
  torso(ctx, W ? { ...chest, body: sleeve, light: sleeve } : chest, breath);
  headSpace(() => {
    face(ctx, look, p.animT, headY);
    ctx.save(); ctx.translate(0, headY);
    headGear(ctx, head, W);
    hairFront(ctx, look, head.kind);
    if (head.kind === 'helm') { ctx.save(); ctx.shadowColor = look.eyes; ctx.shadowBlur = 4; ctx.fillStyle = look.eyes; ctx.fillRect(2, -21.3, 1.8, 1.3); ctx.fillRect(4.8, -21.3, 1.8, 1.3); ctx.restore(); }
    ctx.restore();
  });

  slashTrail(ctx, p, w, ang, len);
  if (p.plunging) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,200,100,.6)'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -30); ctx.lineTo(i * 8, -52 - Math.random() * 12); ctx.stroke(); }
    ctx.restore();
  }
  // weapon arm (upper arm + forearm), weapon, then the near shoulder plate over it
  const c = Math.cos(ang), sn = Math.sin(ang), hx = SHOULDER.x + c * ARM, hy = SHOULDER.y + sn * ARM;
  const live = p.atk && ((p.atk.t >= p.atk.def.a0 && p.atk.t <= p.atk.def.a1) || p.plunging);
  weapon(ctx, w, ang, len, live, p.atk && p.atk.def.heavy);
  armTo(ctx, [SHOULDER.x - 1, SHOULDER.y - 3.5], [hx, hy], sleeve, glove, 3.8);
  if (!W) pauldron(ctx, chest, 2.5, -12, 1);
  ctx.restore();
  ctx.restore();
}

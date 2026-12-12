// Distinct bodies for the regional variants. Each variant keeps its base creature's moves (so players can read
import { glow } from './enemy.js';

// its attacks), but gets its own silhouette: parts drawn behind (`under`) and on top of (`over`) the base body,
// plus its own size and posture. Coordinates are the enemy's local, right-facing space (see the base draw()).
//
// Reference points — skeleton: skull (0,-22) · ribs y -8..2 · hips 13.  bat: body (0,2) · wings ±30.
// ghost: crown (0,-20) · eyes (±4,-6) · hem y 8.  knight: helm y -22..-10 · torso ±13 · shield (-12,-2).
// necromancer: hood tip (0,-34) · robe y -20..16 · staff x 14.  gargoyle: head y -18..-6 · body ±14 · wings ±32.


const T = e => e.animT || 0;
function poly(ctx, pts, fill, stroke, lw = 1) {
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
// a spike from (x,y) pointing at angle a
function spike(ctx, x, y, a, len, w, col) {
  const nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
  poly(ctx, [[x + nx, y + ny], [x + Math.cos(a) * len, y + Math.sin(a) * len], [x - nx, y - ny]], col);
}
function gear(ctx, x, y, r, teeth, col, rot, hole = '#1a1208') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * Math.PI * 2, rr = i % 2 ? r : r * 1.3; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(0, 0, r * .4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function halo(ctx, x, y, rx, ry, col, a = .9) { ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); glow(x, y, col, rx * .9, .25); }
function leaf(ctx, x, y, a, s, col) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * .6, -s * .45, s, 0); ctx.quadraticCurveTo(s * .6, s * .45, 0, 0); ctx.fill(); ctx.restore(); }
function vine(ctx, pts, col, lw = 1.6) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
function wingShape(ctx, side, col, span = 14, lift = 0) {   // small feathered wing behind a body
  ctx.save(); ctx.scale(side, 1); ctx.rotate(lift); ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(6, -10); ctx.quadraticCurveTo(span + 8, -22, span + 12, -4); ctx.lineTo(span + 4, -6); ctx.lineTo(span + 6, 2); ctx.lineTo(span - 2, -1); ctx.lineTo(span - 1, 6); ctx.quadraticCurveTo(12, 0, 6, -4); ctx.fill(); ctx.restore();
}
function cracks(ctx, pts, col, lw = 1) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (const seg of pts) seg.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }

export const BODIES = {
  // ── skeletons ──
  bramble_husk: { scale: 1.08,
    under(ctx) { leaf(ctx, -9, -10, -2.4, 9, '#3a6a1a'); leaf(ctx, 9, -10, -.7, 9, '#4a7a22'); },
    over(ctx, e) {
      vine(ctx, [[-9, -9], [-2, -4], [7, -8], [3, 0], [-6, 2], [2, 8], [-3, 14]], '#2a5a14', 2);           // vines wrapped round the ribs
      for (const [x, y, a] of [[-6, -6, -2.2], [5, -5, -.9], [-3, 3, 2.6], [4, 9, .4], [-10, -12, -2.6], [10, -12, -.5]]) spike(ctx, x, y, a, 5, 2, '#9ac85a');
      leaf(ctx, -4, -30, -2.0, 8, '#5a9a2a'); leaf(ctx, 2, -31, -1.2, 9, '#6aaa32'); leaf(ctx, 5, -29, -.4, 7, '#4a8a22');   // a mossy crown
      if (T(e) % 90 < 2) glow(0, -22, '#9aff5a', 6, .5);
    } },
  crypt_ghoul: { lean: .22, scale: .96,                                                // hunched forward, long claws, hanging jaw
    under(ctx) { poly(ctx, [[-10, -30], [8, -30], [12, -14], [6, 4], [-12, 6], [-14, -14]], 'rgba(40,46,36,.85)'); },   // a grave shroud draped over its back
    over(ctx, e) {
      ctx.fillStyle = '#5a5e4a'; ctx.fillRect(-4, -15, 10, 3);                              // hanging jaw
      ctx.fillStyle = '#e8e4c8'; for (let i = 0; i < 4; i++) ctx.fillRect(-3 + i * 2.5, -15, 1.2, 2);
      ctx.strokeStyle = '#c8c8a8'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      for (const s of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(-8, 1); ctx.quadraticCurveTo(-12 + s * 2, 6, -11 + s * 3, 10); ctx.stroke(); }   // claws on the free hand
      const drip = (T(e) * .6) % 14; ctx.fillStyle = 'rgba(200,255,120,.6)'; ctx.fillRect(1, -12 + drip, 1.5, 3);
    } },
  rot_walker: { scale: 1.12,
    under(ctx) { ctx.fillStyle = '#5a6a30'; ctx.beginPath(); ctx.ellipse(1, 2, 11, 10, 0, 0, Math.PI * 2); ctx.fill(); },   // a bloated rotting belly behind the ribs
    over(ctx, e) {
      const p = 1 + Math.sin(T(e) * .08) * .12;
      for (const [x, y, r] of [[-5, 4, 3.2], [4, 0, 2.6], [1, 9, 2.2], [-8, -4, 2], [6, -24, 2.2]]) { ctx.fillStyle = '#9acc33'; ctx.beginPath(); ctx.arc(x, y, r * p, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ddff88'; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, r * .35, 0, Math.PI * 2); ctx.fill(); }
      const d = (T(e) * .5) % 18; ctx.fillStyle = 'rgba(170,255,68,.7)'; ctx.beginPath(); ctx.arc(-5, 6 + d, 1.4, 0, Math.PI * 2); ctx.fill();
      glow(0, 2, '#aaff44', 14, .12);
    } },
  tinker_bones: {
    over(ctx, e) {
      gear(ctx, 0, -3, 5, 8, '#d8a040', T(e) * .05);                                        // a spinning cog for a heart
      gear(ctx, -9, -12, 3.5, 6, '#b88830', -T(e) * .07);                                   // cog shoulder
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-6, -30); ctx.stroke();   // exhaust pipe
      if (T(e) % 40 < 20) { ctx.fillStyle = 'rgba(200,200,200,.35)'; ctx.beginPath(); ctx.arc(-6, -33 - (T(e) % 20) * .4, 2.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#3a2a10'; ctx.fillRect(-7, -26, 15, 3);                              // goggle strap
      ctx.fillStyle = '#ffcc33'; ctx.beginPath(); ctx.arc(5, -24, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#5a3a00'; ctx.beginPath(); ctx.arc(5, -24, 1.6, 0, Math.PI * 2); ctx.fill();
    } },
  frost_skeleton: { scale: 1.06,
    over(ctx, e) {
      for (const [x, a, l] of [[-6, -1.9, 9], [-2, -1.65, 12], [2, -1.5, 13], [6, -1.25, 9]]) spike(ctx, x, -29, a, l, 3, '#e8f8ff');   // an icicle crown
      for (const s of [-1, 1]) { spike(ctx, s * 9, -10, s > 0 ? -.6 : -2.5, 9, 3.5, '#bfeaff'); spike(ctx, s * 9, -10, s > 0 ? -.2 : -2.9, 6, 3, '#9fe0ff'); }   // frozen shoulders
      ctx.fillStyle = 'rgba(200,240,255,.35)'; ctx.fillRect(-10, -9, 20, 12);                // rime crusted on the ribs
      if (T(e) % 50 < 2) glow(0, -10, '#cfefff', 18, .35);
    } },
  void_husk: {
    under(ctx, e) { glow(0, -4, '#8a2aff', 22, .25 + Math.sin(T(e) * .06) * .08); },
    over(ctx, e) {
      for (const s of [-1, 1]) { ctx.strokeStyle = '#2a0a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * 5, -29); ctx.quadraticCurveTo(s * 13, -36, s * 9, -44); ctx.stroke(); }   // curled horns
      cracks(ctx, [[[0, -30], [-2, -24], [1, -19]], [[-4, -6], [-1, -1], [-4, 4]]], '#d080ff', 1.2);
      for (let i = 0; i < 3; i++) { const a = T(e) * .04 + i * 2.1; glow(Math.cos(a) * 14, -6 + Math.sin(a) * 8, '#cc44ff', 3, .9); }   // void motes orbiting
    } },

  // ── bats ──
  briar_bat: { scale: 1.1,
    over(ctx, e) {
      const fl = Math.sin(T(e) * .35) * .45;
      for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s * fl * (s > 0 ? -1 : 1)); for (const [x, y] of [[10, -9], [18, -10], [25, -5], [28, 3]]) spike(ctx, s * x, y, s > 0 ? -1.2 : Math.PI + 1.2, 5, 2, '#9ac85a'); ctx.restore(); }   // thorny wing edges
      leaf(ctx, 0, 8, 1.6, 10, '#3a6a1a'); leaf(ctx, -2, 9, 2.2, 8, '#4a7a22');                // a leafy tail
    } },
  plague_bat: { scale: 1.15,
    under(ctx, e) { ctx.fillStyle = '#3a5014'; ctx.beginPath(); ctx.ellipse(0, 5, 11, 10 + Math.sin(T(e) * .1), 0, 0, Math.PI * 2); ctx.fill(); },   // bloated body
    over(ctx, e) {
      for (const [x, y] of [[-5, 8], [4, 10], [0, 4]]) { ctx.fillStyle = '#ccff33'; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill(); }
      for (let i = 0; i < 3; i++) { const k = ((T(e) * .02 + i / 3) % 1); ctx.fillStyle = `rgba(160,220,60,${.35 * (1 - k)})`; ctx.beginPath(); ctx.arc(-6 - k * 18, 12 + k * 6, 3 + k * 6, 0, Math.PI * 2); ctx.fill(); }   // a trail of plague gas
    } },
  brass_bat: {
    over(ctx, e) {
      const fl = Math.sin(T(e) * .35) * .45;
      for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s > 0 ? -fl : fl); ctx.strokeStyle = '#d8a040'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 22, -12); ctx.lineTo(s * 29, 4); ctx.moveTo(s * 11, -6); ctx.lineTo(s * 16, 4); ctx.stroke();   // brass ribs in the wings
        ctx.fillStyle = '#ffd27a'; for (const x of [8, 16, 24]) { ctx.beginPath(); ctx.arc(s * x, -8 + x * .3, 1, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
      ctx.save(); ctx.translate(0, -8); ctx.scale(Math.cos(T(e) * .6), 1); ctx.fillStyle = '#b88830'; ctx.fillRect(-9, -1, 18, 2); ctx.restore();   // spinning propeller
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(-1, -8, 2, 4);
    } },
  frost_bat: {
    over(ctx, e) {
      const fl = Math.sin(T(e) * .35) * .45;
      for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s > 0 ? -fl : fl); for (const x of [12, 20, 28]) spike(ctx, s * x, 4 - x * .05, Math.PI / 2, 6 + (x % 8), 2.4, '#dff4ff'); ctx.restore(); }   // icicles hanging from the wings
      spike(ctx, -3, -5, -1.9, 6, 2.5, '#bfeaff'); spike(ctx, 3, -5, -1.25, 6, 2.5, '#bfeaff');   // frosted ears
    } },
  void_bat: {
    under(ctx, e) { for (let i = 0; i < 3; i++) vine(ctx, [[0, 6], [(i - 1) * 5 + Math.sin(T(e) * .1 + i) * 3, 14], [(i - 1) * 8 + Math.sin(T(e) * .08 + i) * 4, 22]], '#3a1a5a', 1.6); },   // tendril tail
    over(ctx, e) { ctx.fillStyle = '#ff66ff'; for (const [x, y] of [[0, -4], [-5, 3], [5, 3]]) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill(); } glow(0, 0, '#aa33ff', 10, .25); } },   // extra eyes

  // ── ghosts ──
  forest_wisp: {
    over(ctx, e) {
      for (const s of [-1, 1]) vine(ctx, [[s * 5, -17], [s * 9, -26], [s * 14, -30], [s * 9, -26], [s * 11, -33]], '#6a4a22', 1.8);   // twig antlers
      leaf(ctx, -6, -18, -2.5, 7, '#5a9a2a'); leaf(ctx, 6, -18, -.6, 7, '#6aaa32');
      for (let i = 0; i < 2; i++) { const k = (T(e) * .01 + i * .5) % 1; leaf(ctx, -8 + i * 14, 10 + k * 20, k * 6, 5, `rgba(120,200,80,${1 - k})`); }   // falling leaves
    } },
  bog_wisp: {
    over(ctx, e) {
      for (let i = 0; i < 4; i++) vine(ctx, [[-9 + i * 6, 6], [-10 + i * 6 + Math.sin(T(e) * .07 + i) * 3, 16], [-9 + i * 6 + Math.sin(T(e) * .06 + i) * 4, 24]], 'rgba(140,200,60,.7)', 2);   // dripping tendrils
      for (let i = 0; i < 3; i++) { const k = (T(e) * .015 + i / 3) % 1; ctx.strokeStyle = `rgba(210,255,140,${1 - k})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-6 + i * 6, -4 - k * 26, 1.5 + k * 2, 0, Math.PI * 2); ctx.stroke(); }   // rising bubbles
    } },
  spark_wisp: {
    over(ctx, e) {
      ctx.strokeStyle = '#fff6a0'; ctx.lineWidth = 1.4; const seed = Math.floor(T(e) / 4);
      for (let i = 0; i < 3; i++) { const a = seed * 1.7 + i * 2.1; let x = Math.cos(a) * 8, y = -6 + Math.sin(a) * 8; ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 3; j++) { x += Math.cos(a) * 6 + ((seed * (j + 3) * 7) % 7 - 3); y += Math.sin(a) * 6 + ((seed * (j + 5) * 5) % 7 - 3); ctx.lineTo(x, y); } ctx.stroke(); }   // crackling arcs
      spike(ctx, -3, -19, -1.9, 9, 3, '#ffe04a'); spike(ctx, 3, -19, -1.25, 9, 3, '#ffe04a');   // lightning horns
      glow(0, -4, '#ffee66', 16, .3);
    } },
  rime_wraith: { scale: 1.15,
    over(ctx, e) {
      for (const [x, a, l] of [[-7, -2.1, 8], [-3, -1.75, 11], [0, -1.57, 13], [3, -1.39, 11], [7, -1.05, 8]]) spike(ctx, x, -18, a, l, 2.6, '#f0faff');   // frozen crown
      for (let i = 0; i < 4; i++) { const a = T(e) * .03 + i * Math.PI / 2, x = Math.cos(a) * 20, y = -4 + Math.sin(a) * 9; spike(ctx, x, y + 4, -Math.PI / 2, 8, 3, 'rgba(200,240,255,.9)'); }   // orbiting ice shards
      ctx.strokeStyle = '#8aa0b0'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(-10, 2); ctx.quadraticCurveTo(0, 12, 10, 2); ctx.stroke(); ctx.setLineDash([]);   // a frozen chain
    } },
  seraph_wisp: {
    under(ctx, e) { const f = Math.sin(T(e) * .15) * .25; wingShape(ctx, -1, 'rgba(255,245,210,.85)', 12, f); wingShape(ctx, 1, 'rgba(255,245,210,.85)', 12, f); },
    over(ctx, e) { halo(ctx, 0, -25 + Math.sin(T(e) * .07), 9, 2.8, '#ffe08a'); } },
  void_wraith: { scale: 1.12,
    under(ctx, e) { ctx.save(); ctx.globalAlpha *= .5 + Math.sin(T(e) * .05) * .2; ctx.strokeStyle = '#8a2aff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -2, 22, 26, T(e) * .01, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); },   // a void ring
    over(ctx, e) {
      poly(ctx, [[-13, -4], [-11, -22], [0, -30], [11, -22], [13, -4], [8, -14], [0, -18], [-8, -14]], 'rgba(30,6,50,.92)');   // a deep hood
      ctx.fillStyle = '#ff44ff'; for (const [x, y] of [[-4, -12], [4, -12], [0, -15]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); } glow(0, -13, '#ff44ff', 8, .35);
    } },

  // ── knights ──
  brass_sentinel: { scale: 1.08,
    over(ctx, e) {
      gear(ctx, -13, -20, 6, 9, '#c89040', T(e) * .03); gear(ctx, 13, -20, 6, 9, '#c89040', -T(e) * .03);   // cog pauldrons
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2.5; for (const x of [-6, -1]) { ctx.beginPath(); ctx.moveTo(x - 6, -14); ctx.lineTo(x - 8, -30); ctx.stroke(); }   // steam stacks on its back
      if (T(e) % 30 < 15) { ctx.fillStyle = 'rgba(230,230,230,.35)'; ctx.beginPath(); ctx.arc(-13, -34 - (T(e) % 15) * .5, 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#ffcc66'; for (const [x, y] of [[-8, -6], [8, -6], [-8, 6], [8, 6]]) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }   // rivets
    } },
  frostbound_knight: {
    under(ctx, e) { poly(ctx, [[-12, -20], [12, -20], [16, 22 + Math.sin(T(e) * .1) * 2], [6, 18], [0, 24], [-6, 18], [-16, 22]], 'rgba(120,180,220,.55)'); },   // a frozen cape
    over(ctx) {
      for (const [x, a, l] of [[-10, -2.2, 9], [-4, -1.8, 12], [2, -1.5, 13], [8, -1.2, 10]]) spike(ctx, x, -22, a, l, 3.2, '#dff4ff');   // ice crest on the helm
      for (const s of [-1, 1]) spike(ctx, s * 13, -16, s > 0 ? -.4 : -2.7, 8, 4, '#bfeaff');
      ctx.fillStyle = 'rgba(220,245,255,.35)'; ctx.fillRect(-10, -6, 20, 4);
    } },
  radiant_sentinel: { scale: 1.1,
    under(ctx, e) { const f = Math.sin(T(e) * .06) * .1; wingShape(ctx, -1, '#e8d8a0', 16, f); wingShape(ctx, 1, '#e8d8a0', 16, f); poly(ctx, [[-12, -20], [12, -20], [14, 20], [-14, 20]], '#a8302a'); },   // wings and a crimson tabard
    over(ctx, e) {
      halo(ctx, 0, -30 + Math.sin(T(e) * .05), 11, 3.2, '#ffe08a');
      poly(ctx, [[-2, -22], [0, -32], [2, -22]], '#fff4d0');                                     // a crest plume
      ctx.fillStyle = '#ffd27a'; ctx.fillRect(-1, -8, 2, 14); ctx.fillRect(-5, -4, 10, 2);       // a sun cross on the chest
    } },
  abyssal_knight: { scale: 1.1,
    under(ctx, e) { poly(ctx, [[-12, -20], [12, -20], [17, 24], [10, 16], [5, 26], [0, 17], [-5, 26], [-10, 16], [-17, 24]], 'rgba(20,6,30,.9)'); glow(0, 0, '#8a2aff', 26, .18 + Math.sin(T(e) * .05) * .06); },   // a tattered cape
    over(ctx) {
      for (const s of [-1, 1]) { ctx.strokeStyle = '#1a0a24'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s * 9, -20); ctx.quadraticCurveTo(s * 20, -26, s * 18, -38); ctx.stroke(); ctx.strokeStyle = '#4a1a6a'; ctx.lineWidth = 1; ctx.stroke(); }   // horns
      for (const s of [-1, 1]) spike(ctx, s * 13, -18, s > 0 ? -.5 : -2.6, 7, 4, '#24102e');
      glow(-12, -2, '#cc44ff', 6, .5);                                                            // the void eye in its shield
    } },

  // ── casters ──
  bog_witch: {
    under(ctx) { ctx.fillStyle = '#2a3a1a'; for (const [x, y] of [[-14, 12], [-10, 16], [14, 10]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); } },   // moss clumps on the hem
    over(ctx, e) {
      poly(ctx, [[-17, -25], [17, -25], [10, -28], [5, -44], [-2, -40], [-10, -28]], '#1a2410');   // a wide, crooked witch's hat
      ctx.fillStyle = '#4a6a2a'; ctx.fillRect(-10, -29, 20, 2);
      ctx.fillStyle = '#88aa44'; ctx.beginPath(); ctx.arc(3, -21, 1.6, 0, Math.PI * 2); ctx.fill();   // a warty nose
      for (let i = 0; i < 2; i++) { const k = (T(e) * .012 + i * .5) % 1; ctx.strokeStyle = `rgba(200,255,120,${.8 * (1 - k)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(14, -30 - k * 18, 1.5 + k * 2, 0, Math.PI * 2); ctx.stroke(); }   // bubbles from the staff
    } },
  abyss_caller: { scale: 1.08,
    under(ctx, e) { for (let i = 0; i < 4; i++) vine(ctx, [[-8 + i * 5, 14], [-10 + i * 6 + Math.sin(T(e) * .08 + i) * 4, 22], [-8 + i * 6 + Math.sin(T(e) * .06 + i * 2) * 6, 30]], '#2a0a3a', 2.4); },   // tentacles under the robe
    over(ctx, e) {
      for (const s of [-1, 1]) vine(ctx, [[s * 6, -28], [s * 12 + Math.sin(T(e) * .07) * 2, -36], [s * 9, -44]], '#3a1a4a', 2.2);   // tendrils from the hood
      const y = -48 + Math.sin(T(e) * .06) * 3; ctx.fillStyle = '#e8d0ff'; ctx.beginPath(); ctx.ellipse(0, y, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();   // a watching eye floats above
      ctx.fillStyle = '#8a2aff'; ctx.beginPath(); ctx.arc(1, y, 2, 0, Math.PI * 2); ctx.fill(); glow(0, y, '#cc44ff', 9, .35);
    } },

  // ── gargoyles ──
  tesla_drone: {
    over(ctx, e) {
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -30); ctx.stroke();   // antenna coil
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = '#d8a040'; ctx.beginPath(); ctx.ellipse(0, -21 - i * 3, 4 - i, 1.4, 0, 0, Math.PI * 2); ctx.stroke(); }
      glow(0, -32, '#88ddff', 6 + Math.sin(T(e) * .3) * 2, .8);
      if (T(e) % 24 < 3) { ctx.strokeStyle = '#ccf0ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(7, -26); ctx.lineTo(3, -22); ctx.lineTo(11, -16); ctx.stroke(); }
      ctx.fillStyle = '#ffd27a'; for (const [x, y] of [[-10, -4], [10, -4], [-10, 10], [10, 10]]) ctx.fillRect(x - 1, y - 1, 2, 2);   // bolted panels
      ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 1; ctx.strokeRect(-11, -5, 22, 16);
      ctx.save(); ctx.translate(0, 19); ctx.scale(Math.cos(T(e) * .7), 1); ctx.fillStyle = '#b88830'; ctx.fillRect(-12, -1, 24, 2); ctx.restore();   // a rotor underneath
    } },
  frost_gargoyle: { scale: 1.08,
    over(ctx, e) {
      const wing = e.state === 'active' ? -.9 : e.state === 'windup' ? .6 : Math.sin(T(e) * .2) * .3;
      for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s > 0 ? wing : -wing); for (const x of [14, 22, 30]) spike(ctx, s * x, 6 - (x - 14) * .2, Math.PI / 2, 7 + x % 5, 3, '#dff4ff'); ctx.restore(); }   // icicles on the wings
      for (const [x, a] of [[-8, -1.9], [-3, -1.7], [3, -1.45], [8, -1.25]]) spike(ctx, x, -18, a, 9, 3, '#bfeaff');   // an ice crown
    } },
  marble_gargoyle: { scale: 1.12,
    over(ctx, e) {
      cracks(ctx, [[[-10, -2], [-5, 4], [-8, 12]], [[6, -14], [9, -8], [6, 0], [10, 8]]], '#8a8680', 1);   // carved stone cracks
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) leaf(ctx, s * (10 - i * 3), -19 - i * .6, s > 0 ? -1.2 - i * .3 : Math.PI + 1.2 + i * .3, 6, '#d8c890');   // a laurel crown
      halo(ctx, 0, -25, 10, 3, '#ffe08a', .6);
    } },
};

// wrap each variant's draw: posture and size, the parts behind, the base body, then the parts on top
export function applyBodies(ET) {
  for (const [id, b] of Object.entries(BODIES)) {
    const t = ET[id]; if (!t) continue;
    const base = t.draw;
    // Grounded variants scale and lean about their soles, not their centres.
    if (!t.flying) t.bodyLean = b.lean || 0;
    t.draw = (ctx, e) => {
      ctx.save();
      if (!t.flying) {
        const floor = e.h / (2 * e.size);
        ctx.beginPath(); ctx.rect(-1000, -1000, 2000, 1000 + floor); ctx.clip();
        ctx.translate(0, floor);
        if (b.scale) ctx.scale(b.scale, b.scale);
        if (b.lean) ctx.rotate(b.lean);
        ctx.translate(0, -floor);
      } else {
        if (b.scale) ctx.scale(b.scale, b.scale);
        if (b.lean) ctx.rotate(b.lean);
      }
      if (b.under) { ctx.save(); b.under(ctx, e); ctx.restore(); }
      base(ctx, e);
      ctx.save(); b.over(ctx, e); ctx.restore();
      ctx.restore();
    };
  }
}

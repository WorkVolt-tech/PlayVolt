// Paper-craft toolkit: crumpled-paper textures, torn edges, layered drop shadows, paper confetti and ribbons.

// Everything expensive (textures, backdrop layers) is rendered once into offscreen canvases.

// Seeded random so layouts are stable between loads.
export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// Crumpled paper: a tileable sheet of small triangular facets, each lit from the upper left.
// Returned as a transparent light/dark overlay, so it can be laid over any colour.
export function crumpleCanvas(cell = 14, n = 18, strength = 1, seed = 3) {
  const R = rng(seed), size = cell * n;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const L = [-.55, -.7, .45], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
  // one octave of lit triangular facets on a jittered, tileable grid
  function facets(c, m, amp, alpha) {
    const H = [], J = [];
    for (let j = 0; j < m; j++) { H.push([]); J.push([]); for (let i = 0; i < m; i++) { H[j].push(R()); J[j].push([(R() - .5) * c * .75, (R() - .5) * c * .75]); } }
    const V = (i, j) => { const ii = ((i % m) + m) % m, jj = ((j % m) + m) % m; return [i * c + J[jj][ii][0], j * c + J[jj][ii][1], H[jj][ii] * c * amp]; };
    const tri = (a, b, d) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const k = (nx * L[0] + ny * L[1] + nz * L[2]) / (Math.hypot(nx, ny, nz) || 1) - .62;
      g.fillStyle = k > 0 ? `rgba(255,250,240,${Math.min(1, k * 2.2) * alpha * strength})` : `rgba(10,4,16,${Math.min(1, -k * 1.6) * alpha * strength})`;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
    };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const a = V(i, j), b = V(i + 1, j), cc = V(i + 1, j + 1), d = V(i, j + 1);
      for (const [ox, oy] of [[0, 0], [-size, 0], [0, -size], [-size, -size]]) {
        if ((ox && i < m - 1) || (oy && j < m - 1)) continue;
        const t = p => [p[0] + ox, p[1] + oy, p[2]];
        if (R() < .5) { tri(t(a), t(b), t(cc)); tri(t(a), t(cc), t(d)); } else { tri(t(a), t(b), t(d)); tri(t(b), t(cc), t(d)); }
      }
    }
  }
  g.filter = 'blur(.5px)';                       // soften facet edges into wrinkles (done once, offline)
  if (cell > 6) facets(cell * 3, n / 3, .5, .55);   // big folds (scenery only; at character scale they read as blotches)
  facets(cell, n, .9, cell > 6 ? .42 : .3);          // wrinkles
  if (cell > 6) facets(cell / 2, n * 2, .9, .26);    // fine crinkle
  g.filter = 'none';
  g.lineCap = 'round';
  for (let k = 0; k < (cell > 6 ? n * .45 : 0); k++) {            // a few sharp creases
    const x = R() * size, y = R() * size, a = R() * Math.PI, l = cell * (2 + R() * 4), dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    g.strokeStyle = `rgba(255,250,240,${.16 * strength})`; g.lineWidth = .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke();
    g.strokeStyle = `rgba(10,4,16,${.18 * strength})`; g.beginPath(); g.moveTo(x + .8, y + .8); g.lineTo(x + dx + .8, y + dy + .8); g.stroke();
  }
  return cv;
}

const patCache = new Map();
export function crumplePattern(ctx, cell, strength = 1) {
  const key = cell + '|' + strength;
  let p = patCache.get(key);
  if (!p) { p = ctx.createPattern(crumpleCanvas(cell, 18, strength, 3 + Math.round(cell)), 'repeat'); patCache.set(key, p); }
  return p;
}

// A torn edge between two points: jagged, with small random bites, as a list of points.
export function tornLine(x0, y0, x1, y1, R, rough = 3, step = 6) {
  const pts = [], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / step)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
  for (let i = 0; i <= n; i++) {
    const t = i / n, o = i === 0 || i === n ? 0 : (R() - .5) * rough * 2;
    pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]);
  }
  return pts;
}

// Fill a polygon as a sheet of paper: drop shadow, pale cut edge, colour, crumple overlay.
export function paperPoly(g, pts, col, { shadow = [2, 3], shadowCol = 'rgba(6,2,12,.55)', edge = 'rgba(255,244,226,.55)', crumple = 14, strength = 1 } = {}) {
  const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
  if (shadow) { g.save(); g.translate(shadow[0], shadow[1]); g.fillStyle = shadowCol; path(); g.fill(); g.restore(); }
  if (edge) { g.save(); g.translate(-.8, -.8); g.fillStyle = edge; path(); g.fill(); g.restore(); }
  g.fillStyle = col; path(); g.fill();
  if (crumple) { g.fillStyle = crumplePattern(g, crumple, strength); path(); g.fill(); }
}

// ── layered paper for drawn-in-code characters ────
// layer(ctx, fn) runs a part's drawing code four times: shadow, pale cut edge, the part, crumple overlay.
// The extra passes reuse the same code through a context proxy that swaps every fill/stroke colour.
const proxyCache = new WeakMap();
function makeProxy(ctx, paint) {
  const fns = {};
  return new Proxy(ctx, {
    get(t, k) { const v = t[k]; return typeof v === 'function' ? (fns[k] || (fns[k] = v.bind(t))) : v; },
    set(t, k, v) { if (k === 'fillStyle' || k === 'strokeStyle') t[k] = paint; else if (k !== 'globalCompositeOperation') t[k] = v; return true; },
  });
}
export function paperProxies(ctx, cell = 5) {
  let m = proxyCache.get(ctx); if (!m) { m = {}; proxyCache.set(ctx, m); }
  if (!m[cell]) m[cell] = {
    shadow: makeProxy(ctx, 'rgba(6,2,12,.5)'),
    edge: makeProxy(ctx, 'rgba(255,244,226,.6)'),
    crumple: makeProxy(ctx, crumplePattern(ctx, cell, 1.2)),
  };
  return m[cell];
}
export function layer(ctx, fn, { on = true, cell = 5, sx = .9, sy = 1.3, crumpleA = .9 } = {}) {
  if (!on) { fn(ctx); return; }
  const P = paperProxies(ctx, cell);
  ctx.save(); ctx.translate(sx, sy); fn(P.shadow); ctx.restore();
  ctx.save(); ctx.translate(-.45, -.5); fn(P.edge); ctx.restore();
  ctx.save(); ctx.translate(.45, -.45); fn(P.edge); ctx.restore();            // cut edge shows along the top of each piece
  fn(ctx);
  ctx.save(); ctx.globalAlpha *= crumpleA; fn(P.crumple); ctx.restore();
}

// ── paper confetti ─────────────────────────────────
export const CONFETTI = ['#e8433a', '#f2c230', '#2fb8c9', '#8a52d6', '#f4f0e6', '#f07a2a'];
export function drawConfetto(ctx, x, y, size, rot, col, alpha) {
  const w = size * 1.6, h = size * .9, c = Math.cos(rot), s = Math.sin(rot) * .9;    // s<1: the scrap flips as it spins
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot * .6); ctx.scale(1, Math.abs(c) * .8 + .2);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-w / 2 + .6, -h / 2 + .8, w, h);
  ctx.fillStyle = col; ctx.fillRect(-w / 2, -h / 2, w, h);
  if (s > 0) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-w / 2, -h / 2, w, h * .35); }
  ctx.restore();
}

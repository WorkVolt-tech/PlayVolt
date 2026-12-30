import { useEffect, useMemo, useRef, useState } from 'react';
import { LANDMARKS, WORLD_HALF, WORLD_SEED, type Biome } from '../sim/atlas.ts'; import { World } from '../sim/world.ts';
import { GRID } from '../client/explored.ts'; import type { Game, Hud } from '../client/game.ts';
import { DELVE, SECRET } from './copy.ts'; import { BIT, BOTTOM, HALLS, HATCH, TOP, WIDE, WX, floorAt, hallAt, under, type Hall } from '../sim/ringworks.ts'; import { PLACES_TOTAL, SECRETS_TOTAL, bearing, canTravel, countFound, markDetail, markOf, onMap } from './logic.ts';
const PX = 512, SCALE = WORLD_HALF * 2 / PX;
const INK: Record<Biome, [number, number, number]> = { meadow: [142, 178, 104], amber: [208, 150, 78], frost: [205, 220, 232], fen: [96, 146, 126] };
// The island never changes, so it is painted once per visit, a few rows at a time, and reused.
let paper: HTMLCanvasElement | null = null, row = 0, painter: World | null = null, prev: number[] = [];
function paint(ms: number): boolean {
  if (row >= PX) return true; paper ??= Object.assign(document.createElement('canvas'), { width: PX, height: PX }); painter ??= new World(WORLD_SEED, 4);
  const g = paper.getContext('2d')!, end = performance.now() + ms;
  while (row < PX && performance.now() < end) {
    const img = g.createImageData(PX, 1), cur: number[] = [];
    for (let i = 0; i < PX; i++) { const t = painter.makeTile(i * SCALE - WORLD_HALF, row * SCALE - WORLD_HALF); cur.push(t.level); let c: number[] = t.level === 0 ? [74, 138, 160] : t.path ? [240, 222, 176] : INK[t.biome]; const up = t.level - (prev[i] ?? t.level), k = t.level === 0 ? 1 : 0.86 + t.level * 0.02 + (up > 1 ? 0.12 : up < -1 ? -0.24 : 0); c = c.map(v => v * k); img.data.set([c[0], c[1], c[2], 255], i * 4); }
    g.putImageData(img, 0, row++); prev = cur;
  }
  return row >= PX;
}
/** Paints in the background while playing, so the map is ready when it is opened. */
export const paintAhead = () => paint(1.5);

/** The Ringworks as walked so far. Halls we have stood in are filled in; hidden rooms show only then. */
function WorksMap({ hud }: { hud: Hud }) {
  const ref = useRef<HTMLCanvasElement>(null), at = (x: number, y: number) => ({ left: (x - WX) / WIDE * 100 + '%', top: (y - TOP) / (BOTTOM - TOP) * 100 + '%' }), found = HALLS.filter((h, i) => h.secret !== undefined && (hud.seen & 1 << i)).length;
  useEffect(() => { const g = ref.current?.getContext('2d'); if (!g) return; const S = 6; g.fillStyle = '#1c1626'; g.fillRect(0, 0, WIDE * S, (BOTTOM - TOP) * S); for (let y = TOP; y < BOTTOM; y++) for (let x = WX; x < WX + WIDE; x++) { const f = floorAt(x, y); if (f === 'wall') continue; const h = hallAt(x + 0.5, y + 0.5), k = h < 0 ? passage(x, y, hud.seen) : shownAs(h, hud.seen), seen = k === 2; if (!k || (h < 0 && x >= WX + 78 && !(hud.gates & BIT.short))) continue; g.fillStyle = !seen ? '#372e44' : { floor: '#a08c80', dais: '#c0a890', pool: '#5cb4d8', grate: '#6c6070', slag: '#d8602c', well: '#30688c' }[f]; g.fillRect((x - WX) * S, (y - TOP) * S, S, S); } }, [hud.seen, hud.gates]);
  return <div className="map works"><div className="map-paper"><canvas ref={ref} width={WIDE * 6} height={(BOTTOM - TOP) * 6} role="img" aria-label={`Map of the Ringworks. You are in ${hud.region}.`} />
    {HALLS.map((h, i) => hud.seen & 1 << i ? <span key={h.name} className="hall" style={at(WX + (h.x0 + h.x1 + 1) / 2, (h.y0 + h.y1 + 1) / 2)}>{h.name}</span> : null)}{hud.party.filter(p => under(p.x)).map(p => <b key={p.id} className="you mate" data-c={p.id % 4} style={at(p.x, p.y)} title={p.name} />)}<b className="you" style={at(hud.x, hud.y)} title="You" /></div>
    <div className="map-list">{hud.goal && <p className="map-goal"><b>{hud.goal.text}</b>{hud.goal.way}</p>}<p className="map-sum">{DELVE.map}</p><p className="map-sum">{DELVE.sum(found, HALLS.filter(h => h.secret !== undefined).length)}</p></div></div>;
}
/** On the island's map, whoever is below is shown at the hatch. */
const above = (x: number, y: number): [number, number] => under(x) ? [HATCH.x, HATCH.y] : [x, y];
/** 0 not drawn, 1 a dim outline because we have stood next door, 2 walked. */
const shownAs = (h: number, seen: number): 0 | 1 | 2 => seen & 1 << h ? 2 : HALLS[h].secret === undefined && HALLS.some((q, i) => q.secret === undefined && seen & 1 << i && beside(q, HALLS[h], 5)) ? 1 : 0;
const beside = (a: Hall, b: Hall, by: number) => a.x0 - by <= b.x1 && a.x1 + by >= b.x0 && a.y0 - by <= b.y1 && a.y1 + by >= b.y0;
/** A way between rooms is drawn once both its ends are, so it never points at a hidden one. */
const passage = (x: number, y: number, seen: number): 0 | 1 | 2 => { const ends = HALLS.flatMap((q, i) => beside(q, { x0: x - WX, x1: x - WX, y0: y, y1: y } as Hall, 4) ? [shownAs(i, seen)] : []); return ends.length > 1 && ends.every(Boolean) ? ends.includes(2) ? 2 : 1 : 0; };
export function WorldMap(props: { game: Game; hud: Hud; onTravel: (i: number) => void }) { return under(props.hud.x) ? <WorksMap hud={props.hud} /> : <IslandMap {...props} />; }
function IslandMap({ game, hud, onTravel }: { game: Game; hud: Hud; onTravel: (i: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), marks = useMemo(() => LANDMARKS.map((_, i) => markOf(i, hud.found, hud.ways, hud.home)), [hud.found, hud.ways, hud.home]), [pick, setPick] = useState(() => hud.at);
  useEffect(() => {
    let raf = 0; const fog = Object.assign(document.createElement('canvas'), { width: GRID, height: GRID }), fg = fog.getContext('2d')!, img = fg.createImageData(GRID, GRID); game.explored.cells.forEach((v, i) => img.data.set([74, 58, 86, v ? 0 : 212], i * 4)); fg.putImageData(img, 0, 0);
    const draw = () => { const done = paint(12), g = ref.current?.getContext('2d'); if (g && paper) { g.drawImage(paper, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(fog, 0, 0, PX, PX); } if (!done) raf = requestAnimationFrame(draw); }; draw(); return () => cancelAnimationFrame(raf);
  }, [game]);
  const shown = marks.map((m, i) => ({ m, i, l: LANDMARKS[i], d: Math.hypot(LANDMARKS[i].x - hud.x, LANDMARKS[i].y - hud.y) })).filter(q => q.m !== 'hidden').sort((a, b) => Number(a.m === 'rumour') - Number(b.m === 'rumour') || a.d - b.d), [mx, my] = onMap(hud.x, hud.y);
  const label = (q: typeof shown[0]) => q.m === 'rumour' ? 'Unexplored place' : q.l.name;
  return <div className="map">
    <div className="map-paper"><canvas ref={ref} width={PX} height={PX} role="img" aria-label={`Map of the island. You are in ${hud.region}.`} />
      {shown.map(q => { const [x, y] = onMap(q.l.x, q.l.y); return <button key={q.i} className={'pin ' + q.m} style={{ left: x + '%', top: y + '%' }} aria-pressed={pick === q.i} aria-label={label(q)} onClick={() => setPick(q.i)}><i /><span>{label(q)}</span></button>; })}
      {hud.party.map(p => { const [x, y] = onMap(...above(p.x, p.y)); return <b key={p.id} className="you mate" data-c={p.id % 4} style={{ left: x + '%', top: y + '%' }} title={p.name} />; })}{hud.goal?.x !== undefined && <b className="aim" style={{ left: onMap(...above(hud.goal.x, hud.goal.y!))[0] + '%', top: onMap(...above(hud.goal.x, hud.goal.y!))[1] + '%' }} title={hud.goal.text} />}<b className="you" style={{ left: mx + '%', top: my + '%' }} title="You" /></div>
    <div className="map-list">{hud.goal && <p className="map-goal"><b>{hud.goal.text}</b>{hud.goal.way}</p>}<p className="map-sum">{countFound(hud.found)} of {PLACES_TOTAL} places discovered.{SECRET(countFound(hud.found, true), SECRETS_TOTAL)} {hud.at < 0 ? 'Stand at a waystone to travel.' : 'Choose a waystone to travel to.'}</p>
      <ul>{shown.map(q => <li key={q.i} className={pick === q.i ? 'on' : ''}><button className="place" onClick={() => setPick(q.i)}><i className={'dot ' + q.m} /><span><b>{label(q)}</b><small>{q.d < q.l.r + 3 ? 'You are here' : `${Math.round(q.d)} paces ${bearing(q.l.x - hud.x, q.l.y - hud.y)}`}. {markDetail(q.i, q.m)}</small></span></button>{canTravel(q.i, q.m, hud.at) && <button className="go" onClick={() => onTravel(q.i)}>Travel</button>}</li>)}</ul></div>
  </div>;
}

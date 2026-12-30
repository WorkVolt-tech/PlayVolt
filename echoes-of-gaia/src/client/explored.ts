// Which parts of the island a player has walked near. Presentation only: it lifts the map's fog.
import { WORLD_HALF } from '../sim/atlas.ts';
export const CELL_TILES = 16, GRID = WORLD_HALF * 2 / CELL_TILES, SIGHT = 26;
export class Explored {
  readonly cells = new Uint8Array(GRID * GRID); changed = false;
  /** Returns true when something new was revealed. */
  reveal(x: number, y: number): boolean {
    let fresh = false; const n = Math.ceil(SIGHT / CELL_TILES), cx = Math.floor((x + WORLD_HALF) / CELL_TILES), cy = Math.floor((y + WORLD_HALF) / CELL_TILES);
    for (let j = cy - n; j <= cy + n; j++) for (let i = cx - n; i <= cx + n; i++) { if (i < 0 || j < 0 || i >= GRID || j >= GRID || this.cells[j * GRID + i]) continue; if (Math.hypot((i + 0.5) * CELL_TILES - WORLD_HALF - x, (j + 0.5) * CELL_TILES - WORLD_HALF - y) < SIGHT) { this.cells[j * GRID + i] = 1; fresh = true; } }
    if (fresh) this.changed = true; return fresh;
  }
  encode(): string { let s = ''; for (let i = 0; i < this.cells.length; i += 4) s += (this.cells[i] | this.cells[i + 1] << 1 | this.cells[i + 2] << 2 | this.cells[i + 3] << 3).toString(16); return s; }
  decode(s: unknown) { if (typeof s !== 'string' || s.length !== this.cells.length / 4 || !/^[0-9a-f]+$/.test(s)) return; for (let i = 0; i < s.length; i++) { const v = parseInt(s[i], 16); for (let k = 0; k < 4; k++) this.cells[i * 4 + k] = v >> k & 1; } }
}

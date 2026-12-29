import {expect,it} from 'vitest';
import {EMBLEMS} from '../../shared/franchiseBranding';
import {GLYPHS} from './emblems';
it('Step 134: every emblem has a drawing and a name in both languages',()=>{
 expect(EMBLEMS).toHaveLength(40);expect(Object.keys(GLYPHS).sort()).toEqual([...EMBLEMS].sort());
 for(const k of EMBLEMS){const g=GLYPHS[k];expect((g.d??'')+(g.line??'')).not.toBe('');expect((g.d??'')+(g.line??'')+(g.cut??'')).not.toMatch(/NaN|undefined/);}
 for(const l of ['en','fr'] as const)expect(new Set(EMBLEMS.map(k=>GLYPHS[k][l])).size).toBe(40);
});

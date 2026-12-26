import {describe,it,expect} from 'vitest';
import {formation} from '../shared/simulation';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {playerKey,cameraTarget,cameraCenter} from './watchCamera';
import type {Frame} from '../shared/simulation';
function frame(possession:'home'|'away'):Frame{const players=formation({...exhibitionStart(),possession}).map(({rating:_rating,...p})=>p);return {tick:0,players,ball:{x:50,y:26,holder:null,flight:false}};}
describe('spectator camera',()=>{
 it('tracks the selected formation slot rather than the ball',()=>{const f=frame('home'),p=f.players[0],key=playerKey(p);p.x=65;expect(cameraTarget(f,key)).toBe(p);expect(cameraCenter(f,false,key)).toBe(65);expect(cameraCenter(f,true,key)).toBe(50);});
 it('falls back to ball on turnover rather than tracking another team',()=>{const f=frame('home'),next=frame('away'),key=playerKey(f.players[0]);expect(cameraTarget(next,key)).toBeUndefined();expect(cameraCenter(next,false,key)).toBe(next.ball.x);});
 it('keeps camera inside the field',()=>{const f=frame('home'),p=f.players[0];p.x=110;expect(cameraCenter(f,false,playerKey(p))).toBe(79);p.x=-10;expect(cameraCenter(f,false,playerKey(p))).toBe(21);});
});

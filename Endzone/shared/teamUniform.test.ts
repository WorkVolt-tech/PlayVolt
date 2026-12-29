import {describe,expect,it} from 'vitest';
import {CLEARLY_DIFFERENT,DEFAULT_UNIFORMS,colorDistance,matchUniforms} from './teamUniform';
const volts={primary:'#0161fd',secondary:'#ffc400',away:'#ffffff',uniform:'stripe'} as const;
describe('match uniforms (Step 128)',()=>{
 it('dresses the coach in his Team identity: primary at home, the away colour on the road',()=>{
  expect(matchUniforms('home',volts,'#c98a2b').home).toMatchObject({jersey:'#0161fd',helmet:'#0161fd',trim:'#ffc400',style:'stripe'});
  expect(matchUniforms('away',volts,'#c98a2b').away).toMatchObject({jersey:'#ffffff',helmet:'#0161fd',trim:'#ffc400'});
 });
 it('dresses the opponent in his own colour when it cannot be mistaken',()=>expect(matchUniforms('home',volts,'#c98a2b').away).toMatchObject({jersey:'#c98a2b',helmet:'#c98a2b'}));
 it('keeps both sides apart, and a green opponent off the green turf, for every pair of colours',()=>{
  const all=['#000000','#ffffff','#0161fd','#1f78b4','#c52e3b','#2e7d4f','#5b7a2e','#ffc400','#8a8f99','#6a3d9a','#1c1c2b','#f4f7fa','#d4531c'];
  for(const primary of all)for(const away of all)for(const color of [...all,null])for(const side of ['home','away'] as const){
   if(primary===away)continue;const u=matchUniforms(side,{...volts,primary,away},color),other=side==='home'?'away':'home';
   for(const part of ['jersey','helmet'] as const)expect(colorDistance(u.home[part],u.away[part]),`${part} ${JSON.stringify(u)}`).toBeGreaterThanOrEqual(CLEARLY_DIFFERENT);
   expect(colorDistance(u[other].jersey,'#286d4b')).toBeGreaterThanOrEqual(130);
  }
 });
 it('falls back to blue against red without an identity or with bad colours',()=>{
  expect(matchUniforms('home',null,null)).toEqual({home:DEFAULT_UNIFORMS.home,away:{...DEFAULT_UNIFORMS.away,helmet:'#c52e3b',trim:expect.any(String)}});
  expect(matchUniforms('home',{...volts,primary:'red'},'nope').home).toEqual(DEFAULT_UNIFORMS.home);
 });
});

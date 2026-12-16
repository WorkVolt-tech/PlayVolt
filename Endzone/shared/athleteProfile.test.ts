import {describe,it,expect} from 'vitest';
import {positions,createProgress} from './athleteProgress';
import {defaultAthleteProfile,validateAthleteProfile,bodyTradeoff,PLAYING_STYLES,SIZE_LIMITS,BODY_TYPES} from './athleteProfile';
describe('athlete customization',()=>{
 it('has valid defaults and equal budgets in all 12 positions',()=>{for(const p of positions){expect(validateAthleteProfile(p,defaultAthleteProfile(p))).toBeNull();expect(createProgress(p).attributePoints).toBe(20);expect(PLAYING_STYLES[p]).toHaveLength(3);}});
 it('enforces position size limits, jersey range and styles',()=>{for(const p of positions){const d=defaultAthleteProfile(p),s=SIZE_LIMITS[p];expect(validateAthleteProfile(p,{...d,heightCm:s[0]-1})).toBe('INVALID_SIZE');expect(validateAthleteProfile(p,{...d,weightKg:s[3]+1})).toBe('INVALID_SIZE');expect(validateAthleteProfile(p,{...d,jersey:100})).toBe('INVALID_JERSEY');expect(validateAthleteProfile(p,{...d,style:'fake'})).toBe('INVALID_PRESET');}});
 it('keeps every body tradeoff symmetric and cosmetic presets bounded',()=>{for(const body of BODY_TYPES){const x=bodyTradeoff(body);expect(x.speed+x.strength).toBe(0);}expect(validateAthleteProfile('QB',{...defaultAthleteProfile('QB'),hair:'fake' as never})).toBe('INVALID_PRESET');});
});

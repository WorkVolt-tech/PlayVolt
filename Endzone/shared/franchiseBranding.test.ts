import {describe,it,expect} from 'vitest';
import {defaultBranding,validateBranding,numberColor,EMBLEMS,UNIFORMS,STADIUM_THEMES} from './franchiseBranding';
describe('franchise identity',()=>{
 it('creates valid defaults even for white team colors',()=>{expect(validateBranding(defaultBranding('Comets','#ffffff'))).toBeNull();expect(validateBranding(defaultBranding('Comets','#123456'))).toBeNull();});
 it('rejects invalid names, colors, matching uniforms and arbitrary assets',()=>{const b=defaultBranding('Comets','#123456');expect(validateBranding({...b,stadium:'a'})).toBe('INVALID_NAME');expect(validateBranding({...b,primary:'url(x)'})).toBe('INVALID_COLOR');expect(validateBranding({...b,away:'#123456'})).toBe('UNIFORM_CONFLICT');expect(validateBranding({...b,emblem:'https://example.com' as never})).toBe('INVALID_PRESET');});
 it('accepts all built-in cosmetic presets and selects readable number colors',()=>{for(const emblem of EMBLEMS)for(const uniform of UNIFORMS)for(const theme of STADIUM_THEMES)expect(validateBranding({...defaultBranding('Comets','#123456'),emblem,uniform,theme})).toBeNull();expect(numberColor('#ffffff')).toBe('#071525');expect(numberColor('#000000')).toBe('#ffffff');});
});

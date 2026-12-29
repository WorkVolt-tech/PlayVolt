// P08 cosmetic identity: built-in original emblems only; no upload or economic effects.
export const EMBLEMS=['shield','bolt','star','wing','football','crown','flame','sun','moon','mountain','wave','anchor','swords','axe','hammer','trident','arrow','target','diamond','spade','clover','gear','rocket','comet','snowflake','tornado','compass','horseshoe','key','tree','paw','claw','bull','ram','wolf','bear','cat','fox','shark','eagle'] as const;
/** The five the database knew before Step 134; the others are offered once it accepts them. */
export const FIRST_EMBLEMS=EMBLEMS.slice(0,5);
export const UNIFORMS=['classic','stripe','modern'] as const;
export const STADIUM_THEMES=['classic','urban','open'] as const;
export type Branding={name:string;primary:string;secondary:string;away:string;emblem:typeof EMBLEMS[number];uniform:typeof UNIFORMS[number];stadium:string;theme:typeof STADIUM_THEMES[number]};
const hex=/^#[0-9a-fA-F]{6}$/;
export function defaultBranding(name:string,primary:string):Branding{return {name,primary,secondary:'#071525',away:primary.toLowerCase()==='#ffffff'?'#071525':'#ffffff',emblem:'shield',uniform:'classic',stadium:'Endzone Stadium',theme:'classic'};}
export function validName(s:string){return typeof s==='string'&&Array.from(s.trim()).length>=2&&Array.from(s.trim()).length<=40&&!/[\u0000-\u001f\u007f]/.test(s);} // eslint-disable-line no-control-regex -- strips control characters from names on purpose
export function validateBranding(b:Branding){
 if(!validName(b.name)||!validName(b.stadium))return 'INVALID_NAME';
 if(![b.primary,b.secondary,b.away].every(c=>typeof c==='string'&&hex.test(c)))return 'INVALID_COLOR';
 if(b.primary.toLowerCase()===b.away.toLowerCase())return 'UNIFORM_CONFLICT';
 if(!EMBLEMS.includes(b.emblem)||!UNIFORMS.includes(b.uniform)||!STADIUM_THEMES.includes(b.theme))return 'INVALID_PRESET';
 return null;
}
export function numberColor(hexColor:string){const h=hexColor.slice(1);const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b>.179?'#071525':'#ffffff';}

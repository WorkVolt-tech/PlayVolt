/**
 * Step 95: which renderer draws the field. `?renderer=phaser|svg` sets it (remembered on this device);
 * otherwise the remembered choice, otherwise DEFAULT_RENDERER (Phaser since Step 95; `?renderer=svg` brings back the SVG field).
 */
export type FieldRenderer='svg'|'phaser';
export const DEFAULT_RENDERER:FieldRenderer='phaser';
const KEY='endzone.renderer';
const valid=(v:unknown):v is FieldRenderer=>v==='svg'||v==='phaser';
export function chosenRenderer(search=typeof location==='undefined'?'':location.search):FieldRenderer{
 const asked=new URLSearchParams(search).get('renderer');
 if(valid(asked)){try{localStorage.setItem(KEY,asked);}catch{}return asked;}
 try{const saved=localStorage.getItem(KEY);if(valid(saved))return saved;}catch{}
 return DEFAULT_RENDERER;
}

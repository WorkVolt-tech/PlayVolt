// Arcade theme (P18) checks on the real app shell and the league/inbox fixtures:
// no horizontal overflow at 360×640, 390×844, landscape phone and desktop; the bundled
// display font loads; disabled buttons are visibly inactive; key text/background pairs
// meet WCAG AA; the field canvas styling is untouched. LEAGUE_SHOTS=dir saves screenshots.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const port=4181,base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const shots=process.env.LEAGUE_SHOTS;
let browser;
try{
 for(let i=0;i<60;i++){try{const r=await fetch(base);if(r.ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({executablePath:process.env.ENDZONE_CHROME||undefined});
 const sizes=[['360',{width:360,height:640}],['390',{width:390,height:844}],['land',{width:844,height:390}],['desk',{width:1280,height:800}]];
 for(const [name,viewport] of sizes){
  const page=await browser.newPage({viewport});
  await page.goto(base+'/');
  await page.locator('h1').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const r=await page.evaluate(()=>{
   const h1=getComputedStyle(document.querySelector('h1'));
   const b=document.querySelector('button');
   return {overflow:document.documentElement.scrollWidth>innerWidth+1,font:document.fonts.check("16px 'Russo One'"),
    h1Clip:h1.backgroundClip||h1.webkitBackgroundClip,h1Family:h1.fontFamily,
    btnBorder:b?getComputedStyle(b).borderTopColor:null,bodyBg:getComputedStyle(document.body).backgroundImage};
  });
  assert.equal(r.overflow,false,`horizontal overflow at ${name}`);
  assert.ok(r.font,'Russo One did not load');
  assert.match(r.h1Family,/Russo One/);
  assert.equal(r.h1Clip,'text','metallic title');
  assert.match(r.bodyBg,/radial-gradient/,'stadium lights background');
  if(shots)await page.screenshot({path:`${shots}/theme-menu-${name}.png`});
  await page.close();
 }
 // Disabled and contrast checks on a scratch page carrying the real stylesheet.
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(base+'/');await page.locator('h1').first().waitFor();
 const c=await page.evaluate(()=>{
  const host=document.createElement('div');host.innerHTML=`<section class="career-panel"><h2>T</h2><p id="m">muted</p>
   <button id="on">On</button><button id="off" disabled>Off</button><button id="pon" class="primary">Go</button><button id="poff" class="primary" disabled>Go</button>
   <div class="practice-score"><b id="score">21</b></div></section><canvas class="endzone-field" id="fld"></canvas>`;
  document.body.append(host);
  const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const ratio=(a,b)=>{const x=lum(rgb(a)),y=lum(rgb(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const cs=id=>getComputedStyle(document.getElementById(id));
  // Panel/button faces are gradients; compare against their darkest/lightest stop colours.
  const panel='rgb(10, 31, 56)',panelHi='rgb(15, 44, 77)',scoreBg='rgb(3, 11, 23)',primaryLow='rgb(56, 214, 255)';
  return {muted:ratio(cs('m').color,panelHi),button:ratio(cs('on').color,panelHi),primary:ratio(cs('pon').color,primaryLow),
   score:ratio(cs('score').color,scoreBg),heading:ratio(getComputedStyle(document.querySelector('.career-panel h2')).color,panel),
   off:{cursor:cs('off').cursor,opacity:Number(cs('off').opacity),filter:cs('off').filter,border:cs('off').borderTopStyle},
   poff:{bg:cs('poff').backgroundImage,opacity:Number(cs('poff').opacity)},
   field:{bg:cs('fld').backgroundColor,border:cs('fld').borderTopColor}};
 });
 for(const k of ['muted','button','primary','score','heading'])assert.ok(c[k]>=4.5,`${k} contrast ${c[k].toFixed(2)} < 4.5`);
 assert.equal(c.off.cursor,'not-allowed');assert.ok(c.off.opacity<=.6);assert.match(c.off.filter,/grayscale/);assert.equal(c.off.border,'dashed');
 assert.equal(c.poff.bg,'none','disabled primary keeps the volt gradient');assert.ok(c.poff.opacity<=.6);
 assert.equal(c.field.bg,'rgb(16, 46, 41)','field canvas background changed');assert.equal(c.field.border,'rgb(54, 83, 106)','field canvas border changed');
 console.log('Theme browser checks passed: 4 viewports without overflow, display font, metallic title, stadium background, disabled states, AA contrast',
  Object.fromEntries(['muted','button','primary','score','heading'].map(k=>[k,+c[k].toFixed(1)])),', field untouched');
}finally{await browser?.close();server.kill();}

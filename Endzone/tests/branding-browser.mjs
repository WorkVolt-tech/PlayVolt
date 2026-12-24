// P01 branding derivatives: the built site serves a small favicon, install (PWA) icons, an iPhone home-screen icon and a
// web manifest derived from the owner's uploaded icons, shows a splash until the app mounts, and no longer ships the
// 2.2 MB master icon as its favicon. Runs against the production build (`npm run build` first).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {chromium} from 'playwright';
const port=4193,base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const pngSize=(buf)=>{assert.equal(buf.subarray(1,4).toString('latin1'),'PNG');return [buf.readUInt32BE(16),buf.readUInt32BE(20)];};
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+'/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 const html=await (await fetch(base+'/')).text();
 for(const [rel,href] of [['icon','/favicon.ico'],['icon','/icons/icon-192.png'],['apple-touch-icon','/icons/apple-touch-icon.png'],['manifest','/manifest.webmanifest']]){
  assert.match(html,new RegExp(`rel="${rel}" href="${href}"`),`${rel} link to ${href}`);
  const r=await fetch(base+href);assert.equal(r.status,200,`${href} served`);
 }
 assert.ok(!html.includes('branding/icon.png'),'master icon is not the favicon');
 assert.match(html,/data-splash/,'splash in the page before the app loads');
 const manifest=await (await fetch(base+'/manifest.webmanifest')).json();
 assert.equal(manifest.name,'PlayVolt Endzone');assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/');
 assert.ok(manifest.icons.some(i=>i.purpose==='maskable'),'maskable icon');
 for(const icon of manifest.icons){
  const buf=Buffer.from(await (await fetch(base+icon.src)).arrayBuffer());const [w,h]=pngSize(buf);
  assert.equal(`${w}x${h}`,icon.sizes,`${icon.src} is ${icon.sizes}`);
 }
 assert.deepEqual(pngSize(Buffer.from(await (await fetch(base+'/icons/apple-touch-icon.png')).arrayBuffer())),[180,180]);
 const ico=Buffer.from(await (await fetch(base+'/favicon.ico')).arrayBuffer());assert.equal(ico.readUInt16LE(2),1,'favicon is an .ico');
 const heavy=readdirSync('dist/assets').filter(f=>/\.png$/.test(f)&&statSync('dist/assets/'+f).size>1_000_000);
 assert.deepEqual(heavy,[],'no megabyte-sized icon bundled');
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:390,height:844}});await p.route('https://**/*',r=>r.abort());
 await p.goto(base+'/');
 await p.waitForFunction(()=>!document.querySelector('[data-splash]')&&document.querySelector('#root')?.children.length>0,null,{timeout:15000});
 assert.ok(await p.evaluate(()=>document.querySelector('#root').textContent.trim().length>0),'app replaced the splash');
 const manifestLink=await p.evaluate(()=>document.querySelector('link[rel=manifest]')?.href);assert.equal(manifestLink,base+'/manifest.webmanifest');
 assert.equal(readFileSync('public/manifest.webmanifest','utf8').includes('"theme_color": "#071525"'),true);
 console.log('Branding browser fixture passed: favicon, PWA and home-screen icons, manifest, splash replaced by the app, no 2.2 MB favicon');
}finally{await browser?.close();server.kill();}

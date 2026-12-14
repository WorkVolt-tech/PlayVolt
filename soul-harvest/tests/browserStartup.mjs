// Run against the production bundle in CI; no real account or cloud mutation.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
let page;
try{
 page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.stack||e.message);console.error(e.stack||e.message);});
 // Guest smoke test must not depend on external fonts/auth services.
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Play as guest',exact:true}).waitFor({timeout:15000});
 assert.deepEqual(errors,[],'startup runtime errors');
 await page.getByRole('button',{name:'Play as guest',exact:true}).click();
 const creator=page.getByRole('heading',{name:'Create your character'});
 await creator.waitFor({timeout:10000});
 console.log('Guest login and character creation rendered');
 assert.deepEqual(errors,[],'character creation runtime errors');
 await page.getByRole('button',{name:'♂ Male',exact:true}).click();
 await page.getByRole('checkbox',{name:'I understand this choice cannot be changed.'}).check();
 await page.getByRole('button',{name:'Begin adventure',exact:true}).click();
 await page.getByRole('heading',{name:'Main menu',exact:true}).waitFor({timeout:10000});
 assert.deepEqual(errors,[],'main menu runtime errors');
 await page.screenshot({path:'browser-menu.png'});
 await page.getByRole('button',{name:/^(Begin|Continue) solo story$/}).click();
 await page.waitForFunction(()=>!!window.soulHarvest&&!!document.querySelector('#stage canvas'),{},{timeout:15000});
 await page.waitForTimeout(1000);
 assert.deepEqual(errors,[],'gameplay runtime errors');
 await page.screenshot({path:'browser-gameplay.png'});
 console.log('Main menu and playable canvas rendered without uncaught errors');
 await page.getByRole('button',{name:'Begin the hunt',exact:true}).click();
 assert.equal(await page.getByRole('dialog',{name:'Armory'}).count(),0);
 // Verify the actual rendered world map, for every room (including optional and hidden areas).
 await page.keyboard.press('m');
 const mapDialog=page.getByRole('dialog',{name:'World Map',exact:true});
 await mapDialog.waitFor();
 await mapDialog.getByRole('button',{name:'Show all areas',exact:true}).click();
 const catalogue=await page.evaluate(()=>window.soulHarvest.world.mapInfo().maps);
 assert.equal(await mapDialog.locator('[data-area]').count(),catalogue.length);
 for(const m of catalogue){
  await mapDialog.locator('[data-area="'+m.id+'"]').dispatchEvent('click');
  await page.waitForFunction(name=>document.querySelector('.wm-exits-head b')?.textContent===name,m.name);
  const displayed=await mapDialog.locator('[data-door]').evaluateAll(rows=>rows.map(r=>[r.dataset.door,r.dataset.destination]).sort((a,b)=>a[0].localeCompare(b[0])));
  assert.deepEqual(displayed,m.links.map(l=>[l.id,l.to]).sort((a,b)=>a[0].localeCompare(b[0])),m.id);
 }
 const paths=await mapDialog.locator('[data-path]').evaluateAll(rows=>rows.map(r=>r.dataset.path));
 assert.equal(new Set(paths).size,paths.length);
 assert.ok(paths.includes('sanc1|sanc3')&&paths.includes('sanc1|sanc3|shortcut'));
 await mapDialog.locator('[data-area="crypt2"]').dispatchEvent('click');
 await page.waitForFunction(()=>document.querySelector('.wm-exits-head b')?.textContent==='Bone Pit');
 await mapDialog.getByRole('button',{name:'Direct paths only',exact:true}).click();
 assert.deepEqual((await mapDialog.locator('[data-area]').evaluateAll(rows=>rows.map(r=>r.dataset.area))).sort(),['crypt1','crypt2','crypt_sentinel','swamp1']);
 await mapDialog.getByRole('button',{name:'Close',exact:true}).click();
 console.log('WORLD_MAP_ALL_AREAS '+JSON.stringify({areas:catalogue.length,doors:catalogue.reduce((n,m)=>n+m.links.length,0),paths:paths.length}));
 // A manual refresh must restore the active map, not the previous waystone.
 const checkpoint=await page.evaluate(()=>{const d=window.soulHarvest.debug,ws=d.world.prog.waystone;d.loadMap('road1');return ws;});
 await page.waitForFunction(()=>window.soulHarvest.partyPose()?.map==='road1');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.soulHarvest&&!!document.querySelector('#stage canvas'),{},{timeout:15000});
 assert.equal(await page.getByRole('button',{name:'Play as guest',exact:true}).count(),0);
 assert.equal(await page.getByRole('dialog',{name:'Armory'}).count(),0);
 assert.equal(await page.evaluate(()=>window.soulHarvest.partyPose()?.map),'road1');
 assert.equal(await page.evaluate(()=>window.soulHarvest.debug.world.prog.waystone),checkpoint);
 console.log('REFRESH_MAP_RESTORED road1');
 await page.getByRole('button',{name:'Game menu',exact:true}).click();
 await page.getByRole('button',{name:'Log out',exact:true}).waitFor();
 await page.getByRole('button',{name:'Save & return to main menu',exact:true}).click();
 await page.getByRole('heading',{name:'Main menu',exact:true}).waitFor();
 assert.deepEqual(errors,[],'refresh and session menu runtime errors');
 console.log('Guest refresh resumes gameplay and explicit menu exit works');
}finally{if(page)await page.screenshot({path:'browser-startup.png'}).catch(()=>{});await browser.close();}

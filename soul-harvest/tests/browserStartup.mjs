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
 // Exercise each daily chamber's real renderer on its Eastern-calendar day,
 // including Grommaw's Tuesday backdrop (previously an undefined theme).
 const home=await page.evaluate(()=>window.soulHarvest.debug.world.mapId);
 for(const [i,boss] of ['morph','beast','speed','summon','magic','ranged','physical'].entries()){
  await page.evaluate(({i,boss})=>{const d=window.soulHarvest.debug;window.__lairRealNow??=Date.now;Date.now=()=>Date.UTC(2026,11,14+i,17);d.loadMap('boss_lair');d.loadMap('lair_chamber_'+boss,'west');},{i,boss});
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>window.soulHarvest.debug.world.mapId),'lair_chamber_'+boss);
  assert.deepEqual(errors,[],'daily chamber renderer: '+boss);
 }
 await page.evaluate(home=>{Date.now=window.__lairRealNow;delete window.__lairRealNow;window.soulHarvest.debug.loadMap(home);},home);
 console.log('ALL_SEVEN_DAILY_CHAMBER_RENDER_AUDIT');
 // A map change drops keys held before it, but never one pressed right after it.
 const mapKeys=await page.evaluate(async home=>{
  const d=window.soulHarvest.debug,key=(type,code)=>document.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
  const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  key('keydown','KeyA');await frames();const before=!!d.inputState.left;
  d.loadMap('boss_lair');const cleared=!d.inputState.left;key('keydown','KeyD');await frames();
  const kept=!!d.inputState.right,stale=!!d.inputState.left;
  key('keyup','KeyA');key('keyup','KeyD');const released=!d.inputState.right;d.loadMap(home);
  return {before,cleared,kept,stale,released};
 },home);
 assert.deepEqual(mapKeys,{before:true,cleared:true,kept:true,stale:false,released:true},'keys across a map change');
 console.log('MAP_CHANGE_INPUT held keys dropped, new presses kept');
 // Reproduce the reported running -> icon strip -> release -> close sequence.
 for(const code of ['KeyD','KeyA']){
  await page.keyboard.down(code);await page.waitForFunction(code=>!!window.soulHarvest.debug.inputState[code==='KeyD'?'right':'left'],code);
  await page.locator('#skillbar .sk-swap').first().click();
  const strip=page.getByRole('dialog',{name:'Choose skill for slot 1'});await strip.waitFor();
  assert.equal(await page.evaluate(()=>window.soulHarvest.debug.inputState.blocked),true);
  assert.equal(await page.evaluate(()=>!!(window.soulHarvest.debug.inputState.left||window.soulHarvest.debug.inputState.right)),false);
  await page.keyboard.up(code);
  await page.keyboard.down(code);await page.keyboard.up(code);
  assert.equal(await page.evaluate(()=>!!(window.soulHarvest.debug.inputState.left||window.soulHarvest.debug.inputState.right)),false);
  await strip.getByRole('button',{name:'Close',exact:true}).click();
  await page.waitForFunction(()=>!window.soulHarvest.debug.inputState.blocked);
  assert.equal(await page.evaluate(()=>!!(window.soulHarvest.debug.inputState.left||window.soulHarvest.debug.inputState.right)),false);
  await page.keyboard.down(code);await page.waitForFunction(code=>!!window.soulHarvest.debug.inputState[code==='KeyD'?'right':'left'],code);await page.keyboard.up(code);
 }
 // Simulate lost release entirely: close strip while original key is still physically held.
 await page.keyboard.down('KeyD');await page.locator('#skillbar .sk-swap').first().click();
 await page.getByRole('dialog',{name:'Choose skill for slot 1'}).getByRole('button',{name:'Close',exact:true}).click();
 await page.keyboard.down('KeyD'); // repeat must not re-arm
 assert.equal(await page.evaluate(()=>!!window.soulHarvest.debug.inputState.right),false);
 await page.keyboard.up('KeyD');
 console.log('SKILL_STRIP_INPUT_RESET both directions and held-key repeat');
 // Level 50 equipment switch: real keyboard and gameplay button use the same path.
 await page.evaluate(()=>{window.soulHarvest.debug.player.level=49;});
 await page.keyboard.press('x');
 assert.equal(await page.evaluate(()=>window.soulHarvest.world.equipmentSetInfo().active),0);
 assert.equal(await page.locator('.quick-set-button').count(),0);
 await page.evaluate(()=>{window.soulHarvest.debug.player.level=50;});
 const switch2=page.getByRole('button',{name:'Switch equipment to Set 2',exact:true});await switch2.waitFor();
 await page.keyboard.press('x');
 await page.waitForFunction(()=>window.soulHarvest.world.equipmentSetInfo().active===1);
 await page.getByRole('button',{name:'Switch equipment to Set 1',exact:true}).click();
 await page.waitForFunction(()=>window.soulHarvest.world.equipmentSetInfo().active===0);
 // A release intercepted by a focused element must not leave right movement held.
 await page.keyboard.down('KeyD');await page.waitForTimeout(120);
 await page.evaluate(()=>document.addEventListener('keyup',e=>e.stopImmediatePropagation(),{capture:true,once:true}));
 await page.keyboard.up('KeyD');await page.waitForTimeout(250);
 assert.ok(Math.abs(await page.evaluate(()=>window.soulHarvest.debug.player.vx))<.1,'right movement released');
 await page.keyboard.down('KeyD');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.keyboard.up('KeyD');await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForTimeout(250);
 assert.ok(Math.abs(await page.evaluate(()=>window.soulHarvest.debug.player.vx))<.1,'focus loss releases movement');
 console.log('EQUIPMENT_SWITCH_KEY_AND_BUTTON level 49 locked, level 50 keyboard and UI round trip');
 // Check actual skill cards with long descriptions and all ranks at phone and desktop widths.
 await page.evaluate(()=>{const d=window.soulHarvest.debug;d.player.level=50;d.world.prog.cls='soulreaver';d.world.prog.tree={reap:3,eternal:3,storm:3};d.world.prog.sp=40;for(const s of d.SOULS)d.soulInv[s.id]=3;});
 await page.getByRole('button',{name:'⚔ Armory',exact:true}).click();
 const arm=page.getByRole('dialog',{name:'Armory',exact:true});
 await arm.getByRole('button',{name:'Settings',exact:true}).click();
 assert.equal(await arm.locator('.bind-row').filter({hasText:'Switch equipment set (Lv 50)'}).count(),1);
 await arm.getByRole('button',{name:'Character',exact:true}).click();
 // Inspect and dismiss worn equipment without changing the saved loadout or inventory.
 const beforeGear=await page.evaluate(()=>JSON.stringify({eq:window.soulHarvest.debug.world.prog.eq,inv:window.soulHarvest.debug.world.prog.inv}));
 const worn=arm.locator('.eq-slot:not(.empty)').first();
 await worn.click();
 await arm.getByRole('button',{name:'Close item details',exact:true}).click();
 assert.equal(await arm.locator('.gear-quick').count(),0);
 await worn.click();
 assert.equal(await arm.locator('.gear-quick').count(),1);
 await worn.click();
 assert.equal(await arm.locator('.gear-quick').count(),0);
 const spare=arm.locator('.inv-item').first();
 if(await spare.count()){
  await spare.click();
  assert.equal(await arm.locator('.gear-quick').count(),1);
  await arm.getByRole('button',{name:'Close item details',exact:true}).click();
  assert.equal(await arm.locator('.gear-quick').count(),0);
  await spare.click();await spare.click();
  assert.equal(await arm.locator('.gear-quick').count(),0);
 }
 assert.equal(await page.evaluate(()=>JSON.stringify({eq:window.soulHarvest.debug.world.prog.eq,inv:window.soulHarvest.debug.world.prog.inv})),beforeGear);
 await arm.getByRole('button',{name:/^Combat/}).click();
 for(const size of [{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
  await page.setViewportSize(size);
  for(const [tab,selector] of [['Active Skills','.skill-catalog .skill'],['Passive Skills','.skill-catalog .ps-soul'],['Class','.ct-node']]){
   await arm.getByRole('button',{name:new RegExp('^'+tab)}).click();
   await arm.locator(selector).first().waitFor();
   const result=await arm.locator(selector).evaluateAll(cards=>cards.map(card=>{
    const name=card.querySelector('.skill-name,.ctn-name'),rank=card.querySelector('.skill-rank,.ctn-rank'),b=card.getBoundingClientRect();
    return {name:name?.textContent,ok:[name,rank,...card.querySelectorAll('.skill-desc,.ctn-now,.ctn-next')].every(el=>{if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&el.scrollHeight<=el.clientHeight+2;})};
   }));
   assert.ok(result.length&&result.every(r=>r.ok),JSON.stringify({size,tab,failures:result.filter(r=>!r.ok)}));
  }
 }
 await arm.getByRole('button',{name:'Close',exact:true}).click();
 console.log('SKILL_LAYOUT_AUDIT active, passive and class cards at phone portrait, landscape and desktop widths');
 // Verify the actual rendered world map, for every room (including optional and hidden areas).
 await page.keyboard.press('m');
 const mapDialog=page.getByRole('dialog',{name:'World Map',exact:true});
 await mapDialog.waitFor();
 assert.ok(await mapDialog.locator('[data-area]').count()<20,'regional map opens by default');
 assert.equal(await mapDialog.locator('.wm-inspector').count(),0);
 await mapDialog.getByRole('button',{name:'Options ▾',exact:true}).click();
 await mapDialog.getByRole('button',{name:'Show all areas',exact:true}).click();
 const catalogue=await page.evaluate(()=>window.soulHarvest.world.mapInfo().maps);
 assert.equal(await mapDialog.locator('[data-area]').count(),catalogue.length);
 for(const m of catalogue){
  await mapDialog.locator('[data-area="'+m.id+'"]').dispatchEvent('click');
  await page.waitForFunction(name=>document.querySelector('.wm-exits-head b')?.textContent===name,m.name);
  const displayed=await mapDialog.locator('[data-door]').evaluateAll(rows=>rows.map(r=>[r.dataset.door,r.dataset.destination]).sort((a,b)=>a[0].localeCompare(b[0])));
  assert.deepEqual(displayed,m.links.map(l=>[l.id,l.to]).sort((a,b)=>a[0].localeCompare(b[0])),m.id);
 }
 assert.equal(await mapDialog.locator('[data-shortcut="true"]').count(),0);
 await mapDialog.getByRole('button',{name:'Show shortcuts',exact:true}).click();
 const paths=await mapDialog.locator('[data-path]').evaluateAll(rows=>rows.map(r=>r.dataset.path));
 assert.equal(new Set(paths).size,paths.length);
 assert.ok(paths.includes('sanc1|sanc3')&&paths.includes('sanc1|sanc3|shortcut'));
 await mapDialog.locator('[data-area="crypt2"]').dispatchEvent('click');
 await page.waitForFunction(()=>document.querySelector('.wm-exits-head b')?.textContent==='Bone Pit');
 // The filtered map is refitted in the same step, never shown at the previous zoom first.
 const refit=await mapDialog.getByRole('button',{name:'Direct paths only',exact:true}).evaluate(async button=>{
  const width=()=>Number(document.querySelector('.wm-svg').getAttribute('width'));
  button.click();await 0;await 0;const first=width();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {first,settled:width()};
 });
 assert.ok(Math.abs(refit.first-refit.settled)<1,'map refit '+JSON.stringify(refit));
 assert.deepEqual((await mapDialog.locator('[data-area]').evaluateAll(rows=>rows.map(r=>r.dataset.area))).sort(),['crypt1','crypt2','crypt_sentinel','swamp1']);
 // Zoom out, zoom in, fit all areas, and confirm every real door side from the SVG.
 const mapSvg=mapDialog.locator('.wm-svg');
 // Direct-path layout changes dimensions and then asynchronously fits its viewport.
 // Wait for the actual fitted scale, not a stale width from the previous layout.
 await page.waitForFunction(()=>{const box=document.querySelector('.wm-scroll'),svg=box?.querySelector('svg');if(!svg)return false;const {width:w,height:h}=svg.viewBox.baseVal;const scale=Math.max(.025,Math.min(1.25,(box.clientWidth-6)/w,(box.clientHeight-6)/h));return Math.abs(Number(svg.getAttribute('width'))-w*scale)<.5;});
 const initialWidth=Number(await mapSvg.getAttribute('width'));
 await mapDialog.getByRole('button',{name:'Zoom out',exact:true}).click();
 await page.waitForFunction(w=>Number(document.querySelector('.wm-svg')?.getAttribute('width'))<w,initialWidth);
 assert.ok(Math.abs(Number(await mapSvg.getAttribute('width'))-initialWidth/1.3)<1);
 await mapDialog.getByRole('button',{name:'Zoom in',exact:true}).click();
 await page.waitForFunction(w=>Math.abs(Number(document.querySelector('.wm-svg')?.getAttribute('width'))-w)<1,initialWidth);
 assert.ok(Math.abs(Number(await mapSvg.getAttribute('width'))-initialWidth)<1);
 await mapDialog.getByRole('button',{name:'Fit entire map',exact:true}).click();
 await page.waitForFunction(()=>{const box=document.querySelector('.wm-scroll'),svg=box?.querySelector('svg');return !!svg&&svg.getBoundingClientRect().width<=box.clientWidth+1&&svg.getBoundingClientRect().height<=box.clientHeight+1;});
 assert.equal(await mapDialog.locator('[data-area]').count(),catalogue.length);
 const check=await mapDialog.locator('.wm-svg').evaluate((svg,maps)=>{
  const nodes=Object.fromEntries([...svg.querySelectorAll('[data-area]')].map(n=>[n.dataset.area,[n.transform.baseVal.getItem(0).matrix.e+71,n.transform.baseVal.getItem(0).matrix.f+33]]));
  let checked=0,wrong=[];
  for(const edge of svg.querySelectorAll('[data-path]')){
   const [from,to,kind]=edge.dataset.path.split('|'),points=edge.querySelector('polyline:last-child').points;
   for(const [id,dst,first,second] of [[from,to,0,1],[to,from,points.numberOfItems-1,points.numberOfItems-2]]){
    const m=maps.find(m=>m.id===id),links=m.links.filter(l=>l.to===dst),door=links.length>1?links.find(l=>Boolean(l.shortcut)===(kind==='shortcut')):links[0];
    if(!door)continue;
    checked++;const way=({left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]})[door.dir||(door.x<m.width/2?'left':'right')];
    const a=points.getItem(first),b=points.getItem(second),across=way[0]?a.x-nodes[id][0]:a.y-nodes[id][1];
    if((way[0]&&Math.sign(b.x-a.x)!==way[0])||(way[1]&&Math.sign(b.y-a.y)!==way[1])||Math.abs(across)>1)wrong.push(edge.dataset.path+' '+id);
   }
  }return {checked,wrong};
 },catalogue);
 assert.deepEqual(check.wrong,[]);
 assert.ok(check.checked>180);
 await page.screenshot({path:'browser-world-map-fit.png'});
 await mapDialog.getByRole('button',{name:'My location',exact:true}).click();
 assert.ok(await mapDialog.locator('[data-area]').count()<20);
 await mapDialog.getByRole('button',{name:'Options ▴',exact:true}).click();
 for(const size of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){await page.setViewportSize(size);const bounds=await mapDialog.evaluate(el=>{const map=el.querySelector('.wm-map-stage').getBoundingClientRect(),dialog=el.getBoundingClientRect();return {ratio:map.height/dialog.height,scroll:el.scrollHeight-el.clientHeight};});assert.ok(bounds.ratio>.5&&bounds.scroll<=2,JSON.stringify({size,bounds}));}
 await page.setViewportSize({width:1280,height:800});
 await mapDialog.getByRole('button',{name:'Close',exact:true}).click();
 console.log('WORLD_MAP_ZOOM_AND_DIRECTIONS '+JSON.stringify(check));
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
}catch(error){
 // CI job logs need a sign-in; an annotation shows which check failed on the public run page.
 if(process.env.GITHUB_ACTIONS)console.log('::error title=browserStartup::'+String(error.stack||error).slice(0,1500).replace(/%/g,'%25').replace(/\r?\n/g,'%0A'));
 throw error;
}finally{if(page)await page.screenshot({path:'browser-startup.png'}).catch(()=>{});await browser.close();}

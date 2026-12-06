// Exercise the built app in Chrome, with isolated mock RPC responses.
// The real database is tested separately with rollback-only SQL.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const url='http://127.0.0.1:4173';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
const modes=['Classic','Undercover','Chaos','Accomplice'];
try{
 for(let i=0;i<40;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const mode of modes){
  const context=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width:390,height:844}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',mode,e.stack)});
  let phase='lobby',settings={},started=0,rejected=false,allyTarget=null,signalTarget=null;
  const players=Array.from({length:mode==='Accomplice'?5:4},(_,i)=>({id:'p'+i,name:'Player '+i,emoji:'🎭',spectator:false,departed:false,host:i===0,total:0}));
  const snapshot=()=>({code:'AABBCCDD',me:'p0',host:true,registered:false,settings:{...settings,chaosV2:true},phase,players,gameId:phase==='lobby'?null:'test-round',own:phase==='lobby'?null:{role:mode==='Accomplice'?'accomplice':'crewmate',allyTarget,signalTarget,word:'Chair',objective:mode==='Chaos'?'Cast your vote and receive no votes':null},serverNow:new Date().toISOString(),deadline:phase==='lobby'?null:new Date(Date.now()+60000).toISOString(),chaos:mode==='Chaos'&&phase!=='lobby'?'quick_debate':null,clues:[],results:[],count:0,required:4});
  await page.route('**/rest/v1/rpc/**',async route=>{
   const request=route.request(),name=request.url().split('/').pop(),p=request.postDataJSON()||{};
   if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,OPTIONS'}});return;}
   let data={};
   if(name==='bluff_rewards')data={registered:false,styles:[],trophies:[]};
   else if(name==='playvolt_chat')data={enabled:phase==='lobby',canSend:phase==='lobby',messages:[]};
   else if(name==='bluff_room_action'){
    if(p.action==='create')settings=p.payload.settings;
    if(p.action==='start'){if(mode==='Classic'&&!rejected){rejected=true;await route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"message":"Test start rejection"}'});return;}started++;assert.equal(settings.chaos,mode==='Chaos');assert.equal(settings.roles,['Chaos','Undercover'].includes(mode));if(mode==='Accomplice'){assert.equal(settings.accomplice,true);assert.equal(p.payload.accompliceV1,true);}phase='role';}
    if(p.action==='secret_signal'){assert.equal(mode,'Accomplice');assert.equal(p.payload.phase,'review2');assert.equal(p.payload.gameId,'test-round');assert.equal(p.payload.text,'88 keys');signalTarget=p.payload.target;}
    if(p.action==='identify_ally'){assert.equal(mode,'Accomplice');assert.equal(p.payload.phase,'discussion');assert.equal(p.payload.gameId,'test-round');allyTarget=p.payload.target;}
    data=snapshot();
   }
   await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
  });
  await page.goto(url);
  if(mode==='Classic'){
   await page.getByRole('button',{name:'☰ Menu',exact:true}).click();
   await page.getByRole('button',{name:'📺 Show on TV',exact:true}).click();
   await page.getByText('1009970',{exact:true}).waitFor();
   assert.equal(await page.getByRole('link',{name:'127.0.0.1:4173/app-preview',exact:true}).getAttribute('href'),'/app-preview');
   await page.getByRole('button',{name:'Close',exact:true}).click();
  }
  await page.locator('#online-name').fill('Test host');
  await page.locator('.modes button').filter({has:page.getByText(mode,{exact:true})}).click();
  await page.getByRole('button',{name:'Create '+mode+' room',exact:true}).click();
  if(mode==='Classic'){
   await page.getByRole('button',{name:'Show on TV',exact:true}).click();
   await page.getByText('1009970',{exact:true}).waitFor();
   await page.locator('#pair-tv-code').fill('ACDE34');
   await page.getByRole('button',{name:'Connect TV',exact:true}).click();
   await page.getByText('✓ TV connected to this room.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
  }
  await page.getByRole('button',{name:'Start game',exact:true}).click({timeout:10000});
  if(mode==='Classic'){await page.getByText('Could not start: Test start rejection',{exact:true}).waitFor({timeout:10000});await page.waitForTimeout(2200);assert.equal(await page.getByText('Could not start: Test start rejection',{exact:true}).isVisible(),true);await page.getByRole('button',{name:'Start game',exact:true}).click({timeout:10000});}
  await page.getByRole('heading',{name:'Your secret role',exact:true}).waitFor({timeout:10000});
  if(mode==='Classic'){await page.locator('.room-sticky .brand-status').evaluate(el=>{for(let i=0;i<5;i++)el.click()});assert.equal(await page.locator('.bluff-admin-roles').count(),0);assert.equal(await page.locator('.bluff-admin-note').count(),0);}
  if(mode==='Classic'){
   await page.locator('.rolecard h1').filter({hasText:'Chair'}).waitFor();
   await page.getByRole('button',{name:'Français',exact:true}).click();
   await page.getByRole('heading',{name:'Ton rôle secret',exact:true}).waitFor({timeout:10000});
   await page.locator('.rolecard h1').filter({hasText:'Chaise'}).waitFor();
   assert.equal(await page.locator('html').getAttribute('lang'),'fr');
   assert.equal(await page.evaluate(()=>localStorage.getItem('playvolt_bluff_language_v1')),'fr');
   await page.reload();
   await page.getByRole('heading',{name:'Ton rôle secret',exact:true}).waitFor({timeout:10000});
   await page.locator('.rolecard h1').filter({hasText:'Chaise'}).waitFor();
   await page.getByRole('button',{name:'English',exact:true}).click();
   await page.getByRole('heading',{name:'Your secret role',exact:true}).waitFor({timeout:10000});
   await page.locator('.rolecard h1').filter({hasText:'Chair'}).waitFor();
   console.log('PASS same assigned word in both languages; preference survives refresh');
  }
  if(mode==='Accomplice'){
   await page.getByRole('heading',{name:'Accomplice',exact:true}).waitFor();
   phase='review2';await page.getByRole('heading',{name:'📡 Secret Signal',exact:true}).waitFor({timeout:15000});await page.locator('#signal-recipient').selectOption('p1');await page.locator('#signal-clue').fill('88 keys');await page.getByRole('button',{name:'Send secret signal',exact:true}).click();await page.getByText('Signal sent to: Player 1',{exact:true}).waitFor({timeout:10000});assert.equal(signalTarget,'p1');await page.locator('#signal-clue').waitFor({state:'detached',timeout:10000});await page.locator('#signal-recipient').waitFor({state:'detached',timeout:10000});
   phase='discussion';
   await page.getByRole('heading',{name:'🐍 Find your ally',exact:true}).waitFor({timeout:15000});
   await page.locator('.ally-selection').getByRole('button',{name:/Player 1/}).click();
   await page.getByRole('button',{name:'Lock ally identification',exact:true}).click();
   await page.getByText('Locked suspect: Player 1',{exact:true}).waitFor({timeout:10000});
   assert.equal(allyTarget,'p1');
   assert.equal(await page.getByRole('button',{name:'Lock ally identification',exact:true}).count(),0);
   phase='vote';await page.getByRole('heading',{name:'Redirect the vote',exact:true}).waitFor({timeout:15000});
   await page.getByText('Locked suspect: Player 1',{exact:true}).waitFor();
   console.log('PASS Accomplice private selection and separate vote');
  }
  assert.equal(started,1);assert.deepEqual(errors,[]);
  console.log('PASS online click and role screen',mode);
  await context.close();
  const practice=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width:390,height:844}});
  const p=await practice.newPage(),practiceErrors=[];
  p.on('pageerror',e=>{practiceErrors.push(e.message);console.error('PAGEERROR practice',mode,e.stack)});
  await p.route('**/rest/v1/rpc/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"registered":false,"styles":[],"trophies":[]}'}));
  await p.goto(url);
  await p.getByRole('button',{name:'Practice with bots',exact:true}).click();
  await p.locator('#name').fill('Practice host');
  await p.locator('.modes button').filter({has:p.getByText(mode,{exact:true})}).click();
  await p.getByRole('button',{name:'Create '+mode+' practice room',exact:true}).click();
  await p.getByRole('button',{name:/^Start game · /}).click();
  await p.getByRole('heading',{name:'Your secret role',exact:true}).waitFor({timeout:10000});
  assert.deepEqual(practiceErrors,[]);
  console.log('PASS practice click and role screen',mode);
  await practice.close();
 }
 // Mock a signed-in admin/nonadmin and a restored registered seat. Real access
 // enforcement is covered by the SQL rollback test, not this UI mock.
 for(const allowed of [true,false]){
  const context=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width:390,height:844}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const id='11111111-1111-4111-8111-111111111111',exp=Math.floor(Date.now()/1000)+3600;
  const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:new Date().toISOString()};
  const token=Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:id,exp,role:'authenticated',aud:'authenticated'})).toString('base64url')+'.mock';
  await page.addInitScript(({token,user,exp})=>{
   localStorage.setItem('sb-eybzbtyfafmqbkulyvog-auth-token',JSON.stringify({access_token:token,refresh_token:'mock-refresh',expires_at:exp,expires_in:3600,token_type:'bearer',user}));
   sessionStorage.setItem('playvolt_bluff_seat_v1',JSON.stringify({code:'AABBCCDD',token:'a'.repeat(64),registered:true}));
  },{token,user,exp});
  let checks=0,peeks=0;
  await page.route('https://eybzbtyfafmqbkulyvog.supabase.co/**',async route=>{
   const req=route.request(),name=new URL(req.url()).pathname.split('/').pop();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   let data={};
   if(name==='am_i_admin'){checks++;data=allowed}
   else if(name==='bluff_admin_roles'){peeks++;assert.equal(allowed,true);assert.equal(req.postDataJSON().game_id,'test-round');assert.equal(req.postDataJSON().seat_token,'a'.repeat(64));data={gameId:'test-round',roles:[{id:'p0',role:'crewmate'},{id:'p1',role:'imposter'},{id:'p2',role:'accomplice'},{id:'p3',role:'crewmate'},{id:'p4',role:'crewmate'}]}}
   else if(name==='bluff_room_action')data={code:'AABBCCDD',me:'p0',host:true,registered:true,phase:'role',settings:{accomplice:true},gameId:'test-round',own:{role:'crewmate',word:'Chair'},players:Array.from({length:5},(_,i)=>({id:'p'+i,name:'Player '+i,emoji:'🎭',total:0,host:i===0})),serverNow:new Date().toISOString(),deadline:new Date(Date.now()+60000).toISOString(),results:[],clues:[],count:0,required:5};
   else if(name==='profiles')data={id,nickname:'Test admin'};
   else if(name==='user')data=user;
   else if(name==='playvolt_chat')data={enabled:false,canSend:false,messages:[]};
   await route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify(data)});
  });
  await page.goto(url);await page.getByRole('heading',{name:'Your secret role',exact:true}).waitFor({timeout:15000});
  assert.equal(peeks,0);assert.equal(await page.locator('.bluff-admin-roles').count(),0);
  const brand=page.locator('.room-sticky .brand-status');
  await brand.evaluate(el=>{for(let i=0;i<5;i++)el.click()});
  if(allowed){
   await page.locator('.bluff-admin-roles').getByText('Imposter',{exact:true}).waitFor({timeout:10000});
   assert.equal(await page.locator('.bluff-admin-roles').getByText('Accomplice',{exact:true}).count(),1);
   await page.waitForTimeout(1100);
   await brand.evaluate(el=>{el.click();el.click()});
   await page.locator('.bluff-admin-roles').waitFor({state:'detached',timeout:10000});
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('bluff_admin_view_v1')),null);
  }else{
   await page.waitForTimeout(1200);assert.equal(peeks,0);assert.equal(await page.locator('.bluff-admin-roles').count(),0);assert.equal(await page.locator('.bluff-admin-note').count(),0);
  }
  assert.ok(checks>0);assert.deepEqual(errors,[]);await context.close();
  console.log('PASS hidden admin role view and permission gate',allowed);
 }
 for(const native of [false,true]){
  const context=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width:1280,height:720},userAgent:native?'Mozilla/5.0 PlayVoltTV/Bluff':undefined});
  const page=await context.newPage();let paired=false,phase='lobby';const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/rest/v1/rpc/**',async r=>{const p=r.request().postDataJSON()||{};let data;
   if(p.action==='disconnect'){paired=false;data={};}
   else if(!paired)data={pairCode:'ACDE34',expiresAt:new Date(Date.now()+600000).toISOString(),serverNow:new Date().toISOString()};
   else data={paired:true,phase,code:'AABBCCDD',gameId:phase==='lobby'?null:'tv-round',players:Array.from({length:10},(_,i)=>({id:'p'+i,name:'Player '+i,emoji:'🎭',total:0})),deadline:new Date(Date.now()+60000).toISOString(),serverNow:new Date().toISOString(),count:0,required:10,word:'Piano',clues:[{round:1,author:'p1',text:'DO NOT DISPLAY CLUE'}],own:{role:'imposter'},adminRoles:[{role:'imposter'}],chaos:'mute_player',results:Array.from({length:10},(_,i)=>({id:'p'+i,role:i===0?'imposter':i===1?'accomplice':'crewmate',points:i===0?3:1,votes:2,objective:'DO NOT DISPLAY MISSION',signalBonus:1,allyTarget:'p1'}))};
   await r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
  });
  await page.goto(url+'/?tv=pair');await page.getByLabel('TV code ACDE34',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'🔊 Start sound & full screen',exact:true}).count(),native?0:1);
  paired=true;await page.getByText('AABBCCDD',{exact:true}).waitFor();
  phase='clue1';await page.getByRole('heading',{name:'ROUND 1 · SUBMIT CLUES',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2),true);
  for(const secret of ['Piano','Imposter','Accomplice','DO NOT DISPLAY CLUE','DO NOT DISPLAY MISSION','Secret Signal bonus','Silenced!'])assert.equal(await page.getByText(secret,{exact:true}).count(),0);
  phase='review2';await page.getByRole('heading',{name:'ROUND 2 · REVIEW',exact:true}).waitFor({timeout:15000});assert.equal(await page.locator('.tv-completion').count(),0);
  phase='reveal';await page.getByRole('heading',{name:'Piano',exact:true}).waitFor({timeout:15000});
  assert.equal(await page.locator('.tv-score-row').count(),10);
  for(const extra of ['Revealed clues','VOTING RESULTS','DO NOT DISPLAY CLUE','DO NOT DISPLAY MISSION','Secret Signal bonus','Accomplice protection score'])assert.equal(await page.getByText(extra,{exact:true}).count(),0);
  await page.waitForTimeout(500);
  const fit=await page.evaluate(()=>{const m=document.querySelector('.tv-main');return {height:m.clientHeight,scroll:m.scrollHeight,rows:[...document.querySelectorAll('.tv-score-row')].map(r=>({top:r.getBoundingClientRect().top,bottom:r.getBoundingClientRect().bottom}))}});
  assert.ok(fit.scroll<=fit.height+2&&fit.rows.every(r=>r.top>=0&&r.bottom<=720),JSON.stringify(fit));
  await page.getByRole('button',{name:'Connect another room',exact:true}).click();
  await page.getByLabel('TV code ACDE34',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS TV pairing, live phase, reconnect and native fullscreen controls',native);
 }
}finally{await browser?.close();server.kill('SIGTERM')}

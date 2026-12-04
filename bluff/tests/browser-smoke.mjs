// Exercise the built app in Chrome, with isolated mock RPC responses.
// The real database is tested separately with rollback-only SQL.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const url='http://127.0.0.1:4173';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
const modes=['Classic','Undercover','Chaos'];
try{
 for(let i=0;i<40;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const mode of modes){
  const context=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width:390,height:844}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',mode,e.stack)});
  let phase='lobby',settings={},started=0,rejected=false;
  const players=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player '+i,emoji:'🎭',spectator:false,departed:false,host:i===0,total:0}));
  const snapshot=()=>({code:'AABBCCDD',me:'p0',host:true,registered:false,settings:{...settings,chaosV2:true},phase,players,gameId:phase==='lobby'?null:'test-round',own:phase==='lobby'?null:{role:'crewmate',word:'Chair',objective:mode==='Chaos'?'Cast your vote and receive no votes':null},serverNow:new Date().toISOString(),deadline:phase==='lobby'?null:new Date(Date.now()+60000).toISOString(),chaos:mode==='Chaos'&&phase!=='lobby'?'quick_debate':null,clues:[],results:[],count:0,required:4});
  await page.route('**/rest/v1/rpc/**',async route=>{
   const request=route.request(),name=request.url().split('/').pop(),p=request.postDataJSON()||{};
   if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,OPTIONS'}});return;}
   let data={};
   if(name==='bluff_rewards')data={registered:false,styles:[],trophies:[]};
   else if(name==='playvolt_chat')data={enabled:phase==='lobby',canSend:phase==='lobby',messages:[]};
   else if(name==='bluff_room_action'){
    if(p.action==='create')settings=p.payload.settings;
    if(p.action==='start'){if(mode==='Classic'&&!rejected){rejected=true;await route.fulfill({status:400,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"message":"Test start rejection"}'});return;}started++;assert.equal(settings.chaos,mode==='Chaos');assert.equal(settings.roles,mode!=='Classic');phase='role';}
    data=snapshot();
   }
   await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
  });
  await page.goto(url);
  await page.locator('#online-name').fill('Test host');
  await page.locator('.modes button').filter({has:page.getByText(mode,{exact:true})}).click();
  await page.getByRole('button',{name:'Create online room',exact:true}).click();
  await page.getByRole('button',{name:'Start game',exact:true}).click({timeout:10000});
  if(mode==='Classic'){await page.getByText('Could not start: Test start rejection',{exact:true}).waitFor({timeout:10000});await page.waitForTimeout(2200);assert.equal(await page.getByText('Could not start: Test start rejection',{exact:true}).isVisible(),true);await page.getByRole('button',{name:'Start game',exact:true}).click({timeout:10000});}
  await page.getByRole('heading',{name:'Your secret role',exact:true}).waitFor({timeout:10000});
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
  await p.getByRole('button',{name:'Create demo room',exact:true}).click();
  await p.getByRole('button',{name:/^Start game · /}).click();
  await p.getByRole('heading',{name:'Your secret role',exact:true}).waitFor({timeout:10000});
  assert.deepEqual(practiceErrors,[]);
  console.log('PASS practice click and role screen',mode);
  await practice.close();
 }
}finally{await browser?.close();server.kill('SIGTERM')}

// Browser-level regression: four viewport sizes, both languages, private player and TV views.
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const url='http://127.0.0.1:4174';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4174','--strictPort'],{stdio:'inherit'});
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
let browser;
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,OPTIONS'};
const players=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player '+i,emoji:'🎭',spectator:false,departed:false,host:i===0,total:0}));
const hint={en:'Tools for measuring, observing or finding your way.',fr:'Des outils pour mesurer, observer ou s’orienter.'};
const status=players.map((p,i)=>({id:p.id,submitted:i!==0,muted:false}));
const prior=[{id:'past-visible',round:1,own:false,author:'p1',text:'keys'},{id:'past-hidden',round:1,own:false,author:'p2',text:null}];
try{
 for(let i=0;i<40;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch(executablePath?{executablePath,headless:true,args:['--no-sandbox']}:{channel:'chrome',headless:true});
 for(const [width,height] of [[360,640],[390,844],[844,390],[1280,800]]){
  const context=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width,height}});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let phase='role',submitted=false,role='imposter',seen=[];
  await page.addInitScript(()=>{localStorage.setItem('playvolt_bluff_seat_v1',JSON.stringify({code:'AABBCCDD',token:'a'.repeat(64),registered:false}));localStorage.setItem('playvolt_bluff_language_v1','en')});
  const snapshot=()=>({code:'AABBCCDD',me:'p0',host:true,registered:false,settings:{wordAssist:true},gameId:'test-round',phase,players,
   own:{role,word:role==='imposter'?null:'Piano',...(role==='imposter'?{category:'Everyday objects',hint,revealsRemaining:phase==='clue2'?1:2}:{}),submitted},
   serverNow:new Date().toISOString(),deadline:new Date(Date.now()+60000).toISOString(),count:3,required:4,results:[],submissionStatus:status,
   clues:phase==='clue2'?prior:phase==='clue1'?[{id:'z',round:1,author:'p2',own:false,text:null},{id:'a',round:1,author:'p1',own:false,text:null}]:[]});
  await page.route('**/rest/v1/rpc/**',async route=>{
   const req=route.request();if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   const p=req.postDataJSON()||{},name=req.url().split('/').pop();let data={};
   if(name==='bluff_rewards')data={registered:false,styles:[],trophies:[]};
   else if(name==='playvolt_chat')data={enabled:false,canSend:false,messages:[]};
   else if(name==='bluff_room_action'){
    if(p.action==='clue'){seen.push(p.payload.text);submitted=true;}
    data=snapshot();
   }
   await route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify(data)});
  });
  await page.goto(url);
  await page.getByText(hint.en,{exact:false}).waitFor({timeout:15000});
  await page.getByRole('button',{name:'Français',exact:true}).click();
  await page.getByText(hint.fr,{exact:false}).waitFor();
  await page.getByRole('button',{name:'English',exact:true}).click();
  phase='clue1';await page.locator('#online-clue').waitFor({timeout:15000});
  await page.getByText(hint.en,{exact:false}).waitFor();
  assert.equal(await page.getByText('Waiting',{exact:true}).count(),0);
  assert.equal(await page.locator('.clue small').filter({hasText:'Player '}).count(),0);
  const submit=page.getByRole('button',{name:'Submit clue',exact:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  // Critical action fits in portrait; short landscape may require natural vertical scroll.
  if(height>=640)assert.ok((await submit.boundingBox()).y+(await submit.boundingBox()).height<=height, 'submit clipped at '+width+'x'+height);
  await page.locator('#online-clue').fill('test association');await submit.click();
  await page.getByText('✓ Clue submitted',{exact:true}).waitFor();assert.deepEqual(seen,['test association']);
  submitted=false;phase='clue2';
  await page.getByText('Previously revealed clues (1)',{exact:true}).waitFor({timeout:15000});
  await page.getByText('Previously revealed clues (1)',{exact:true}).click();
  await page.getByText('keys',{exact:true}).waitFor();
  assert.equal(await page.getByText('Previously revealed clues (2)',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(process.env.BLUFF_SCREENSHOTS)await page.screenshot({path:process.env.BLUFF_SCREENSHOTS+'/clue2-'+width+'x'+height+'.png',fullPage:true});
  role='crewmate';phase='clue1';await page.locator('.wordstrip').filter({hasText:'Piano'}).waitFor({timeout:15000});
  assert.equal(await page.getByText(hint.en,{exact:false}).count(),0);
  assert.equal(await page.getByText('Waiting',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS imposter, crew, bilingual private hint, prior clue recall and anonymous progress',width,height);
 }
 const context=await browser.newContext({serviceWorkers:'block',locale:'en-CA',viewport:{width:1280,height:720}});
 const page=await context.newPage();await page.route('**/rest/v1/rpc/**',async route=>{
  const req=route.request();if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  const data={paired:true,phase:'clue1',code:'AABBCCDD',gameId:'test-round',players,deadline:new Date(Date.now()+60000).toISOString(),serverNow:new Date().toISOString(),count:3,required:4,submissionStatus:status};
  await route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify(data)});
 });
 await page.goto(url+'/?tv=pair');await page.getByRole('heading',{name:'ROUND 1 · SUBMIT CLUES',exact:true}).waitFor({timeout:15000});
 assert.equal(await page.getByText('Waiting',{exact:true}).count(),0);
 assert.equal(await page.getByText('✓ Clue submitted',{exact:true}).count(),0);
 await page.getByText('3/4 clues',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2),true);
 if(process.env.BLUFF_SCREENSHOTS)await page.screenshot({path:process.env.BLUFF_SCREENSHOTS+'/tv-1280x720.png'});
 console.log('PASS TV aggregate-only clue count and no named waiting statuses');
 await context.close();
}finally{await browser?.close();server.kill();}

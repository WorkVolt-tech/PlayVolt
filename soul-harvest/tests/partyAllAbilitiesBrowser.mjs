// Actual ordinary gameplay sender and receiver in isolated guest browsers.
// Never connect to a real account or database. Derive every skill from the
// shipped catalogue, not a hand-selected subset of private authority fixtures.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors=[],failures=[],results=[];
async function client(){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await c.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://**/*',r=>r.abort());
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await p.getByRole('button',{name:'Play as guest',exact:true}).click();
 await p.getByRole('button',{name:'♂ Male',exact:true}).click();
 await p.getByRole('checkbox',{name:'I understand this choice cannot be changed.'}).check();
 await p.getByRole('button',{name:'Begin adventure',exact:true}).click();
 await p.getByRole('button',{name:/^(Begin|Continue) solo story$/}).click();
 await p.waitForFunction(()=>!!window.soulHarvest?.debug?.game);
 await p.getByRole('button',{name:'Begin the hunt',exact:true}).click();
 await p.evaluate(()=>window.soulHarvest.setNetworkPaused(true));
 return p;
}
try{
 const sender=await client(),receiver=await client();
 // Reproduce the owner's exact residual-crouch sword discrepancy on the
 // original hero renderer, using two independent browser canvases.
 await sender.evaluate(()=>{const d=window.soulHarvest.debug;d.loadMap('haven');d.game.enemies=[];});
 // Keep the receiving camera on the shared encounter. Default Haven load
 // places it at the east portal, over 1000 units from this test's caster.
 await receiver.evaluate(()=>{const d=window.soulHarvest.debug;d.loadMap('haven',null,{x:400,y:350-d.player.h/2-1});d.game.enemies=[];});
 for(const dir of [-1,1]){
  const {pose,local}=await sender.evaluate(dir=>{
   const h=window.soulHarvest,d=h.debug,p=d.player;Object.assign(p,{x:300,y:d.GROUND-p.h/2,dir,onGround:true,vx:0,vy:0,atk:null,castT:0,dead:false,iframes:0,crouching:false,crouchAmt:.0001,lean:0,squash:0,flip:0,dashing:false,plunging:false,guarding:false,hang:null,cling:0,climb:false,wraith:false,stonePose:null,animT:100});
   let local=null;window.__partyWeaponPoseAudit=row=>{if(!row.remote&&row.weapon==='sword')local=row;};
   try{h.step(performance.now());return {pose:h.partyPose(),local};}finally{delete window.__partyWeaponPoseAudit;}
  },dir);
  assert.ok(local?.ready&&local.angle<0,'original sword ready stance not sampled');
  for(const transport of ['ws','rpc']){
   const result=await receiver.evaluate(({pose,transport})=>{
    const h=window.soulHarvest;let remote=null;window.__partyWeaponPoseAudit=row=>{if(row.remote)remote=row;};
    if(transport==='rpc'){delete pose.crouching;delete pose.attackState;delete pose.animT;delete pose.castSeq;}
    try{h.setPartyPeers([]);h.setPartyPeers([{id:'pose-test',name:'Pose test',pose,transport,stream:'pose-test',seq:1,received:performance.now()}]);h.step(performance.now());return remote;}finally{delete window.__partyWeaponPoseAudit;h.setPartyPeers([]);}
   },{pose,transport});
   assert.ok(result?.ready&&result.angle<0,'remote sword lost its ready stance: '+JSON.stringify(result));
   assert.equal(result.dir,dir);assert.equal(result.crouching,false);
   // Legacy RPC packets carry no animation clock, so idle breathing (.035 rad) may be out of phase.
   assert.ok(Math.abs(result.angle-local.angle)<(transport==='rpc'?.036:.03),'local and remote sword angles disagree');
  }
  const cast=await receiver.evaluate(pose=>{
   const h=window.soulHarvest;let remote=null;window.__partyWeaponPoseAudit=row=>{if(row.remote)remote=row;};
   const draw=(cast,received)=>{h.setPartyPeers([]);h.setPartyPeers([{id:'pose-test',name:'Pose test',pose:{...pose,cast,castId:'fire',castSeq:3},transport:'ws',stream:'cast-test',seq:1,received}]);h.step(performance.now());return remote;};
   try{return {active:draw(250,performance.now()),expired:draw(250,performance.now()-500)};}finally{delete window.__partyWeaponPoseAudit;h.setPartyPeers([]);}
  },pose);
  assert.ok(cast.active?.casting&&!cast.active.ready);
  assert.ok(cast.expired?.ready&&!cast.expired.casting&&cast.expired.angle<0);
 }
 console.log('PARTY_READY_POSE_AUDIT both facings, WS and legacy RPC, cast expiry, actual hero draw');
 const cases=await sender.evaluate(()=>{
  const h=window.soulHarvest,d=h.debug,p=d.world.prog;d.player.level=50;p.cls=null;p.tree={};p.flags.hadClass=false;
  const souls=d.SOULS.filter(s=>typeof s.use==='function').map(s=>({id:s.id,cls:null}));
  const classes=h.world.treeInfo().classes.flatMap(c=>c.branches.flatMap(b=>b.nodes.filter(n=>n.kind==='active').map(n=>({id:'c_'+n.id,cls:c.id}))));
  return [...souls,...classes];
 });
 assert.ok(cases.length>=74,'catalogue unexpectedly incomplete: '+cases.length);
 await receiver.evaluate(()=>{
  const h=window.soulHarvest,d=h.debug;d.loadMap('haven',null,{x:400,y:350-d.player.h/2-1});d.game.enemies=[];
  window.__partyAbilityAudit=null;
 });
 // Every catalogue skill is exercised on both facings, not just the default right-facing pose.
 const directionalCases=cases.flatMap(item=>[-1,1].map(dir=>({...item,dir})));
 for(const item of directionalCases){
  try{
   const output=await sender.evaluate(({id,cls,dir})=>{
    const h=window.soulHarvest,d=h.debug,g=d.game,p=d.player,prog=d.world.prog;
    prog.cls=cls;prog.tree=cls?{[id.slice(2)]:1}:{};p.level=50;
    d.loadMap('haven',null,{x:dir===1?300:500,y:350-p.h/2-1});g.enemies=[];g.equip=[null,null];g.skillCD=[0,0];
    Object.assign(p,{x:dir===1?300:500,y:d.GROUND-p.h/2,vx:0,vy:0,onGround:true,dir,dead:false,hp:10000,maxHp:10000,mp:10000,maxMp:10000,iframes:1e6,stunT:0,chillT:0,castT:0,castForm:null,wraith:false,wraithT:0,stonePose:null,glacierCharge:null,ghosts:[]});
    for(const dx of [48,95,155,205]){
     const e=new d.Enemy(d.ET.skeleton,p.x+dir*dx,d.GROUND-d.ET.skeleton.h/2);
     Object.assign(e,{hp:1000000,maxHp:1000000,stun:1000000});g.enemies.push(e);
    }
    if(!cls)d.soulInv[id]=3;
    h.setEquip(0,id);if(!g.equip[0])throw Error('equip failed');
    g.skillCD[0]=0;g.spellPow=30;
    g.useSkill(0);if(!(g.skillCD[0]>0))throw Error('cast rejected');
    const packets=[],seen=new Set(),localKinds=new Set(),unmapped=new Set();let other=false;
    for(let i=0;i<=180;i++){
     if(i)g.update(1000/60);
     const pose=h.partyPose();if(!pose)throw Error('no party pose');
     const kinds=[...Object.entries(pose.abilityFX||{}).flatMap(([key,rows])=>Array.isArray(rows)?rows.map(o=>key+':'+(o.visualKind||o.key||o.id||o.kind||key)):[]),...(pose.arts||[]).map(o=>'arts:'+o.kind)];
     for(const f of d.fxs){
      if(f.t<0||f.delay>0)continue;
      if(f.visualKind)localKinds.add(f.visualKind);
      if(f.legendaryVisualId)localKinds.add(f.legendaryVisualId);
      if(f.visual)localKinds.add('art:'+f.visual.kind);
      if(!f.visualKind&&!f.visual&&!f.legendaryVisualId&&!f.partyMissile&&!f.partyMasteryWave&&typeof f.draw==='function'&&!/^draw\s*\(\)\s*\{\s*\}$/.test(String(f.draw)))unmapped.add(String(f.draw).slice(0,100));
     }
     other ||= !!(pose.stonePose||pose.wraith||pose.ghostPoses?.length||pose.visualEvents?.length||pose.arts?.length||pose.fx?.length);
     // Keep up to three distinct points in the life of each original effect.
     const tags=kinds.map(k=>k+':'+Math.min(2,Math.floor(i/15)));
     if(tags.some(k=>!seen.has(k))&&packets.length<24){tags.forEach(k=>seen.add(k));packets.push(JSON.parse(JSON.stringify(pose)));}
    }
    return {packets,localKinds:[...localKinds],unmapped:[...unmapped],other};
   },item);
   const rendered=await receiver.evaluate(({packets})=>{
    const h=window.soulHarvest,report={},fail=[];
    window.__partyAbilityAudit={
     before(ctx,key,row){
      const k=key+':'+(row?.visualKind||row?.key||row?.kind||row?.id||key);
      if(report[k]?.pixels>0)return {k};
      return {k,w:ctx.canvas.width,h:ctx.canvas.height,old:ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data};
     },
     after(ctx,key,row,before,error){
      if(error){fail.push({key,kind:row?.visualKind||row?.id||row?.key||row?.kind,error});return;}
      if(!before)return;const r=report[before.k]??={draws:0,pixels:0};r.draws++;
      if(!before.old)return;const b=ctx.getImageData(0,0,before.w,before.h).data;
      let n=0;for(let i=0;i<b.length;i+=4)if(b[i]!==before.old[i]||b[i+1]!==before.old[i+1]||b[i+2]!==before.old[i+2]||b[i+3]!==before.old[i+3])n++;
      r.pixels=Math.max(r.pixels,n);
     }
    };
    try{for(const [i,pose] of packets.entries()){
     h.setPartyPeers([]);h.setPartyPeers([{id:'audit-'+i,name:'Caster',pose,transport:'ws',stream:'audit',seq:i,received:performance.now()}]);h.step(performance.now());
    }}finally{window.__partyAbilityAudit=null;h.setPartyPeers([]);}
    return {report,fail};
   },{packets:output.packets});
   const row={id:item.id,cls:item.cls,dir:item.dir,source:output.localKinds,receiver:rendered.report,unmapped:output.unmapped,other:output.other,errors:rendered.fail};
   results.push(row);console.log('PARTY_SKILL_VISUAL '+JSON.stringify(row));
   if(item.id==='abyssal'){const waves=output.packets.flatMap(p=>p.abilityFX?.soulEffects||[]).filter(o=>o.visualKind==='creature_abyssal1');if(!waves.length||waves.some(o=>Math.sign(o.vx)!==item.dir))failures.push({id:item.id,dir:item.dir,reason:'Abyssal wave packet direction mismatch'});}
   if(rendered.fail.length)failures.push({id:item.id,reason:'receiver renderer error',details:rendered.fail});
   const visibleKinds=new Set(Object.entries(rendered.report).filter(([,r])=>r.pixels>0).map(([k])=>k.slice(k.indexOf(':')+1)));
   for(const kind of output.localKinds){const id=kind.startsWith('art:')?kind.slice(4):kind;if(!visibleKinds.has(id))failures.push({id:item.id,reason:'source effect not visibly reproduced',kind});}
   if(output.unmapped.length)failures.push({id:item.id,reason:'unmapped source renderer',details:output.unmapped});
   if(!output.other&&!Object.values(rendered.report).some(r=>r.pixels>0))failures.push({id:item.id,reason:'no visible effect'});
   for(const [kind,row] of Object.entries(rendered.report))if(!row.pixels)failures.push({id:item.id,reason:'no visible pixels',kind});
  }catch(e){failures.push({id:item.id,reason:e.message});console.log('PARTY_SKILL_ERROR '+JSON.stringify(failures.at(-1)));}
 }
 console.log('PARTY_SKILL_AUDIT '+JSON.stringify({catalogue:cases.length,facings:2,expected:directionalCases.length,completed:results.length,failures,errors}));
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
}finally{await browser.close();}

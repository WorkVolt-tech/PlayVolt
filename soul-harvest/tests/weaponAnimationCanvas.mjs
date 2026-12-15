// Actual Chromium Canvas2D draw-path verification, not merely attack packet assertions.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {build} from 'esbuild';
const source=`
import {ITEMS,DEFAULT_LOADOUT,resolveLoadout} from './src/game/gear.js';
import {buildMoves} from './src/game/entities/movesets.js';
import {drawHero} from './src/game/hero.js';
import {drawCreatureSoulVisual} from './src/game/combat/creatureSoulVisuals.js';
import {airCarryPose} from './src/game/combat/airCarryPose.js';
import {wallGripPose} from './src/game/combat/wallGripPose.js';
import {weaponVisual,resolvePeerKit} from './src/game/partyAppearance.js';
const EL_COL={fire:['#ff7a2a','#ffd08a'],ice:['#7fd4ff','#e8f8ff'],lightning:['#ffe04a','#fffbd0'],poison:['#7acc2a','#d8ff9a'],holy:['#ffe08a','#fff8e0'],dark:['#9a4aff','#e0c0ff'],blood:['#ff2a3a','#ffb0b8']};
import {normalizeRemoteAttack,remoteHeroPose} from './src/game/combat/remoteAttackPose.js';
const run=()=>{
 const ids=['rusty_sword','reaper_scythe','twin_daggers','iron_greatsword','hunter_spear','woodcutter_axe','brawler_gauntlets','thorn_whip','hunter_bow','iron_crossbow','gnarled_staff','pocket_glock','old_revolver','rattler_mg','warden_rifle','hellmouth_bazooka','ember_wand'];
 const rows=[],canvas=document.createElement('canvas');canvas.width=260;canvas.height=240;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const hash=()=>{const b=ctx.getImageData(0,0,260,240).data;let h=2166136261;for(let i=0;i<b.length;i++)h=Math.imul(h^b[i],16777619);return h>>>0;};
 for(const id of ids){
  const kit=resolveLoadout({gear:{...DEFAULT_LOADOUT.gear,weapon:id}}),moves=buildMoves(kit.gear.weapon,kit.stats);
  if(kit.ids.weapon!==id)throw Error('wrong equipped weapon '+id);
  let n=0;const names=[];
  const pose={dir:1,onGround:true,x:130,y:120,vx:0,vy:0,animT:0,runPhase:0,lean:0,flip:0,squash:0,castT:0};
  const paint=(p)=>{ctx.clearRect(0,0,260,240);drawHero(ctx,130,120,p,kit);return hash();};
  const idle=paint(remoteHeroPose(pose,kit));
  const movement={idle:{},run:{vx:3.7,runPhase:1.2},rise:{onGround:false,vy:-6},fall:{onGround:false,vy:5},glide:{onGround:false,gliding:true,vy:1,vx:2},dash:{dashing:true,vx:8},plunge:{onGround:false,plunging:true,vy:12},guard:{guarding:true},crouch:{crouching:true,crouchAmt:1},hang:{onGround:false,hang:true},cling:{onGround:false,cling:true},climb:{onGround:false,climb:true},landing:{squash:.6}};
  const motionHashes={};for(const [name,state] of Object.entries(movement)){
   for(const dir of [1,-1]){const p=remoteHeroPose({...pose,...state,dir},kit);const h=paint(p);if(dir===1)motionHashes[name]=h;}
  }
  for(const side of [-1,1]){
   const contact={...pose,onGround:false,cling:side,dir:side,vy:1.6};
   const local=remoteHeroPose(contact,kit);
   const remote=remoteHeroPose({...contact,cling:true,wallSide:side,dir:-side,flip:.5,lean:.2,squash:.4},kit);
   const wall=wallGripPose(remote,kit.gear.weapon.type);
   if(!wall||wall.side!==side||wall.hand[0]+2.3<10.9||wall.nearFoot[0]+4.8<10||Math.cos(wall.carry.ang)>=0)throw Error(id+' invalid wall contact');
   if(paint(local)!==paint(remote))throw Error(id+' wall side or bracing pose diverges on receiving canvas');
   if(paint(local)===paint(remoteHeroPose({...contact,cling:0},kit)))throw Error(id+' wall pose is ordinary airborne pose');
  }
  if(motionHashes.glide===motionHashes.fall||motionHashes.glide===motionHashes.idle)throw Error(id+' missing glide stance');
  if(motionHashes.plunge===motionHashes.glide)throw Error(id+' missing plunge stance');
  if(kit.gear.weapon.type==='sword'){
   const carry=airCarryPose('sword',{...pose,...movement.glide});if(!carry||carry.hand[0]>6||Math.cos(carry.ang)>=0)throw Error('sword glide regressed to forward fencing hold');
   for(const state of [movement.dash,movement.plunge,movement.guard,movement.hang,movement.cling,movement.climb,{atk:{}}])if(airCarryPose('sword',{...pose,onGround:false,...state}))throw Error('aerial carry overrode action');
  }
  for(const d of [...moves.combo,...['crouch','air','up','plunge'].map(k=>moves[k]).filter(Boolean)]){
   for(const dir of [1,-1]){
    const def=Object.fromEntries(Object.entries(d).filter(([k])=>['id','from','to','a0','a1','dur','blade','aim','thrust','off','both','whipStyle','jabs','rise','heavy','masteryAction','launch','exec'].includes(k)));
    if(d.shot)def.shot=true;
    const a=normalizeRemoteAttack(def,(d.a0+d.a1)/2);
    if(!a)throw Error(id+' rejected '+d.id+' '+JSON.stringify(def));
    const hashes=new Set();
    for(const t of [0,d.a0*.5,d.a0,(d.a0+d.a1)/2,d.a1,Math.min(d.dur-1,d.a1+25)]){
     const p=remoteHeroPose({...pose,dir,onGround:d.id!=='air'&&d.id!=='plunge',plunging:d.id==='plunge',crouching:d.id==='crouch',crouchAmt:d.id==='crouch'?1:0,atk:{def,t}},kit);
     if(!p.atk||!Number.isFinite(p.swordAngle())||!Number.isFinite(p.mainExt())||!Number.isFinite(p.offExt()))throw Error(id+' nonfinite '+d.id);
     hashes.add(paint(p));n++;
    }
    if(dir===1&&hashes.size===1&&hashes.has(idle))throw Error(id+' invisible attack '+d.id);
   }
   names.push(d.id);
  }
  rows.push({weapon:id,frames:n,moves:names,movementFrames:Object.keys(movement).length*2});
 }
 // Verify the staff grip on the real hero canvas, including receiving-client poses.
 const staffKit=resolveLoadout({gear:{...DEFAULT_LOADOUT.gear,weapon:'gnarled_staff'}}),staffMoves=buildMoves(staffKit.gear.weapon,staffKit.stats);
 const staffPose={dir:1,onGround:true,x:130,y:120,vx:0,vy:0,animT:0,runPhase:0,lean:0,flip:0,squash:0,castT:0};
 const staffStates={idle:{},run:{vx:3.7,runPhase:1.2},rise:{onGround:false,vy:-6},fall:{onGround:false,vy:5},glide:{onGround:false,gliding:true,vy:1,vx:2},dash:{dashing:true,vx:8},guard:{guarding:true},crouch:{crouching:true,crouchAmt:1},cast:{castT:150,castId:'fire'},hang:{onGround:false,hang:true},climb:{onGround:false,climb:true},wall:{onGround:false,cling:true}};
 const staffRows=[];let staffAudit=null;globalThis.__partyWeaponPoseAudit=v=>{if(v.weapon==='staff')staffAudit=v;};
 try{
  for(const [name,state] of Object.entries(staffStates))for(const dir of [-1,1])for(const remote of [false,true]){
   staffAudit=null;ctx.clearRect(0,0,260,240);drawHero(ctx,130,120,remoteHeroPose({...staffPose,...state,dir,partyRemote:remote},staffKit),staffKit);
   const a=staffAudit;if(!a||!a.carrying||a.gripY<1||!Number.isFinite(a.gripX)||a.dir!==dir)throw Error('Staff held too high '+name+' '+JSON.stringify(a));
   if(a.remote!==remote)throw Error('Staff peer audit missing');
   if(['idle','run','rise','fall','glide'].includes(name)&&a.gripY<5.8)throw Error('Staff hip grip regressed '+name);
   if(!a.weaponOrigin)throw Error('Missing staff art origin '+name);
   const o=a.weaponOrigin,c=Math.cos(a.angle),s=Math.sin(a.angle);
   if(Math.abs(o.x+c*o.shift-a.gripX)>1e-7||Math.abs(o.y+s*o.shift-a.gripY)>1e-7||o.shift< -16||o.shift>40)throw Error('Staff detached from hand '+name);
   if(state.onGround!==false&&Math.abs(o.bottomY-17)>.1)throw Error('Staff butt not at ground '+name+' '+o.bottomY);
   if(['idle','run'].includes(name)&&o.tipY> -17)throw Error('Staff crystal too low '+name);
   staffRows.push({name,dir,remote,gripY:a.gripY,angle:a.angle,buttY:o.bottomY,tipY:o.tipY});
  }
  for(const d of staffMoves.combo)for(const dir of [-1,1]){
   staffAudit=null;const def={...d,shot:!!d.shot};drawHero(ctx,130,120,remoteHeroPose({...staffPose,dir,atk:{def,t:d.a0}},staffKit),staffKit);
   if(!staffAudit||staffAudit.carrying||Math.abs(staffAudit.angle-d.aim)>1e-8)throw Error('Staff firing aim changed');
  }
 }finally{delete globalThis.__partyWeaponPoseAudit;}
 globalThis.__staffGripResult=staffRows;
 // Verify the actual whip renderer rather than only testing its geometry.
 const whipKit=resolveLoadout({gear:{...DEFAULT_LOADOUT.gear,weapon:'thorn_whip'}});
 const whipPose={dir:1,onGround:true,x:130,y:120,vx:0,vy:0,animT:0,runPhase:0,lean:0,flip:0,squash:0,castT:0};
 const spin={id:'tech',whipStyle:'spin',a0:110,a1:1310,dur:1420,from:-Math.PI/2,to:-Math.PI/2+Math.PI*10,blade:105,heavy:true};
 let linkCount=0,wideStrokes=0;
 const ellipse=ctx.ellipse.bind(ctx),stroke=ctx.stroke.bind(ctx);
 ctx.ellipse=function(x,y,rx,ry,...args){if((ry===.65||ry===1.02)&&Math.abs(this.lineWidth-1.3)<.001)linkCount++;return ellipse(x,y,rx,ry,...args);};
 ctx.stroke=function(...args){if(this.globalCompositeOperation==='lighter'&&this.lineWidth>=5)wideStrokes++;return stroke(...args);};
 const drawWhip=(atk,dir)=>{linkCount=wideStrokes=0;ctx.clearRect(0,0,260,240);drawHero(ctx,130,120,remoteHeroPose({...whipPose,dir,atk},whipKit),whipKit);return {links:linkCount,ribbons:wideStrokes,hash:hash()};};
 const whipAudit=[];
 try{for(const dir of [1,-1]){
  const idle=drawWhip(null,dir),start=drawWhip({def:spin,t:0},dir),release=drawWhip({def:spin,t:170},dir),active=drawWhip({def:spin,t:350},dir),finish=drawWhip({def:spin,t:1420},dir);
  if(idle.links||start.links||finish.links)throw Error('whip must hide chain at rest/recovery');
  if(release.links!==20||active.links!==20||release.ribbons<1||active.ribbons<1)throw Error('whip spin did not draw articulated links and strong sweep ribbons');
  if(active.hash===release.hash||active.hash===idle.hash)throw Error('whip spin frames did not change');
  whipAudit.push({dir,idle,release,active,finish});
 }}finally{ctx.ellipse=ellipse;ctx.stroke=stroke;}
 globalThis.__whipRetractResult=whipAudit;
 // Real equipped look -> wire serialization -> receiver kit -> shared canvas.
 const elements=[];
 for(const [el,col] of Object.entries(EL_COL)){
  const local=resolveLoadout({gear:{...DEFAULT_LOADOUT.gear,weapon:'rusty_sword'}});
  local.gear.weapon={...local.gear.weapon,blade:col[0],glow:col[1],trail:[col[0],'#ffffff'],look:{style:0,gem:col[0],socketGem:col[0],runes:0,tier:0,el,elCol:col}};
  const packet=JSON.parse(JSON.stringify(weaponVisual(local.gear.weapon)));
  const kit=resolvePeerKit({...DEFAULT_LOADOUT.look,...DEFAULT_LOADOUT.gear,weapon:'rusty_sword',weaponVisual:packet});
  if(kit.gear.weapon.look.el!==el)throw Error('remote element stripped '+el);
  const d=buildMoves(kit.gear.weapon,kit.stats).combo[0],f={dir:1,onGround:true,x:130,y:120,vx:0,vy:0,animT:0,runPhase:0,lean:0,flip:0,squash:0,castT:0,atk:{def:d,t:(d.a0+d.a1)/2}};
  const colors=new Set(),fill=ctx.fill.bind(ctx),stroke=ctx.stroke.bind(ctx);
  ctx.fill=function(...args){colors.add(this.fillStyle);return fill(...args);};ctx.stroke=function(...args){colors.add(this.strokeStyle);return stroke(...args);};
  try{ctx.clearRect(0,0,260,240);drawHero(ctx,130,120,remoteHeroPose(f,kit),kit);}finally{ctx.fill=fill;ctx.stroke=stroke;}
  if(!col.some(c=>colors.has(c)))throw Error('element never rendered '+el);
  elements.push(el);
 }
 // Draw actual shared skill renderer on both sides; the arc's pixel centroid must be in front of the wave.
 const cleave=[];for(const dir of [-1,1]){ctx.clearRect(0,0,260,240);drawCreatureSoulVisual('creature_abyssal1',{wx:130,y:120,vx:dir*4,vy:0},{},{ctx,player:{dir},worldToScreen:x=>x,glow:()=>{},drawBat:()=>{}});const pixels=ctx.getImageData(0,0,260,240).data;let n=0,sum=0;for(let i=3;i<pixels.length;i+=4){if(pixels[i]>0){n++;sum+=Math.floor(i/4)%260;}}if(!n||(sum/n-130)*dir<=0)throw Error('Abyssal crescent drawn backward '+dir);cleave.push({dir,pixels:n,centroid:sum/n});}
 globalThis.__cleaveDirectionResult=cleave;
 globalThis.__elementSwingResult=elements;
 return rows;
};globalThis.__weaponAnimationResult=run();
`;
const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),sourcefile:'weapon-animation-check.js'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{"VITE_SOUL_HARVEST_WEAPON_AUDIT":"true"}'}});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{const page=await browser.newPage();await page.setContent('<html><body></body></html>');const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addScriptTag({content:bundle.outputFiles[0].text});const rows=await page.evaluate(()=>globalThis.__weaponAnimationResult);assert.deepEqual(errors,[]);assert.equal(rows?.length,17);console.log('WEAPON_CANVAS '+JSON.stringify(rows));const staff=await page.evaluate(()=>globalThis.__staffGripResult);assert.equal(staff?.length,48);console.log('STAFF_LOW_GRIP_CANVAS '+JSON.stringify(staff));const elements=await page.evaluate(()=>globalThis.__elementSwingResult);assert.equal(elements?.length,7);console.log('REMOTE_ELEMENT_SWINGS '+JSON.stringify(elements));const whip=await page.evaluate(()=>globalThis.__whipRetractResult);assert.equal(whip?.length,2);console.log('WHIP_RETRACT_SPIN_CANVAS '+JSON.stringify(whip));const cleave=await page.evaluate(()=>globalThis.__cleaveDirectionResult);assert.equal(cleave?.length,2);console.log('ABYSSAL_CLEAVE_DIRECTION_CANVAS '+JSON.stringify(cleave));}finally{await browser.close();}

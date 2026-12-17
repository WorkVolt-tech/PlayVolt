// Shared original Duskrunner active effects. Fixed cast-local afterimage and bounded dash.
import {moveRakeLunge} from './ghoulRakeRules.js';
export const DUSKRUNNER_ACTIVE_IDS=Object.freeze(['deadeye','fan','shade']);
const noop=()=>{};
export function createDuskrunnerActives({player,fx,treeRank,skillDmg,skillHit,attrScale,stats,art,hasTarget,later,targets,weaponType,platforms,width,setStatus=(e,k,s)=>{e[k]=s;},ghost=noop,ring=noop,addFx,glow=noop,worldToScreen=x=>x,flash=noop,addPart=noop,floatTxt=noop,isCurrent=e=>!e.dead&&!e.hidden}){
 const active=()=>!player.dead&&player.hp>0&&player.connected!==false;
 const foes=()=>targets().filter(isCurrent);
 const run=(id,col)=>(e,dmg)=>skillHit(e,dmg,id,col);
 const markDmg=r=>Math.round((16+4*r)*attrScale({dex:1,luk:.5})*(stats().dmgMult||1)*(1+(stats().dmgPct||0)/100));
 return {
 deadeye(r){
  fx.deadeye={n:3+Math.floor(r/2),t:8000,bonus:.05*r,as:treeRank('focus')?[.2,.35,.5][treeRank('focus')-1]:0};
  floatTxt(player.x,player.y-60,'DEADEYE ×'+fx.deadeye.n,'#ffe08a');flash('#221a00',.15);
  if(hasTarget('strike'))art({mode:'strike',D:markDmg(r),col:'#ffe08a',label:false,still:true},run('deadeye','#ffe08a'));
 },
 fan(r,k){
  if(!hasTarget('strike'))return false;
  const d=skillDmg('fan',r)*k,through=treeRank('lingering'),dosed=new Set();
  art({mode:'strike',D:d*2.2*(1+.15*through),col:'#9aff6a',onHit(e){if(!active()||!isCurrent(e)||dosed.has(e))return;dosed.add(e);setStatus(e,'poison',{t:3000,n:Math.min(3,(e.poison?.n||0)+1),d:Math.max(2,Math.round(d*.35)),k:0});addPart(e.wx,e.y,'#7acc2a',3,2);}},run('fan','#9aff6a'));
 },
 shade(r,k){
  if(player.rootT>0||player.rooted>0)return false;
  const d=skillDmg('shade',r)*k,x0=player.x,y0=player.y,dir=player.dir<0?-1:1;
  moveRakeLunge(player,dir*170,platforms(),width());
  const x=player.x,lo=Math.min(x0,x),hi=Math.max(x0,x);
  for(const e of foes())if(e.wx>=lo&&e.wx<=hi&&Math.abs(e.y-y0)<50){e.lastWeapon=weaponType();skillHit(e,d*.6,'shade','#c8b0ff');}
  for(let i=0;i<5;i++)ghost({x:x0+(x-x0)*i/5,y:y0,dir,life:12});
  player.iframes=Math.max(player.iframes||0,400);player.vx=dir*3;
  later(90,()=>{if(active()&&hasTarget('strike'))art({mode:'strike',D:d*.5,col:'#c8b0ff'},run('shade','#c8b0ff'));});
  const a=treeRank('afterimage');
  if(a)addFx({t:0,update(dt){if(!active())return false;this.t+=dt;if(this.t>=500&&!this.done){this.done=true;ring(x0,y0,'#c8b0ff',80,300,.6);for(const e of foes())if(Math.hypot(e.wx-x0,e.y-y0)<80)skillHit(e,d*[.5,.75,1][a-1],'shade','#c8b0ff');}return this.t<520;},visualKind:'class_afterimage',visualData(){return {x0,y0,done:!!this.done};},draw(){if(!this.done)glow(worldToScreen(x0),y0-6,'#8a6aff',16,.5);}});
 }
 };
}

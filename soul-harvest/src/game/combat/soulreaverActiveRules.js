// Shared Soulreaver active effects and per-fighter Eternal Guard upkeep.
export const SOULREAVER_ACTIVE_IDS=Object.freeze(['reap','eternal','storm']);
const noop=()=>{};
export function createSoulreaverActives({player,asc={eternal:null},treeRank,skillDmg,skillHit,art,later,addFx,targets,heal,grantSoul=()=>{player.souls=(player.souls||0)+1;},isCurrent=e=>targets().includes(e)&&!e.dead&&!e.hidden,ctx=null,worldToScreen=x=>x,glow=noop,impact=noop,flash=noop,addPart=noop,floatTxt=noop,visualRandom=Math.random}){
 const active=()=>!player.dead&&player.hp>0&&player.connected!==false;
 const foes=()=>targets().filter(isCurrent);
 const run=(id,col)=>(e,dmg)=>skillHit(e,dmg,id,col);
 const handlers={
 reap(r,k){
  const d=skillDmg('reap',r)*k,sweep=(m,delay)=>later(delay,()=>{
   if(!active())return;
   impact(7);const x=player.x,y=player.y;
   addFx({t:0,update(dt){this.t+=dt;return active()&&this.t<360;},visualKind:'class_reap',visualData(){return {x,y};},draw(){if(!ctx)return;const kk=this.t/360,sx=worldToScreen(x);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-kk;ctx.strokeStyle='#e8d0ff';ctx.lineWidth=10*(1-kk)+2;ctx.beginPath();ctx.arc(sx,y-6,70+kk*120,-Math.PI*.95,Math.PI*.95*(kk*2-1));ctx.stroke();ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.stroke();ctx.restore();}});
   art({mode:'area',R:220,D:d*m,col:'#e8d0ff',label:delay===0,onHit(e,got){if(active()&&got){heal(Math.round(player.maxHp*.03));grantSoul();addPart(e.wx,e.y,'#e8d0ff',6,3);}}},run('reap','#e8d0ff'));
  });
  sweep(1,0);const t=treeRank('twinreap');if(t)sweep([.5,.75,1][t-1],320);
 },
 eternal(r,k){
  const ms=(2+.5*r)*1000,d=skillDmg('eternal',r)*k,rad=treeRank('radiance');
  player.iframes=Math.max(player.iframes||0,ms);asc.eternal={t:ms,tick:0,d,heal:rad?[.3,.45,.6][rad-1]*player.maxHp/(ms/300):0};
  flash('#e8d0ff',.25);floatTxt(player.x,player.y-64,'ETERNAL GUARD','#e8d0ff');
 },
 storm(r,k){
  const d=skillDmg('storm',r)*k,n=10+4*treeRank('tempest'),ts=foes().filter(e=>Math.abs(e.wx-player.x)<420&&Math.abs(e.y-player.y)<260);
  if(!ts.length)return false;
  for(let i=0;i<n;i++)later(i*80,()=>{
   if(!active())return;
   const live=ts.filter(isCurrent),e=live[i%Math.max(1,live.length)];if(!e)return;
   const x=e.wx+(ctx?(visualRandom()-.5)*16:0),y0=e.y-220;
   addFx({t:0,update(dt){if(!active())return false;this.t+=dt;if(this.t+1e-7>=180&&!this.hit){this.hit=true;if(isCurrent(e)){skillHit(e,d,'storm','#e0c8ff');addPart(x,e.y,'#e8d0ff',6,3);}}return this.t+1e-7<260;},visualKind:'class_storm',visualData(){return {x,y0,e:{y:e.y}};},draw(){if(!ctx)return;const kk=Math.min(1,this.t/180),sx=worldToScreen(x),y=y0+(e.y-y0)*kk;ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#e8d0ff';ctx.globalAlpha=.8;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(sx,y-26);ctx.lineTo(sx,y);ctx.stroke();ctx.restore();glow(sx,y,'#e8d0ff',9,.7);}});
  });
  floatTxt(player.x,player.y-64,'SOUL STORM','#e8d0ff');
 }
 };
 function tick(dt){
  if(!active()){asc.eternal=null;return;}
  const eg=asc.eternal;if(!eg)return;
  const span=Math.min(dt,Math.max(0,eg.t));eg.t-=span;eg.tick+=span;
  while(eg.tick+1e-7>=300){eg.tick-=300;for(const e of foes())if(Math.abs(e.wx-player.x)<70&&Math.abs(e.y-player.y)<60)skillHit(e,eg.d,'eternal','#e8d0ff');if(eg.heal)heal(Math.round(eg.heal));}
  if(eg.t<=1e-7)asc.eternal=null;
 }
 return {handlers,tick,cancel:()=>{asc.eternal=null;},state:asc};
}

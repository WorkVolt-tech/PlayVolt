// Shared Bloodsovereign abilities; all timers and hit history are per cast/seat.
export const BLOODSOVEREIGN_ACTIVE_IDS=Object.freeze(['crimson','transfuse','thralls']);
const noop=()=>{};
export function createBloodsovereignActives({player,fx,asc={thralls:null},treeRank,skillDmg,skillHit,art,addFx,targets,heal,setStatus=(e,k,s)=>{e[k]=s;},isCurrent=e=>targets().includes(e)&&!e.dead&&!e.hidden,ctx=null,worldToScreen=x=>x,addPart=noop,floatTxt=noop}){
 const active=()=>!player.dead&&player.hp>0&&player.connected!==false;
 const foes=()=>targets().filter(isCurrent);
 const run=(id,col)=>(e,dmg)=>skillHit(e,dmg,id,col);
 function pool(x,y,d){
  addFx({t:0,next:500,update(dt){
   if(!active())return false;this.t+=dt;
   while(this.next<=3000&&this.t+1e-7>=this.next){this.next+=500;for(const e of foes())if(Math.abs(e.wx-x)<26&&Math.abs(e.y+e.h/2-y)<30)skillHit(e,d,'crimson','#cc2244');}
   return this.t+1e-7<3000;
  },visualKind:'class_pool',visualData(){return {x,y};},draw(){if(!ctx)return;ctx.save();ctx.globalAlpha=.55*Math.max(0,1-this.t/3000);ctx.fillStyle='#8a0a18';ctx.beginPath();ctx.ellipse(worldToScreen(x),y-2,22,5,0,0,Math.PI*2);ctx.fill();ctx.restore();}});
 }
 const handlers={
 crimson(r,k){
  const d=skillDmg('crimson',r)*k,dir=player.dir<0?-1:1,x0=player.x,y=player.y,foot=y+player.h/2,hit=new Set(),tor=treeRank('torrent');
  art({mode:'strike',D:d*.5,col:'#ff3a4a',label:true,onHit(e,got){if(active()&&got)heal(Math.round(got*.2));}},run('crimson','#ff3a4a'));
  addFx({t:0,x:x0,nextPool:90,update(dt){
   if(!active())return false;
   const span=Math.min(dt,Math.max(0,750-this.t)),from=this.x;
   this.t+=span;this.x+=dir*7*span/16.7;
   for(const e of foes())if(!hit.has(e)&&e.wx>=Math.min(from,this.x)-26&&e.wx<=Math.max(from,this.x)+26&&Math.abs(e.y-y)<50){hit.add(e);const got=skillHit(e,d,'crimson','#ff3a4a');heal(Math.round(got*.2));if(!e.isBoss)e.vx+=dir*4;}
   if(tor)while(this.nextPool<=750&&this.t+1e-7>=this.nextPool){pool(x0+dir*7*this.nextPool/16.7,foot,d*[.15,.25,.35][tor-1]);this.nextPool+=90;}
   return this.t+1e-7<750;
  },visualKind:'class_crimson',visualData(){return {dir,y};},draw(){if(!ctx)return;const sx=worldToScreen(this.x),kk=this.t/750;ctx.save();ctx.globalAlpha=1-kk*.6;ctx.fillStyle='#b8101e';ctx.beginPath();ctx.moveTo(sx-dir*22,y+20);ctx.quadraticCurveTo(sx,y-40,sx+dir*16,y+20);ctx.fill();ctx.fillStyle='#ff5a6a';ctx.beginPath();ctx.moveTo(sx-dir*8,y+20);ctx.quadraticCurveTo(sx+dir*2,y-22,sx+dir*12,y+20);ctx.fill();ctx.restore();}});
 },
 transfuse(r){
  const before=player.hp;heal(Math.round(player.maxHp*(.25+.05*r)));const over=Math.round(player.maxHp*(.25+.05*r))-(player.hp-before),o=treeRank('overflow');
  fx.transfuse=6000;addPart(player.x,player.y,'#ff3a4a',16,4);floatTxt(player.x,player.y-64,'TRANSFUSION','#ff5a6a');
  if(o&&over>0){const cap=Math.round(player.maxHp*[.3,.45,.6][o-1]),hp=Math.min(cap,Math.round(over));fx.ward={hp,max:hp,t:8000,reflect:0};floatTxt(player.x,player.y-50,'WARD '+hp,'#ffd27a');}
 },
 thralls(r,k){
  const n=3+treeRank('brood');asc.thralls={n,d:skillDmg('thralls',r)*k,t:12000,cd:Array.from({length:n},(_,i)=>i*230),ang:0};
  floatTxt(player.x,player.y-64,'BLOOD THRALLS','#ff5a6a');
 }
 };
 function tick(dt){
  if(!active()){asc.thralls=null;return;}
  const th=asc.thralls;if(!th)return;
  if(!(treeRank('bloodlord')&&player.hp>player.maxHp*.5))th.t-=dt;
  th.ang+=dt*.004;
  if(th.t<=1e-7){asc.thralls=null;return;}
  for(let i=0;i<th.n;i++){
   th.cd[i]-=dt;if(th.cd[i]>1e-7)continue;
   const x=player.x+Math.cos(th.ang+i*6.28/th.n)*40,y=player.y-20+Math.sin(th.ang*1.3+i)*12;
   const e=foes().filter(o=>Math.hypot(o.wx-x,o.y-y)<220).sort((a,b)=>Math.hypot(a.wx-x,a.y-y)-Math.hypot(b.wx-x,b.y-y))[0];
   if(!e){th.cd[i]=200;continue;}
   th.cd[i]=700;const got=skillHit(e,th.d,'thralls','#ff5a6a');if(got)heal(Math.round(player.maxHp*.01));
   if(treeRank('bloodlord')&&isCurrent(e))setStatus(e,'bleed',{left:Math.round(th.d*.4),t:2500,k:0});
   addPart(e.wx,e.y,'#c8101e',4,3);
  }
 }
 return {handlers,tick,cancel:()=>{asc.thralls=null;},state:asc};
}

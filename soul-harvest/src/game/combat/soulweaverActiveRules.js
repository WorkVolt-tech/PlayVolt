// Original Soulweaver active effects shared by browser and trusted story runtime.
export const SOULWEAVER_ACTIVE_IDS=Object.freeze(['comet','prison','spirits']);
const noop=()=>{};
export function createSoulweaverActives({player,fx,treeRank,skillDmg,skillHit,art,hasTarget,later,targets,addFx,setStatus=(e,k,s)=>{e[k]=s;},isCurrent=e=>targets().includes(e)&&!e.dead&&!e.hidden,ctx=null,worldToScreen=x=>x,ring=noop,flash=noop,burst=noop,addPart=noop,floatTxt=noop,visualRandom=Math.random}){
 const active=()=>!player.dead&&player.hp>0&&player.connected!==false;
 const foes=()=>targets().filter(isCurrent);
 const run=(id,col)=>(e,dmg)=>skillHit(e,dmg,id,col);
 function firestorm(tx,ty,d,f){
  const duration=(f+1)*1000;
  addFx({t:0,next:500,update(dt){
    if(!active())return false;
    this.t+=dt;
    while(this.next<=duration&&this.t+1e-7>=this.next){
      this.next+=500;
      for(const e of foes())if(Math.abs(e.wx-tx)<90&&Math.abs(e.y-ty)<50)skillHit(e,d*.15,'comet','#ff8a3a');
    }
    if(ctx&&visualRandom()<.5)addPart(tx+(visualRandom()-.5)*170,ty+14,visualRandom()<.5?'#ff6600':'#ffcc33',1,1.5);
    return this.t+1e-7<duration;
  },visualKind:'class_firestorm',visualData(){return {tx,ty};},draw(){if(!ctx)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35;ctx.fillStyle='#ff5a1a';ctx.beginPath();ctx.ellipse(worldToScreen(tx),ty+16,90,9,0,0,Math.PI*2);ctx.fill();ctx.restore();}});
 }
 return {
 comet(r,k){
  if(!hasTarget('strike'))return false;
  const d=skillDmg('comet',r)*k,splashed=new Set(),f=treeRank('firestorm');let burned=false;
  art({mode:'strike',D:d,col:'#ffaa44',onHit(e){
   if(!active()||!e)return;
   burst(e.wx,e.y,['#ff6600','#ffcc33','#661100'],10,5);
   for(const o of foes())if(o!==e&&!splashed.has(o)&&Math.hypot(o.wx-e.wx,o.y-e.y)<60){splashed.add(o);skillHit(o,d*.4,'comet','#ff8a3a');}
   if(isCurrent(e))setStatus(e,'burn',{t:2000,d:Math.max(1,Math.round(d*.06)),k:0});
   if(f&&!burned){burned=true;firestorm(e.wx,e.y,d,f);}
  }},run('comet','#ffaa44'));
 },
 prison(r,k){
  if(!hasTarget('area',170))return false;
  const d=skillDmg('prison',r)*k,ms=(1.5+.25*r)*1000,hit=new Set(),p=treeRank('permafrost');
  flash('#002233',.25);ring(player.x,player.y,'#bfeaff',170,420,.6);
  art({mode:'area',R:170,D:d,col:'#bfeaff',onHit(e){if(!active()||!isCurrent(e))return;if(!e.isBoss)e.frozen=Math.max(e.frozen||0,ms);hit.add(e);}},run('prison','#bfeaff'));
  if(p)later(ms+300,()=>{if(!active())return;for(const e of hit)if(isCurrent(e)){skillHit(e,d*[.4,.6,.8][p-1],'prison','#e8f8ff');addPart(e.wx,e.y,'#e8f8ff',10,4);}});
 },
 spirits(r,k){
  const d=skillDmg('spirits',r)*k,n=3+(r>=3)+(r>=5),life=8000+2000*treeRank('restless');
  fx.spirits={n,d,t:0,life,last:new Map(),volley:1500};
  floatTxt(player.x,player.y-60,'WAILING SPIRITS','#bfe0ff');
 }
 };
}

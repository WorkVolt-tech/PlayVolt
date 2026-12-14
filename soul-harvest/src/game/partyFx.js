import {visualIdentity} from '../server/storyAbilityVisuals.js';
import {ctx,cam,VW,VH,projectiles,fxs} from './core/state.js';
import {wshots} from './combat/ranged.js';
import {mapVisit} from './mapVisit.js';
import {sanitizeArtList,ART_LIMIT} from './partyArtRules.js';
import {drawConfirmedArt} from './combat/artVisuals.js';
import {sanitizeFx,fxColor,FX_LIMIT,EVENT_LIMIT,eventRemaining} from './partyFxRules.js';
let visit=-1,ids=new WeakMap(),serial=0,events=[];
function ensureVisit(){const v=mapVisit();if(v!==visit){visit=v;ids=new WeakMap();events=[];}}
function id(o){if(!ids.has(o))ids.set(o,++serial);return ids.get(o);}
export function emitPartyFx(kind,x,y,col,r=25,duration=320){
 ensureVisit();const row=sanitizeFx([++serial,kind,x,y,0,0,r,col,duration]);if(row)events.push({row,at:performance.now()});if(events.length>EVENT_LIMIT)events.shift();
}
export function capturePartyFx(){
 ensureVisit();const now=performance.now(),rows=[],arts=[];
 const add=(o,kind,x,y,r,col,life,ex=0,ey=0,visualId)=>{if(rows.length>=FX_LIMIT)return;const row=sanitizeFx([id(o),kind,x,y,o.vx,o.vy,r,col,life,ex,ey,visualId]);if(row)rows.push(row);};
 for(const s of wshots){if(s.life<=0&&!s.boom)continue;add(s,s.boom?'burst':['bullet','rocket','arrow','bolt'].includes(s.kind)?s.kind:'orb',s.x,s.y,s.boom?Math.max(8,s.aoe||30)*(1-s.boom/14)+10:s.r||4,s.elCol?.[0]||s.col, s.boom?s.boom*16.67:Math.max(0,(s.life||1)*16.67),0,0,visualIdentity(s));}
 for(const p of projectiles){if(p.life<=0)continue;add(p,p.isLightning||p.isDrain?'beam':'orb',p.wx,p.y,p.r||4,p.col,p.life*16.67,p.ex,p.ey);}
 for(const f of fxs){if(f.visual&&arts.length<ART_LIMIT)arts.push({...f.visual,id:id(f),t:f.t});if(!f.partyMissile||f.delay>0||f.life<=0)continue;add(f,['arrow','bolt','bullet','rocket','orb'].includes(f.visualKind)?f.visualKind:'missile',f.wx,f.y,f.r||5,f.txt||f.col,f.life,0,0,visualIdentity(f));}
 events=events.filter(e=>now-e.at<e.row[8]+120);
 return {fx:rows,arts:sanitizeArtList(arts),fxEvents:events.map(({row,at})=>{const copy=row.slice();copy[8]=eventRemaining(row,now-at);return copy;}).filter(r=>r[8]>0)};
}
// Remote effects are drawn directly on the canvas, never added to damage-capable arrays.
export function drawPartyFx(rows,events,elapsed=0,arts=[],detailed=new Set()){
 const audit=import.meta.env.VITE_SOUL_HARVEST_WEAPON_AUDIT==='true'?globalThis.__partyAbilityAudit:null;
 for(const o of sanitizeArtList(arts)){const t=o.t+Math.max(0,elapsed);if(t>=o.ms)continue;const before=audit?.before?.(ctx,'arts',o);let error=null;ctx.save();try{drawConfirmedArt(ctx,{...o,t},x=>x-cam.x);}catch(e){error=e.message;}finally{ctx.restore();audit?.after?.(ctx,'arts',o,before,error);}}
 for(const r of [...rows,...events]){
  if(r[11]&&detailed.has(r[11]))continue;
  const [,kind,wx,wy,vx,vy,radius,col,life,ex,ey]=r;
  if(life<=0||eventRemaining(r,elapsed)<=0)continue;
  const x=wx-cam.x,y=wy-cam.y;
  if(kind!=='beam'&&(x<-500||x>VW+500||y<-500||y>VH+500))continue;
  ctx.save();
  try{
   ctx.strokeStyle=ctx.fillStyle=fxColor(col);ctx.lineCap='round';
   if(kind==='beam'){ctx.globalAlpha=.45;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex-cam.x,ey-cam.y);ctx.stroke();ctx.globalAlpha=.95;ctx.lineWidth=1.5;ctx.stroke();}
   else if(kind==='burst'||kind==='cast'){
    const remain=eventRemaining(r,elapsed),k=Math.min(1,remain/320);ctx.globalAlpha=.25+.65*k;ctx.lineWidth=2+3*k;ctx.beginPath();ctx.ellipse(x,y,radius*(1.2-.5*k),radius*(kind==='cast'?.35:1)*(1.2-.5*k),0,0,Math.PI*2);ctx.stroke();
   }else if(['bullet','rocket','arrow','bolt'].includes(kind)){
    ctx.translate(x,y);ctx.rotate(Math.atan2(vy,vx));ctx.globalAlpha=.45;ctx.lineWidth=kind==='rocket'?5:3;ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(0,0);ctx.stroke();ctx.globalAlpha=1;ctx.lineWidth=kind==='rocket'?5:2;ctx.beginPath();ctx.moveTo(kind==='bullet'?-7:-15,0);ctx.lineTo(2,0);ctx.stroke();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(4,0);ctx.lineTo(-3,-2);ctx.lineTo(-3,2);ctx.fill();
   }else{
    ctx.globalAlpha=.25;ctx.lineWidth=Math.max(2,radius);ctx.beginPath();ctx.moveTo(x-vx*2,y-vy*2);ctx.lineTo(x,y);ctx.stroke();ctx.globalAlpha=.45;ctx.beginPath();ctx.arc(x,y,radius*1.5,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;ctx.beginPath();ctx.arc(x,y,radius*.7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x,y,Math.max(1,radius*.25),0,Math.PI*2);ctx.fill();
   }
  }finally{ctx.restore();}
 }
}

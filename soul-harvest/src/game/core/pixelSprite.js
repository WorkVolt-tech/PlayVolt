// Gothic sprite presentation for characters: the animated rigs are painted at the game's full
// resolution by clay.js (lit volumes on short colour ramps), then given hard edges and one outline.
// Presentation only: no simulation, hurtbox, aim or network value passes through here.
import {ctx,setCtx} from './state.js';
import {openClay} from './clay.js';

export const PIXEL=1;                        // game units per art pixel; 2 looked too blocky to the owner
const SOLID=104,SOFT=26;
const OUT=[12,7,20];
const layers=[null,null];                    // see-through motion trails: behind and in front of the body
let c2=null,shared=null,solid=new Uint8Array(0),busy=false;

// Recolour one w*h RGBA buffer in place; returns the painted rectangle, or null. Exported for tests.
export function stylePixels(d,w,h,{flash=0}={}){
  const n=w*h;if(solid.length<n)solid=new Uint8Array(n);
  let x0=w,x1=-1,y0=h,y1=-1;
  const px=new Uint32Array(d.buffer,d.byteOffset,n);solid.fill(0,0,n);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    if(!px[i])continue;                      // most of the layer is empty
    const a=d[i*4+3];if(a<SOFT)continue;
    solid[i]=a>=SOLID?2:1;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y;
  }
  if(x1<0)return null;
  x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);x1=Math.min(w-1,x1+1);y1=Math.min(h-1,y1+1);      // room for the outline
  for(let y=y0;y<=y1;y++)for(let x=x0,i=y*w+x0;x<=x1;x++,i++){
    const p=i*4,k=solid[i];
    if(k===2){
      let r=d[p],g=d[p+1],b=d[p+2];
      if(flash){r+=(255-r)*flash;g+=(255-g)*flash;b+=(255-b)*flash;}
      d[p]=r;d[p+1]=g;d[p+2]=b;d[p+3]=255;
    }else if((x>0&&solid[i-1]===2)||(x<w-1&&solid[i+1]===2)||(y>0&&solid[i-w]===2)||(y<h-1&&solid[i+w]===2)){
      d[p]=OUT[0];d[p+1]=OUT[1];d[p+2]=OUT[2];d[p+3]=235;
    }else if(k===1)d[p+3]=d[p+3]>64?92:46;                                                       // trails and halos stay translucent, in two steps
    else d[p+3]=0;
  }
  return {x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}

function brighten(d,f){for(let p=0;p<d.length;p+=4)if(d[p+3]===255)for(let k=0;k<3;k++)d[p+k]+=(255-d[p+k])*f;}

// True while a character is being painted on its own layer.
export const paintingSprite=()=>busy;
const turns=new WeakMap();let turn=0;
// Spreads redraws of many characters over successive frames.
export function poseTurn(owner){let t=turns.get(owner);if(t===undefined)turns.set(owner,t=turn++%12);return t;}
// Pose changes share a small time budget: in a crowd, or on a slow phone, each figure animates in
// fewer steps, evenly spread. Movement, hits, turns and attacks (all in `key`) still show at once.
const BUDGET=3;let frame=0,posed=0,crowd=0,cost=.3;
function due(own){
  if(own.seen===frame){frame++;crowd=posed;posed=0;}      // drawn already: a new screen frame began
  own.seen=frame;posed++;
  return frame-own.at>=Math.ceil(crowd/Math.max(1,Math.floor(BUDGET/cost)));
}
const MARGIN=20;
const kept=new WeakMap();                    // owner -> its last finished sprite

// Draw `paint(c, trail)` (origin = the character's centre) at x,y on `target`.
// trail(front) returns a see-through layer aligned with c, for swings.
// box = [left, right, up, down] in game units, generous enough for the longest weapon.
// owner: remembers where this character was painted, so only that area is processed next time.
// owner + key: also reuse the finished sprite until its key changes; pose is the animation step.
export function pixelSprite(target,x,y,box,paint,{owner=null,key=null,pose=0,flash=0}={}){
  if(busy){target.save();target.translate(x,y);try{paint(target);}finally{target.restore();}return;}
  if(box===HERO_BOX){fineSprite(target,x,y,paint);return;}
  const P=PIXEL,L=Math.ceil(box[0]/P)+1,U=Math.ceil(box[2]/P)+1,w=L+Math.ceil(box[1]/P)+1,h=U+Math.ceil(box[3]/P)+1;
  const X=Math.round(x),Y=Math.round(y),smooth=target.imageSmoothingEnabled;
  const lighter=canvas=>{const op=target.globalCompositeOperation;target.globalCompositeOperation='lighter';target.drawImage(canvas,0,0,w,h,X-L*P,Y-U*P,w*P,h*P);target.globalCompositeOperation=op;};
  let own=owner?kept.get(owner):shared;
  const ready=!own||!owner||key===null||due(own);
  if(owner&&own&&key!==null&&own.key===key&&(own.pose===pose||!ready)){target.imageSmoothingEnabled=false;if(own.r)blit(target,own.c.canvas,own.r,X,Y);if(own.lit)lighter(own.glow.canvas);target.imageSmoothingEnabled=smooth;return;}
  if(!own){own={c:document.createElement('canvas').getContext('2d')};if(owner)kept.set(owner,own);else shared=own;}
  const began=performance.now();
  if(!c2)c2=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  fit(c2.canvas,w,h);
  const main=ctx,used=[null,null],reuse=owner&&key!==null;
  c2.setTransform(1,0,0,1,0,0);c2.globalAlpha=1;c2.globalCompositeOperation='source-over';c2.clearRect(0,0,w,h);
  // See-through light, behind (0) or in front (1). A reused sprite keeps its own front layer.
  const trail=front=>{const k=front?1:0;let t=used[k];
    if(!t){const keep=reuse&&front;t=keep?own.glow:layers[k];if(!t){t=document.createElement('canvas').getContext('2d');if(keep)own.glow=t;else layers[k]=t;}
      used[k]=t;fit(t.canvas,w,h);t.setTransform(1,0,0,1,0,0);t.globalAlpha=1;t.globalCompositeOperation='source-over';t.clearRect(0,0,w,h);}
    t.setTransform(c2.getTransform());return t;};
  c2.save();c2.setTransform(1/P,0,0,1/P,L,U);const clay=openClay(c2,()=>trail(true));
  busy=true;setCtx(clay);                     // helpers such as glow() use the shared context
  let direct=null;
  try{paint(clay,trail);direct=clay.take();if(!direct)clay.flush();}
  finally{c2.restore();setCtx(main);busy=false;}
  // Process only the area used last time plus a margin. If the pose reaches its edge, or
  // every few redraws in case something detached appeared further out, take the whole layer.
  let ax=0,ay=0,aw=w,ah=h,img=null,r=null;const last=owner&&own.area;
  if(direct){ax=direct.x;ay=direct.y;aw=direct.w;ah=direct.h;img=direct.img;r={x:0,y:0,w:aw,h:ah};if(flash)brighten(img.data,flash);}         // already outlined
  else if(last&&own.partial<5){
    ax=Math.max(0,last.x-MARGIN+L);ay=Math.max(0,last.y-MARGIN+U);aw=Math.min(w,last.x+last.w+MARGIN+L)-ax;ah=Math.min(h,last.y+last.h+MARGIN+U)-ay;
    if(aw>0&&ah>0){img=c2.getImageData(ax,ay,aw,ah);r=stylePixels(img.data,aw,ah,{flash});}
    if(!r||(r.x===0&&ax>0)||(r.y===0&&ay>0)||(r.x+r.w===aw&&ax+aw<w)||(r.y+r.h===ah&&ay+ah<h))img=null;
  }
  const whole=!img;
  if(whole){ax=ay=0;img=c2.getImageData(0,0,w,h);r=stylePixels(img.data,w,h,{flash});}
  own.partial=whole?0:own.partial+1;own.area=r&&{x:r.x+ax-L,y:r.y+ay-U,w:r.w,h:r.h};
  if(owner&&key!==null){own.at=frame;cost+=(Math.min(20,performance.now()-began)-cost)*.05;}
  own.key=key;own.pose=pose;own.lit=reuse&&!!used[1];own.r=r&&{w:r.w,h:r.h,dx:own.area.x*P,dy:own.area.y*P};
  target.imageSmoothingEnabled=false;
  if(used[0])lighter(used[0].canvas);
  if(r){fit(own.c.canvas,r.w,r.h);own.c.clearRect(0,0,own.c.canvas.width,own.c.canvas.height);own.c.putImageData(img,-r.x,-r.y,r.x,r.y,r.w,r.h);blit(target,own.c.canvas,own.r,X,Y);}
  if(used[1])lighter(used[1].canvas);
  target.imageSmoothingEnabled=smooth;
}
// Heroes are painted several times larger than shown and scaled down with smoothing, so they have
// smooth edges and fine detail at any screen size. Nothing is read back from a canvas.
const fine={paint:null,out:null,trails:[null,null],dirty:false};
const surface=()=>document.createElement('canvas').getContext('2d');
function fineSprite(target,x,y,paint){
  const t=target.getTransform(),z=Math.hypot(t.a,t.b)||1,K=z>3?4:z>1.2?3:2,G=K/2,[l,r,u,d]=HERO_BOX,L=l*K,U=u*K,w=(l+r)*K,h=(u+d)*K;
  const X=Math.round(x*z)/z,Y=Math.round(y*z)/z,main=ctx,used=[false,false],smooth=target.imageSmoothingEnabled;
  const c=fine.paint||=surface(),out=fine.out||=surface();if(c.canvas.width!==w||c.canvas.height!==h){c.canvas.width=w;c.canvas.height=h;fine.dirty=false;}
  if(fine.dirty){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);fine.dirty=false;}
  const layer=front=>{const k=front?1:0,g=fine.trails[k]||=surface();if(!used[k]){used[k]=true;fit(g.canvas,w*G/K,h*G/K);g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,w*G/K,h*G/K);}return g;};
  const trail=front=>{const g=layer(front),m=c.getTransform(),q=G/K;g.setTransform(m.a*q,m.b*q,m.c*q,m.d*q,m.e*q,m.f*q);return g;};
  c.save();c.setTransform(K,0,0,K,L,U);c.globalAlpha=1;c.globalCompositeOperation='source-over';const clay=openClay(c,()=>layer(true),K,G);
  busy=true;setCtx(clay);let made=null;
  try{paint(clay,trail);made=clay.take();if(!made)clay.flush();}
  finally{c.restore();setCtx(main);busy=false;}
  const lighter=g=>{const op=target.globalCompositeOperation;target.globalCompositeOperation='lighter';target.drawImage(g.canvas,0,0,w*G/K,h*G/K,X-l,Y-u,l+r,u+d);target.globalCompositeOperation=op;};
  if(clay.ghost&&made){const d=made.img.data;for(let i=0;i<d.length;i+=4)if(d[i+3]){const l=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)/255;d[i]=50+130*l;d[i+1]=80+150*l;d[i+2]=170+85*l;}}
  target.imageSmoothingEnabled=true;
  if(used[0])lighter(fine.trails[0]);
  if(made){const {img,x:a,y:b,w:W,h:H}=made;fit(out.canvas,W+2,H+2);out.clearRect(0,0,out.canvas.width,out.canvas.height);out.putImageData(img,1,1);const al=target.globalAlpha;if(clay.ghost)target.globalAlpha=al*clay.ghost;target.drawImage(out.canvas,0,0,W+2,H+2,X+(a-1-L)/K,Y+(b-1-U)/K,(W+2)/K,(H+2)/K);target.globalAlpha=al;}
  else{fine.dirty=true;target.drawImage(c.canvas,X-l,Y-u,l+r,u+d);}
  if(used[1])lighter(fine.trails[1]);
  target.imageSmoothingEnabled=smooth;
}
function fit(c,w,h){if(c.width<w)c.width=w;if(c.height<h)c.height=h;}
function blit(target,src,r,X,Y){target.drawImage(src,0,0,r.w,r.h,X+r.dx,Y+r.dy,r.w*PIXEL,r.h*PIXEL);}
export const HERO_BOX=[150,150,110,60];
export const enemyBox=e=>{const boss=e.isBoss||e.type?.isBoss,r=Math.max(e.w||30,e.h||40)*.75+(e.atk?.pose==='tongue'?330:boss?112:e.type?.flying?76:62);return [r,r,r,Math.max(56,(e.h||40)*.6+(boss?90:e.type?.flying?42:30))];};

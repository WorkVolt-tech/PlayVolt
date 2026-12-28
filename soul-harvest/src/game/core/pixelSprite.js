// Gothic sprite presentation for characters: the existing animated vector rigs are drawn
// at the game's full resolution, with stepped shading, a thin dark outline and a rim light.
// Presentation only: no simulation, hurtbox, aim or network value passes through here.
import {ctx,setCtx} from './state.js';

export const PIXEL=1;                        // game units per art pixel; 2 looked too blocky to the owner
const SOLID=104,SOFT=26,BANDS=16;
// ?classic=1 shows the original smooth drawing, for comparison.
const enabled=typeof location==='undefined'||!/[?&]classic=1\b/.test(location.search);
const OUT=[12,7,20],RIM=[150,170,232];
const layers=[null,null];                    // see-through motion trails: behind and in front of the body
let c2=null,shared=null,solid=new Uint8Array(0),busy=false;

// Recolour one w*h RGBA buffer in place; returns the painted rectangle, or null. Exported for tests.
export function stylePixels(d,w,h,{flash=0,rim=1}={}){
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
      const l=r*.3+g*.59+b*.11+.01;
      // light in even steps to the eye, lifting dark cloth so its folds stay readable
      const v=Math.pow(l/255,.58)*BANDS;
      const q=Math.pow(Math.max(.6,Math.min(BANDS,Math.round(v)))/BANDS,1.62)*255,m=Math.min(3,q/l);
      r=l*m+(r-l)*m*1.18;g=l*m+(g-l)*m*1.18;b=l*m+(b-l)*m*1.18;
      const dark=Math.max(0,1-q/90)*.16;r+=(26-r)*dark;g+=(16-g)*dark;b+=(52-b)*dark;   // cool violet shadows
      if(q<205){                                                                                // lamps, eyes and blades keep their colour
        const up=y>0&&!solid[i-w],right=x<w-1&&!solid[i+1],down=y<h-1&&!solid[i+w],left=x>0&&!solid[i-1];
        const t=(up?.42:right?.3:0)*rim;
        if(t){r+=(RIM[0]-r)*t;g+=(RIM[1]-g)*t;b+=(RIM[2]-b)*t;}
        else if(down||left){r*=.72;g*=.7;b*=.8;}
      }
      if(flash){r+=(255-r)*flash;g+=(255-g)*flash;b+=(255-b)*flash;}
      d[p]=r;d[p+1]=g;d[p+2]=b;d[p+3]=255;
    }else if((x>0&&solid[i-1]===2)||(x<w-1&&solid[i+1]===2)||(y>0&&solid[i-w]===2)||(y<h-1&&solid[i+w]===2)){
      d[p]=OUT[0];d[p+1]=OUT[1];d[p+2]=OUT[2];d[p+3]=235;
    }else if(k===1)d[p+3]=d[p+3]>64?92:46;                                                       // trails and halos stay translucent, in two steps
    else d[p+3]=0;
  }
  return {x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}

// True while a character is being painted on its own layer.
export const paintingSprite=()=>busy;
const turns=new WeakMap();let turn=0;
// Spreads redraws of many characters over successive frames.
export function poseTurn(owner){let t=turns.get(owner);if(t===undefined)turns.set(owner,t=turn++%12);return t;}
const MARGIN=20;
const kept=new WeakMap();                    // owner -> its last finished sprite

// Draw `paint(c, trail)` (origin = the character's centre) at x,y on `target`.
// trail(front) returns a see-through layer aligned with c, for swings.
// box = [left, right, up, down] in game units, generous enough for the longest weapon.
// owner: remembers where this character was painted, so only that area is processed next time.
// owner + key: also reuse the finished sprite until its key changes (stepped animation).
export function pixelSprite(target,x,y,box,paint,{owner=null,key=null,flash=0,rim=1}={}){
  if(!enabled||busy){target.save();target.translate(x,y);try{paint(target);}finally{target.restore();}return;}
  const P=PIXEL,L=Math.ceil(box[0]/P)+1,U=Math.ceil(box[2]/P)+1,w=L+Math.ceil(box[1]/P)+1,h=U+Math.ceil(box[3]/P)+1;
  const X=Math.round(x),Y=Math.round(y),smooth=target.imageSmoothingEnabled;
  let own=owner&&kept.get(owner);
  if(own&&key!==null&&own.key===key){if(own.r){target.imageSmoothingEnabled=false;blit(target,own.c.canvas,own.r,X,Y);target.imageSmoothingEnabled=smooth;}return;}
  if(!c2)c2=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  fit(c2.canvas,w,h);
  const main=ctx,used=[false,false];
  c2.setTransform(1,0,0,1,0,0);c2.globalAlpha=1;c2.globalCompositeOperation='source-over';c2.clearRect(0,0,w,h);
  const trail=front=>{const k=front?1:0,t=layers[k]||(layers[k]=document.createElement('canvas').getContext('2d'));
    if(!used[k]){used[k]=true;fit(t.canvas,w,h);t.setTransform(1,0,0,1,0,0);t.globalAlpha=1;t.globalCompositeOperation='source-over';t.clearRect(0,0,w,h);}
    t.setTransform(c2.getTransform());return t;};
  busy=true;setCtx(c2);                       // helpers such as glow() use the shared context
  c2.save();
  try{c2.setTransform(1/P,0,0,1/P,L,U);paint(c2,trail);}
  finally{c2.restore();setCtx(main);busy=false;}
  // Process only the area used last time plus a margin. If the pose reaches its edge, or
  // every few redraws in case something detached appeared further out, take the whole layer.
  let ax=0,ay=0,aw=w,ah=h,img=null,r=null;const last=own?.area;
  if(last&&own.partial<5){
    ax=Math.max(0,last.x-MARGIN+L);ay=Math.max(0,last.y-MARGIN+U);aw=Math.min(w,last.x+last.w+MARGIN+L)-ax;ah=Math.min(h,last.y+last.h+MARGIN+U)-ay;
    if(aw>0&&ah>0){img=c2.getImageData(ax,ay,aw,ah);r=stylePixels(img.data,aw,ah,{flash,rim});}
    if(!r||(r.x===0&&ax>0)||(r.y===0&&ay>0)||(r.x+r.w===aw&&ax+aw<w)||(r.y+r.h===ah&&ay+ah<h))img=null;
  }
  const whole=!img;
  if(whole){ax=ay=0;img=c2.getImageData(0,0,w,h);r=stylePixels(img.data,w,h,{flash,rim});}
  if(!own){own=owner?{c:document.createElement('canvas').getContext('2d')}:shared||(shared={c:document.createElement('canvas').getContext('2d')});if(owner)kept.set(owner,own);}
  own.partial=whole?0:own.partial+1;own.area=r&&{x:r.x+ax-L,y:r.y+ay-U,w:r.w,h:r.h};
  own.key=key;own.r=r&&{w:r.w,h:r.h,dx:own.area.x*P,dy:own.area.y*P};
  target.imageSmoothingEnabled=false;
  const glowLayer=k=>{if(!used[k])return;const op=target.globalCompositeOperation;target.globalCompositeOperation='lighter';target.drawImage(layers[k].canvas,0,0,w,h,X-L*P,Y-U*P,w*P,h*P);target.globalCompositeOperation=op;};
  glowLayer(0);
  if(r){fit(own.c.canvas,r.w,r.h);own.c.clearRect(0,0,own.c.canvas.width,own.c.canvas.height);own.c.putImageData(img,-r.x,-r.y,r.x,r.y,r.w,r.h);blit(target,own.c.canvas,own.r,X,Y);}
  glowLayer(1);
  target.imageSmoothingEnabled=smooth;
}
function fit(c,w,h){if(c.width<w)c.width=w;if(c.height<h)c.height=h;}
function blit(target,src,r,X,Y){target.drawImage(src,0,0,r.w,r.h,X+r.dx,Y+r.dy,r.w*PIXEL,r.h*PIXEL);}
export const HERO_BOX=[150,150,110,60];
export const enemyBox=e=>{const boss=e.isBoss||e.type?.isBoss,r=Math.max(e.w||30,e.h||40)*.75+(e.atk?.pose==='tongue'?330:boss?112:62);return [r,r,r,Math.max(56,(e.h||40)*.6+(boss?90:30))];};

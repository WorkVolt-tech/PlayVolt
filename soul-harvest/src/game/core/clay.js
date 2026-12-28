// Sprite painter with the Canvas2D interface the character rigs already use. Solid shapes become
// lit volumes on short hand-shaped colour ramps, with dark lines where one part overlaps another.
// Glows, gradients in 'lighter' mode, text and images go straight to the real canvas underneath.
// Presentation only and deterministic: the same calls always give the same pixels.
const TAU=Math.PI*2,STEPS=5,FINE=17,LX=.62,LY=-.68;      // light: ahead of and above the character
let D=new Uint8Array(0),S=new Uint8Array(0),R=new Uint16Array(0),I=new Uint16Array(0),M=new Uint8Array(0),UP=new Uint8Array(0),DN=new Uint8Array(0);
let ramps=[null],smooth=[null],keys=new Map(),colours=new Map(),sheet=null;

export function parseColour(s){
  let v=colours.get(s);if(v!==undefined)return v;v=null;
  if(typeof s==='string'){
    let m;const t=s.trim().toLowerCase();
    if(/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t)){const n=parseInt(t.slice(1,7),16);v=[n>>16,n>>8&255,n&255,t.length===9?parseInt(t.slice(7),16)/255:1];}
    else if(/^#[0-9a-f]{3}$/.test(t))v=[1,2,3].map(i=>parseInt(t[i]+t[i],16)).concat(1);
    else if((m=/^rgba?\(([^)]+)\)$/.exec(t))){const p=m[1].split(/[\s,/]+/).filter(Boolean).map(Number);if(p.length>=3&&p.every(Number.isFinite))v=[...p.slice(0,3).map(k=>Math.max(0,Math.min(255,Math.round(k)))),p[3]??1];}
    else if(t==='black')v=[0,0,0,1];else if(t==='white')v=[255,255,255,1];
  }
  if(colours.size>4000)colours.clear();colours.set(s,v);return v;
}
function hsl(r,g,b){r/=255;g/=255;b/=255;const a=Math.max(r,g,b),i=Math.min(r,g,b),d=a-i,l=(a+i)/2;if(!d)return [250,.12,l];
  return [60*(a===r?((g-b)/d+6)%6:a===g?(b-r)/d+2:(r-g)/d+4),d/(1-Math.abs(2*l-1)),l];}
function pack(h,s,l){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));};return (255<<24|f(4)<<16|f(8)<<8|f(0))>>>0;}
const turn=(h,to,by)=>{const d=((to-h+540)%360)-180;return (h+Math.sign(d)*Math.min(Math.abs(d),by)+360)%360;};
// Five shades from one colour: shadows drift to violet, lights to warm gold. lift: raises near-black cloth.
// flat: true = one even colour, 'skin' = warm shadows that stay skin-coloured.
export function rampOf(colour,lift=false,flat=false){
  const key=(flat==='skin'?'s':flat?'f':lift?'l':'n')+colour;let id=keys.get(key);if(id)return id;
  const c=parseColour(colour)||[128,128,128,1],tone=hsl(c[0],c[1],c[2]),grey=tone[1]<.16&&!lift,h=grey?222:tone[0],s=grey?.2:tone[1],l=tone[2],out=new Uint32Array(STEPS);
  if(flat==='skin'){const m=.12+.82*l;for(const [i,d,q,v] of [[0,12,.5,.42],[1,7,.55,.68],[2,3,.7,.9],[3,0,.8,1.02],[4,-6,.8,1.1]])out[i]=pack((h-d+360)%360,Math.min(1,s*q),Math.min(.95,m*v));}
  else if(flat)out.fill((255<<24|c[2]<<16|c[1]<<8|c[0])>>>0);
  else{const m=lift?.24+.55*l:.1+.82*l,k=Math.min(.78,s*(lift&&l<.2?.78:1)),up=1-m;
    out[0]=pack(turn(h,265,26),Math.min(1,k*1.05),m*.3);out[1]=pack(turn(h,265,14),k,m*.62);out[2]=pack(h,k,m);
    out[3]=pack(turn(h,42,9),k*.95,m+up*(.16+.3*m));out[4]=pack(turn(h,46,18),k*.9,m+up*(.36+.5*m));}
  id=ramps.push(out)-1;keys.set(key,id);return id;
}

// The same colour in finer steps, for figures painted larger than they are shown.
function fineRamp(id){let f=smooth[id];if(f)return f;const r=ramps[id];f=new Uint32Array(FINE);
  for(let i=0;i<FINE;i++){const q=i/(FINE-1)*(STEPS-1),a=Math.min(STEPS-2,q|0),t=q-a,u=r[a],v=r[a+1];let o=0;for(let s=0;s<24;s+=8)o|=Math.round((u>>s&255)*(1-t)+(v>>s&255)*t)<<s;f[i]=(o|0xff000000)>>>0;}
  return smooth[id]=f;}
const XS=new Float64Array(65),XD=new Int8Array(65);      // edge crossings of one pixel row
const EDGE=0xeb14070c,SOFT=0x64140710;                   // finished outline / soft dark line over whatever lies beneath
class Clay{
  constructor(){this.clay=true;this.real=null;this.stack=[];}
  // light(): an additive layer for glows, so they shine instead of being outlined like a solid part
  // detail: canvas pixels per game unit. Above 1 every line, dot and outline is sized in game units,
  // shading uses fine steps. glow: pixels per game unit of the light layer.
  open(real,light=null,detail=1,glow=detail){this.real=real;this.light=light;this.ghost=0;this.k=detail;this.g=glow/detail;this.n=detail>1?FINE:STEPS;this.q=detail>1?(FINE-1)/(STEPS-1):1;this.w=real.canvas.width;this.h=real.canvas.height;const n=this.w*this.h;
    if(S.length<n){S=new Uint8Array(n);R=new Uint16Array(n);I=new Uint16Array(n);M=new Uint8Array(n);UP=new Uint8Array(n);DN=new Uint8Array(n);}
    if(ramps.length>9000){ramps=[null];smooth=[null];keys.clear();}
    this.stack.length=0;this.m=[1,0,0,1,0,0];this.sync();this._f='#000000';this._s='#000000';this._lw=1;this._a=1;this._op='source-over';this._d=[];this.clipped=false;this.dirty=false;this.path=[];this.sub=null;this.part=0;this.empty();return this;}
  empty(){this.x0=1e9;this.y0=1e9;this.x1=-1;this.y1=-1;this.part=0;}
  get canvas(){return this.real.canvas;}
  sync(){const t=this.real.getTransform();this.m=[t.a,t.b,t.c,t.d,t.e,t.f];}
  // ---- state
  save(){this.real.save();this.stack.push([this.m,this._f,this._s,this._lw,this._a,this._op,this._d,this.clipped]);}
  restore(){const s=this.stack.pop();if(!s)return;if(this.clipped!==s[7])this.flush();this.real.restore();[this.m,this._f,this._s,this._lw,this._a,this._op,this._d,this.clipped]=s;}
  translate(x,y){this.real.translate(x,y);const m=this.m;this.m=[m[0],m[1],m[2],m[3],m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
  scale(x,y){this.real.scale(x,y);const m=this.m;this.m=[m[0]*x,m[1]*x,m[2]*y,m[3]*y,m[4],m[5]];}
  rotate(a){this.real.rotate(a);const m=this.m,c=Math.cos(a),s=Math.sin(a);this.m=[m[0]*c+m[2]*s,m[1]*c+m[3]*s,m[2]*c-m[0]*s,m[3]*c-m[1]*s,m[4],m[5]];}
  transform(...t){this.real.transform(...t);this.sync();}
  setTransform(...t){this.real.setTransform(...t);this.sync();}
  resetTransform(){this.real.resetTransform();this.sync();}
  getTransform(){return this.real.getTransform();}
  get fillStyle(){return this._f;} set fillStyle(v){this._f=v;}
  get strokeStyle(){return this._s;} set strokeStyle(v){this._s=v;}
  get lineWidth(){return this._lw;} set lineWidth(v){if(v>0){this._lw=v;this.real.lineWidth=v;}}
  get globalAlpha(){return this._a;} set globalAlpha(v){if(v>=0&&v<=1){this._a=v;this.real.globalAlpha=v;}}
  get globalCompositeOperation(){return this._op;} set globalCompositeOperation(v){this._op=v;this.real.globalCompositeOperation=v;}
  setLineDash(d){this._d=d;this.real.setLineDash(d);}
  createLinearGradient(...a){const g=this.real.createLinearGradient(...a),w={g,stops:[],addColorStop(o,c){g.addColorStop(o,c);w.stops.push(c);}};return w;}
  createRadialGradient(...a){return this.real.createRadialGradient(...a);}
  createPattern(...a){return this.real.createPattern(...a);}
  measureText(t){return this.real.measureText(t);}
  // ---- paths: recorded in pixels here, mirrored on the real canvas for anything drawn there
  beginPath(){this.real.beginPath();this.path=[];this.sub=null;}
  at(x,y){const m=this.m;return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
  start(x,y){this.path.push(this.sub=[x,y]);this.sub.closed=false;}
  add(x,y){const p=this.at(x,y);if(!this.sub)this.start(p[0],p[1]);else this.sub.push(p[0],p[1]);}
  moveTo(x,y){this.real.moveTo(x,y);const p=this.at(x,y);this.start(p[0],p[1]);this.lx=x;this.ly=y;}
  lineTo(x,y){this.real.lineTo(x,y);this.add(x,y);this.lx=x;this.ly=y;}
  closePath(){this.real.closePath();if(this.sub){this.sub.closed=true;const [x,y]=this.sub;this.start(x,y);}}
  quadraticCurveTo(a,b,x,y){this.real.quadraticCurveTo(a,b,x,y);const p=this.lx,q=this.ly;for(let i=1;i<=8;i++){const t=i/8,u=1-t;this.add(u*u*p+2*u*t*a+t*t*x,u*u*q+2*u*t*b+t*t*y);}this.lx=x;this.ly=y;}
  bezierCurveTo(a,b,c,d,x,y){this.real.bezierCurveTo(a,b,c,d,x,y);const p=this.lx,q=this.ly;for(let i=1;i<=12;i++){const t=i/12,u=1-t;this.add(u*u*u*p+3*u*u*t*a+3*u*t*t*c+t*t*t*x,u*u*u*q+3*u*u*t*b+3*u*t*t*d+t*t*t*y);}this.lx=x;this.ly=y;}
  arc(x,y,r,a,b,ccw=false){this.ellipse(x,y,r,r,0,a,b,ccw);}
  ellipse(x,y,rx,ry,rot,a,b,ccw=false){this.real.ellipse(x,y,rx,ry,rot,a,b,ccw);
    let d=b-a;if(!ccw&&d>=TAU)d=TAU;else if(ccw&&d<=-TAU)d=-TAU;else{d%=TAU;if(!ccw&&d<0)d+=TAU;if(ccw&&d>0)d-=TAU;}
    const n=Math.max(6,Math.min(40,Math.ceil(Math.abs(d)*(2+Math.max(rx,ry)*.45)))),c=Math.cos(rot),s=Math.sin(rot);
    for(let i=0;i<=n;i++){const t=a+d*i/n,px=Math.cos(t)*rx,py=Math.sin(t)*ry;this.lx=x+px*c-py*s;this.ly=y+px*s+py*c;this.add(this.lx,this.ly);}}
  rect(x,y,w,h){this.real.rect(x,y,w,h);this.box(x,y,w,h);}
  roundRect(x,y,w,h,r){this.real.roundRect(x,y,w,h,r);this.box(x,y,w,h);}
  box(x,y,w,h){const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>this.at(...q));this.path.push(Object.assign(p.flat(),{closed:true}));this.start(p[0][0],p[0][1]);}
  clip(...a){this.flush();this.real.clip(...a);this.clipped=true;}
  // ---- painting
  solid(style){if(this._op!=='source-over'||this._a<.95)return null;
    if(style&&style.stops){for(const s of style.stops){const c=parseColour(s);if(!c||c[3]<.95)return null;}return style.stops[style.stops.length>>1]||null;}
    const c=parseColour(style);return c&&c[3]>=.95?style:null;}
  veil(style){if(this._op!=='source-over'||typeof style!=='string'||this.x1<0)return 0;const c=parseColour(style);if(!c)return 0;const a=c[3]*this._a;if(a>=.95||a<.08)return 0;
    const l=c[0]+c[1]+c[2];return l<110&&a<.75?(a>.5?-2:-1):l>660?(a>.6?2:1):0;}
  glows(style){return !!this.light&&(this._op==='lighter'||typeof style==='object'&&!style.stops);}
  shine(kind,style){const g=this.light(),z=this.g,m=this.m;g.save();g.setTransform(z,0,0,z,0,0);g.beginPath();for(const s of this.path){if(s.length<4)continue;g.moveTo(s[0],s[1]);for(let i=2;i<s.length;i+=2)g.lineTo(s[i],s[i+1]);if(s.closed)g.closePath();}
    g.setTransform(z*m[0],z*m[1],z*m[2],z*m[3],z*m[4],z*m[5]);g.globalAlpha=this._a;g.lineWidth=this._lw;g.lineCap=this.real.lineCap;g[kind==='fill'?'fillStyle':'strokeStyle']=style&&style.g?style.g:style;g[kind]();g.restore();}
  paintReal(kind,args){if(!args.length&&this.glows(kind==='fill'?this._f:this._s)){this.shine(kind,kind==='fill'?this._f:this._s);return;}this.flush();this.dirty=true;const st=kind==='fill'?this._f:this._s;this.real[kind==='fill'?'fillStyle':'strokeStyle']=st&&st.g?st.g:st;this.real[kind](...args);}
  fill(...a){if(a.length&&typeof a[0]==='object'){this.paintReal('fill',a);return;}
    const col=this.solid(this._f);if(col){this.volume(this.path,col);return;}
    const v=this.veil(this._f)*this.q;if(v){this.mask(this.path,i=>{if(I[i])S[i]=Math.max(0,Math.min(this.n-1,S[i]+v));});return;}
    this.paintReal('fill',a);}
  fillRect(x,y,w,h){const path=this.path,sub=this.sub;this.path=[];this.box(x,y,w,h);const own=this.path;this.path=path;this.sub=sub;
    const col=this.solid(this._f);if(col){this.volume(own,col);return;}
    const v=this.veil(this._f)*this.q;if(v){this.mask(own,i=>{if(I[i])S[i]=Math.max(0,Math.min(this.n-1,S[i]+v));});return;}
    if(this.glows(this._f)){this.path=own;this.shine('fill',this._f);this.path=path;return;}
    this.flush();this.dirty=true;const f=this._f;this.real.fillStyle=f&&f.g?f.g:f;this.real.fillRect(x,y,w,h);}
  stroke(...a){if(a.length){this.paintReal('stroke',a);return;}
    const col=this.solid(this._s),v=col?0:this.veil(this._s);if(!col&&!v){this.paintReal('stroke',a);return;}
    const m=this.m,r=this._lw*Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2]))/2,ramp=col?rampOf(col):0,wide=r>=.85*this.k;
    if(col&&wide)this.part++;
    for(const s of this.path){const n=s.length;if(n<4)continue;const end=s.closed?n:n-2;
      for(let i=0;i<end;i+=2){const j=(i+2)%n;if(col&&wide)this.capsule(s[i],s[i+1],r,s[j],s[j+1],r,ramp,0);else if(this.k>1)this.streak(s[i],s[i+1],s[j],s[j+1],Math.max(r,.3*this.k),ramp,2,v,this._d.length>0);else this.thin(s[i],s[i+1],s[j],s[j+1],ramp,v,this._d.length>0);}}}
  strokeRect(x,y,w,h){this.save();this.beginPath();this.rect(x,y,w,h);this.stroke();this.restore();this.beginPath();}
  clearRect(...a){this.flush();this.real.clearRect(...a);}
  drawImage(...a){if(this.light){const g=this.light();g.save();g.setTransform(...this.m.map(v=>v*this.g));g.globalAlpha=this._a;g.drawImage(...a);g.restore();return;}this.flush();this.dirty=true;this.real.drawImage(...a);}
  putImageData(...a){this.flush();this.dirty=true;this.real.putImageData(...a);}
  getImageData(...a){this.flush();return this.real.getImageData(...a);}
  fillText(...a){this.paintReal('fillText',a);}
  strokeText(...a){this.paintReal('strokeText',a);}
  // ---- rasterising
  grow(x0,y0,x1,y1){if(x0<this.x0)this.x0=x0;if(y0<this.y0)this.y0=y0;if(x1>this.x1)this.x1=x1;if(y1>this.y1)this.y1=y1;}
  // calls hit(index,x,y,left,right) for every pixel inside the shape (non-zero winding)
  mask(path,hit){const {w,h}=this;let y0=1e9,y1=-1e9;for(const s of path)for(let i=1;i<s.length;i+=2){if(s[i]<y0)y0=s[i];if(s[i]>y1)y1=s[i];}
    y0=Math.max(0,Math.round(y0));y1=Math.min(h-1,Math.round(y1)-1+(y1-y0<1?1:0));
    for(let y=y0;y<=y1;y++){const Y=y+.5;let c=0;
      for(const s of path){const n=s.length;if(n<6)continue;for(let i=0;i<n;i+=2){const j=(i+2)%n,a=s[i+1],b=s[j+1];if((a<=Y)!==(b<=Y)&&c<64){const x=s[i]+(Y-a)*(s[j]-s[i])/(b-a),d=a<b?1:-1;let k=c++;while(k&&XS[k-1]>x){XS[k]=XS[k-1];XD[k]=XD[k-1];k--;}XS[k]=x;XD[k]=d;}}}
      if(c<2)continue;let k=0,l=0;
      for(let n=0;n<c;n++){const x=XS[n];if(!k)l=x;k+=XD[n];if(!k){const a=Math.max(0,Math.round(l)),b=Math.min(w-1,Math.max(Math.round(x)-1,Math.round(l)));for(let q=a;q<=b;q++)hit(y*w+q,q,y,a,b);}}
    }}
  // Size of a shape however it is turned or placed. Counting its pixels made small parts of a fine
  // figure switch between flat and rounded shading from one frame to the next.
  extent(path){let sum=0;for(const s of path){let a=0;for(let i=0,n=s.length;i<n;i+=2){const j=(i+2)%n;a+=s[i]*s[j+1]-s[j]*s[i+1];}sum+=Math.abs(a)/2;}
    const m=this.m;return sum*this.k*this.k/(Math.abs(m[0]*m[3]-m[1]*m[2])||1);}
  // a filled shape, rounded towards its edges
  volume(path,col){const {w}=this,px=[];let x0=1e9,x1=-1,y0=1e9,y1=-1;
    this.mask(path,(i,x,y)=>{if(M[i])return;M[i]=1;px.push(i);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;});
    const n=px.length;if(!n)return;this.grow(x0,y0,x1,y1);
    const c=parseColour(col),dark=c[0]*.3+c[1]*.59+c[2]*.11<27;
    const z=this.k*this.k,size=this.k>1?this.extent(path):n;if(size<=16*z||dark){const r=rampOf(col,false,true),own=size>60*z?++this.part:0;for(const i of px){M[i]=0;R[i]=r;S[i]=2*this.q;I[i]=own||I[i]||1;}if(!this.part)this.part=1;return;}
    const r=rampOf(col),id=++this.part,B=Math.max(2,Math.min(15*this.k,Math.min(x1-x0,y1-y0)*.5+1)),N=this.n,face=this.m[0]*this.m[3]-this.m[1]*this.m[2]<0?-1:1;
    for(const i of px){UP[i]=i>=w&&M[i-w]?Math.min(254,UP[i-w]+1):0;}
    for(let k=n-1;k>=0;k--){const i=px[k];DN[i]=M[i+w]?Math.min(254,DN[i+w]+1):0;}
    for(let k=0;k<n;){let e=k;while(e+1<n&&px[e+1]===px[e]+1&&px[e+1]%w)e++;
      for(let q=k;q<=e;q++){const i=px[q],l=q-k,t=e-q,nx=(t<B?1-t/B:0)-(l<B?1-l/B:0),ny=(DN[i]<B?1-DN[i]/B:0)-(UP[i]<B?1-UP[i]/B:0);
        const v=.5+.44*(nx*face*LX+ny*LY)*1.15;R[i]=r;S[i]=v<=0?0:v>=1?N-1:v*N|0;I[i]=id;}
      k=e+1;}
    for(const i of px)M[i]=0;}
  capsule(ax,ay,ra,bx,by,rb,ramp,k){const {w,h}=this,dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy||1,face=this.m[0]*this.m[3]-this.m[1]*this.m[2]<0?-1:1,id=this.part,N=this.n;
    const x0=Math.max(0,Math.floor(Math.min(ax-ra,bx-rb))),x1=Math.min(w-1,Math.ceil(Math.max(ax+ra,bx+rb))),y0=Math.max(0,Math.floor(Math.min(ay-ra,by-rb))),y1=Math.min(h-1,Math.ceil(Math.max(ay+ra,by+rb)));
    if(x1<x0||y1<y0)return;this.grow(x0,y0,x1,y1);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=x+.5,Y=y+.5,t=Math.max(0,Math.min(1,((X-ax)*dx+(Y-ay)*dy)/q)),r=ra+(rb-ra)*t,ex=X-ax-dx*t,ey=Y-ay-dy*t;if(ex*ex+ey*ey>r*r)continue;const nx=ex/r,ny=ey/r,d=Math.min(1,nx*nx+ny*ny);
      const v=.5+k+.5*(nx*face*LX+ny*LY+Math.sqrt(1-d)*.42-.3),i=y*w+x;R[i]=ramp;S[i]=v<=0?0:v>=1?N-1:v*N|0;I[i]=id;}}
  // a flat round-ended line on whatever is there; s = shade 0..4, or v = darken/lighten without a ramp
  streak(ax,ay,bx,by,r,ramp,s,v=0,dash=false){const {w,h}=this,dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy||1,len=Math.sqrt(q),shade=Math.round(s*this.q),top=this.n-1,step=Math.sign(v)*this.q;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx)-r)),x1=Math.min(w-1,Math.ceil(Math.max(ax,bx)+r)),y0=Math.max(0,Math.floor(Math.min(ay,by)-r)),y1=Math.min(h-1,Math.ceil(Math.max(ay,by)+r));if(x1<x0||y1<y0)return;
    if(ramp){if(!this.part)this.part=1;this.grow(x0,y0,x1,y1);}
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=x+.5-ax,Y=y+.5-ay,t=Math.max(0,Math.min(1,(X*dx+Y*dy)/q)),ex=X-dx*t,ey=Y-dy*t;if(ex*ex+ey*ey>r*r||dash&&(t*len/this.k)%2>1)continue;
      const i=y*w+x;if(ramp){R[i]=ramp;S[i]=shade;I[i]=I[i]||this.part;}else if(I[i])S[i]=Math.max(0,Math.min(top,S[i]+step));}}
  thin(ax,ay,bx,by,ramp,v,dash){const {w,h}=this,n=Math.max(1,Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay))));if(n>4000)return;
    for(let i=0;i<=n;i++){if(dash&&i&1)continue;const x=Math.floor(ax+(bx-ax)*i/n),y=Math.floor(ay+(by-ay)*i/n);if(x<0||y<0||x>=w||y>=h)continue;const p=y*w+x;
      if(ramp){R[p]=ramp;S[p]=2;I[p]=I[p]||this.part||1;if(!this.part)this.part=1;this.grow(x,y,x,y);}else if(I[p]&&S[p]<100){S[p]=Math.max(0,Math.min(STEPS-1,S[p]+Math.sign(v)));}}}
  // ---- hand-made parts (local coordinates)
  limb(a,ra,b,rb,ramp,k=0,join=false){if(!join)this.part++;const p=this.at(...a),q=this.at(...b),m=this.m,s=Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2]));this.capsule(p[0],p[1],ra*s,q[0],q[1],rb*s,ramp,k);}
  // shade: number 0..1, or (u,v,x,y) => 0..1 with u across the front-facing width and v down
  shape(pts,ramp,shade=.5,join=false){if(!join)this.part++;const flat=[];for(const p of pts)flat.push(...this.at(p[0],p[1]));const {w}=this,id=this.part,face=this.m[0]<0?-1:1;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<flat.length;i+=2){const x=flat[i],y=flat[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    if(x1<0||y1<0||x0>=w||y0>=this.h)return;this.grow(Math.max(0,Math.floor(x0)),Math.max(0,Math.floor(y0)),Math.min(w-1,Math.ceil(x1)),Math.min(this.h-1,Math.ceil(y1)));
    const N=this.n;
    if(this.k>2){const fn=typeof shade==='function',H=y1-y0||1;let prev=-2,s=fn?0:shade<=0?0:shade>=1?N-1:shade*N|0;      // painted larger than shown: neighbours share one shade
      this.mask([flat],(i,x,y,l,r)=>{if(fn){if(prev===i-1)prev=-2;else{const u=(x-l+.5)/(r-l+1),v=shade(face<0?1-u:u,(y-y0)/H,x,y);s=v<=0?0:v>=1?N-1:v*N|0;prev=i;}}R[i]=ramp;S[i]=s;I[i]=id;});return;}
    this.mask([flat],(i,x,y,l,r)=>{const u=(x-l+.5)/(r-l+1),v=typeof shade==='function'?shade(face<0?1-u:u,(y-y0)/(y1-y0||1),x,y):shade;R[i]=ramp;S[i]=v<=0?0:v>=1?N-1:v*N|0;I[i]=id;});}
  dot(x,y,ramp,s=3,n=1,m=n){const p=this.at(x,y),{w,h,k:z}=this;if(z>1){const cx=p[0]+(n-1)*z/2,cy=p[1]+(m-1)*z/2,e=Math.max(0,n-m)*z/2,f=Math.max(0,m-n)*z/2;this.streak(cx-e,cy-f,cx+e,cy+f,Math.min(n,m)*z*.52,ramp,s);return;}for(let j=0;j<m;j++)for(let i=0;i<n;i++){const X=Math.floor(p[0])+i,Y=Math.floor(p[1])+j;if(X<0||Y<0||X>=w||Y>=h)continue;const q=Y*w+X;R[q]=ramp;S[q]=s;I[q]=I[q]||(this.part=this.part||1);this.grow(X,Y,X,Y);}}
  line(a,b,ramp,s=2,n=1){const p=this.at(...a),q=this.at(...b);if(this.k>1){this.streak(p[0],p[1],q[0],q[1],n*this.k*.38,ramp,s);return;}
    const k=Math.max(1,Math.ceil(Math.max(Math.abs(q[0]-p[0]),Math.abs(q[1]-p[1])))),steep=Math.abs(q[1]-p[1])>Math.abs(q[0]-p[0]),{w,h}=this;
    for(let i=0;i<=k;i++)for(let j=0;j<n;j++){const X=Math.floor(p[0]+(q[0]-p[0])*i/k)+(steep?j:0),Y=Math.floor(p[1]+(q[1]-p[1])*i/k)+(steep?0:j);if(X<0||Y<0||X>=w||Y>=h)continue;const t=Y*w+X;R[t]=ramp;S[t]=s;I[t]=I[t]||(this.part=this.part||1);this.grow(X,Y,X,Y);}}
  // hand-placed pixels centred on x,y. pal: char -> [ramp, shade]. Kept upright while the body only leans.
  map(x,y,rows,pal,ox,oy){const [cx,cy]=this.at(x,y),m=this.m,{w,h}=this,H=rows.length,W=rows[0].length,id=++this.part,flip=m[0]*m[3]-m[1]*m[2]<0?-1:1;
    const put=(X,Y,ch)=>{const p=pal[ch];if(!p||X<0||Y<0||X>=w||Y>=h)return;const q=Y*w+X;R[q]=p[0];S[q]=p[1];I[q]=id;this.grow(X,Y,X,Y);};
    const lean=Math.atan2(m[1]*flip,m[0]*flip),wide=Math.hypot(m[0],m[1]);
    if(Math.abs(lean)<.42&&wide>.8&&wide<1.3){const X0=Math.round(cx),Y0=Math.round(cy);for(let j=0;j<H;j++)for(let i=0;i<W;i++)put(X0+flip*(i-ox)-(flip<0?1:0),Y0+j-oy,rows[j][i]);return;}
    const det=m[0]*m[3]-m[1]*m[2];if(Math.abs(det)<.01)return;const D=Math.ceil(Math.hypot(W,H)*Math.max(wide,Math.hypot(m[2],m[3])));
    for(let Y=Math.floor(cy)-D;Y<=cy+D;Y++)for(let X=Math.floor(cx)-D;X<=cx+D;X++){const dx=X+.5-cx,dy=Y+.5-cy,i=Math.floor((m[3]*dx-m[2]*dy)/det+ox),j=Math.floor((m[0]*dy-m[1]*dx)/det+oy);if(i>=0&&j>=0&&i<W&&j<H)put(X,Y,rows[j][i]);}}
  // ---- hand the finished parts to the real canvas
  // The whole figure as pixels, when nothing went to the real canvas: saves painting and reading it back.
  take(){if(this.dirty||this.x1<0)return null;return this.compose(EDGE);}
  // fine figures: a contact line and an outline as thick as they are at normal size
  composeFine(edge){const {w,h}=this,k=this.k,t=Math.max(1,Math.round(k*.62)),c=Math.max(1,Math.round(k*.4)),x0=Math.max(0,this.x0-t),y0=Math.max(0,this.y0-t),x1=Math.min(w-1,this.x1+t),y1=Math.min(h-1,this.y1+t),W=x1-x0+1,H=y1-y0+1;
    if(!sheet)sheet=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const img=sheet.createImageData(W,H),out=new Uint32Array(img.data.buffer),far=t*3+1;if(D.length<W*H)D=new Uint8Array(W*H);D.fill(255,0,W*H);let rid=-1,ramp=null;
    for(let y=0,o=0;y<H;y++)for(let x=0,i=(y+y0)*w+x0;x<W;x++,i++,o++){const id=I[i];
      if(id){D[o]=0;const over=c<2?(x>0&&I[i-1]>id)||(x<W-1&&I[i+1]>id)||(y>0&&I[i-w]>id)||(y<H-1&&I[i+w]>id):((x>=c&&I[i-c]>id)||(x<W-c&&I[i+c]>id)||(y>=c&&I[i-w*c]>id)||(y<H-c&&I[i+w*c]>id));
        if(R[i]!==rid)ramp=smooth[rid=R[i]]||fineRamp(rid);out[o]=ramp[over?Math.max(0,S[i]-7):S[i]];}
      else{let v=255;if(x>0)v=D[o-1]+3;if(y>0){v=Math.min(v,D[o-W]+3);if(x>0)v=Math.min(v,D[o-W-1]+4);if(x<W-1)v=Math.min(v,D[o-W+1]+4);}D[o]=v>255?255:v;}}
    for(let y=H-1,o=W*H-1;y>=0;y--)for(let x=W-1;x>=0;x--,o--){let v=D[o];if(!v)continue;if(x<W-1)v=Math.min(v,D[o+1]+3);if(y<H-1){v=Math.min(v,D[o+W]+3);if(x<W-1)v=Math.min(v,D[o+W+1]+4);if(x>0)v=Math.min(v,D[o+W-1]+4);}D[o]=v;if(v<=far)out[o]=edge;}
    for(let y=this.y0;y<=this.y1;y++)I.fill(0,y*w+this.x0,y*w+this.x1+1);
    this.empty();return {img,x:x0,y:y0,w:W,h:H};}
  compose(edge=SOFT){if(this.k>1)return this.composeFine(edge);const {w,h}=this,x0=Math.max(0,this.x0-1),y0=Math.max(0,this.y0-1),x1=Math.min(w-1,this.x1+1),y1=Math.min(h-1,this.y1+1),W=x1-x0+1,H=y1-y0+1;
    if(!sheet)sheet=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const img=sheet.createImageData(W,H),out=new Uint32Array(img.data.buffer);
    for(let y=y0,o=0;y<=y1;y++)for(let x=x0,i=y*w+x0;x<=x1;x++,i++,o++){
      const id=I[i],l=x>0?I[i-1]:0,r=x<w-1?I[i+1]:0,u=y>0?I[i-w]:0,d=y<h-1?I[i+w]:0;
      if(id){const over=l>id||r>id||u>id||d>id;out[o]=ramps[R[i]][over?Math.max(0,S[i]-2):S[i]];}
      else if(l||r||u||d)out[o]=edge;
    }
    for(let y=this.y0;y<=this.y1;y++)I.fill(0,y*w+this.x0,y*w+this.x1+1);
    this.empty();return {img,x:x0,y:y0,w:W,h:H};}
  flush(){if(this.x1<0)return;const {img,x:x0,y:y0,w:W,h:H}=this.compose();this.dirty=true;
    if(sheet.canvas.width<W)sheet.canvas.width=W;if(sheet.canvas.height<H)sheet.canvas.height=H;sheet.putImageData(img,0,0);
    const c=this.real;c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.imageSmoothingEnabled=false;c.drawImage(sheet.canvas,0,0,W,H,x0,y0,W,H);c.restore();}
}
for(const k of ['lineCap','lineJoin','miterLimit','font','textAlign','textBaseline','imageSmoothingEnabled','shadowBlur','shadowColor','shadowOffsetX','shadowOffsetY','lineDashOffset','filter'])Object.defineProperty(Clay.prototype,k,{get(){return this.real[k];},set(v){this.real[k]=v;}});
const one=new Clay();
export const openClay=(real,light,detail,glow)=>one.open(real,light,detail,glow);

/**
 * Step 95: the Phaser field. Draws a `FieldScene` (fieldScene.ts): the static field as one texture rendered from
 * the same SVG backdrop the SVG field uses, then the scrimmage and first-down lines, the athletes (shadow, rings,
 * body from the art pack, streaks, label) and the free ball. World units are field yards, like the SVG viewBox.
 */
import Phaser from 'phaser';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FIELD_WIDTH} from '../../shared/simulation';
import {FieldBackdrop,ROUTE_STYLE} from '../Field';
import {LABEL,type AthleteSpec,type FieldScene} from '../fieldScene';
import type {ArtPack,BodyView} from '../art/artPack';
import {vectorPack} from '../art/vectorPack';

const BACKDROP_SETTLE_MS=250,VIEW_TOP=-3,VIEW_HEIGHT=FIELD_WIDTH+6,FONT='system-ui,sans-serif';
const hex=(c:string)=>parseInt(c.slice(1),16);

/** The static field as an SVG document at `density` pixels per yard (same elements as the SVG field's backdrop). */
export function backdropSvg(sponsors:FieldScene['sponsors'],density:number,endZones:FieldScene['endZones']){
 const w=Math.round(120*density),h=Math.round(VIEW_HEIGHT*density);
 const body=renderToStaticMarkup(React.createElement(FieldBackdrop,{sponsors,endZones}));
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="-10 ${VIEW_TOP} 120 ${VIEW_HEIGHT}" font-family="${FONT}">${body}</svg>`;
}

type AthleteView={root:Phaser.GameObjects.Container;under:Phaser.GameObjects.Graphics;body:BodyView;over:Phaser.GameObjects.Graphics;label:Phaser.GameObjects.Text;role:string};
const LABEL_RES=32;

function dashedLine(g:Phaser.GameObjects.Graphics,x:number,y0:number,y1:number,dash:number,gap:number){
 for(let y=y0;y<y1;y+=dash+gap)g.lineBetween(x,y,x,Math.min(y1,y+dash));
}
/** A path with round joins and ends: segments plus a dot at every point (Graphics has no line joins). */
function polyline(g:Phaser.GameObjects.Graphics,points:{x:number;y:number}[],width:number,color:number,alpha:number){
 g.lineStyle(width,color,alpha);g.beginPath();g.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))g.lineTo(p.x,p.y);g.strokePath();
 g.fillStyle(color,alpha);g.fillCircle(points[0].x,points[0].y,width/2);g.fillCircle(points.at(-1)!.x,points.at(-1)!.y,width/2);
}
function dashedPolyline(g:Phaser.GameObjects.Graphics,points:{x:number;y:number}[],dash:number,gap:number){
 let on=true,left=dash;
 for(let i=1;i<points.length;i++){
  let ax=points[i-1].x,ay=points[i-1].y;const bx=points[i].x,by=points[i].y;let len=Math.hypot(bx-ax,by-ay);
  while(len>1e-6){const step=Math.min(left,len),t=step/len,cx=ax+(bx-ax)*t,cy=ay+(by-ay)*t;if(on)g.lineBetween(ax,ay,cx,cy);ax=cx;ay=cy;len-=step;left-=step;if(left<=1e-6){on=!on;left=on?dash:gap;}}
 }
}
function dashedCircle(g:Phaser.GameObjects.Graphics,x:number,y:number,r:number,dash:number,gap:number){
 const total=2*Math.PI*r;let s=0;
 while(s<total){const a0=s/r,a1=Math.min(total,s+dash)/r;g.beginPath();g.arc(x,y,r,a0,a1);g.strokePath();s+=dash+gap;}
}
function football(g:Phaser.GameObjects.Graphics,x:number,y:number,scale:number,flight:boolean){
 if(flight){g.lineStyle(.09*scale,0xfff5b7,.65);g.strokeEllipse(x,y,1.48*scale,.9*scale);}
 g.fillStyle(0xa95d30,1);g.fillEllipse(x,y,.94*scale,.54*scale);
 g.lineStyle(.11*scale,0xfff2ca,1);g.strokeEllipse(x,y,.94*scale,.54*scale);
 g.lineStyle(.035*scale,0xffe8ca,1);
 g.lineBetween(x-.19*scale,y,x+.19*scale,y);
 for(const dx of [-.10,0,.10])g.lineBetween(x+dx*scale,y-.07*scale,x+dx*scale,y+.07*scale);
}

export class FieldGameScene extends Phaser.Scene{
 private latest:FieldScene|null=null;private drawn:FieldScene|null=null;
 private backdrop?:Phaser.GameObjects.Image;private backdropKey='';
 private markers!:Phaser.GameObjects.Graphics;private routeLayer!:Phaser.GameObjects.Graphics;private border!:Phaser.GameObjects.Graphics;private ballLayer!:Phaser.GameObjects.Graphics;
 private bang!:Phaser.GameObjects.Text;
 private athletes=new Map<string,AthleteView>();
 private pack:ArtPack=vectorPack;
 private dpr=1;
 constructor(){super('endzone-field');}
 setPack(pack:ArtPack){if(pack===this.pack)return;this.pack=pack;for(const v of this.athletes.values()){v.body.destroy();v.label.destroy();v.root.destroy();}this.athletes.clear();pack.preload?.(this);this.load.start();this.drawn=null;}
 show(scene:FieldScene,dpr:number){this.latest=scene;this.dpr=dpr;}
 preload(){this.pack.preload?.(this);}
 create(){
  this.markers=this.add.graphics().setDepth(1);this.routeLayer=this.add.graphics().setDepth(2.5);this.border=this.add.graphics().setDepth(2);
  this.ballLayer=this.add.graphics().setDepth(4);
  this.bang=this.add.text(0,0,'!',{fontFamily:FONT,fontSize:`${1.1*LABEL_RES}px`,fontStyle:'bold',color:'#fff2b3',stroke:'#183128',strokeThickness:.14*LABEL_RES}).setOrigin(.5,1).setScale(1/LABEL_RES).setDepth(5).setVisible(false);
  this.border.lineStyle(.28,0xe8f9e8,1).strokeRect(0,0,100,FIELD_WIDTH);
  this.scale.on('resize',()=>{this.drawn=null;});
 }
 /** The backdrop is rasterized at the screen's pixels per yard, so its lines stay as crisp as the SVG field's.
  * While the size keeps changing (phone address bar, rotation) the current picture just scales; it is
  * rasterized again once the size has been still for BACKDROP_SETTLE_MS, so a resize never waits on an image. */
 private backdropTimer=0;
 private ensureBackdrop({sponsors,endZones}:FieldScene,zoom:number){
  const density=Math.min(40,Math.round(zoom*4)/4);
  const look='-'+[...sponsors.map(s=>s.side+s.id),endZones.home,endZones.away].join('-'),key='ez-backdrop-'+density+look;
  if(key===this.backdropKey)return;
  const sameSponsors=this.backdropKey.endsWith(look)&&!!this.backdrop;
  window.clearTimeout(this.backdropTimer);
  if(sameSponsors){this.backdropTimer=window.setTimeout(()=>{if(this.sys.isActive())this.rasterizeBackdrop(sponsors,endZones,density,key);},BACKDROP_SETTLE_MS);return;}
  this.rasterizeBackdrop(sponsors,endZones,density,key);
 }
 private rasterizeBackdrop(sponsors:FieldScene['sponsors'],endZones:FieldScene['endZones'],density:number,key:string){
  if(key===this.backdropKey)return;this.backdropKey=key;
  const place=()=>{if(this.backdropKey!==key)return;const old=this.backdrop?.texture.key;this.backdrop?.destroy();if(old&&old!==key&&this.textures.exists(old))this.textures.remove(old);this.backdrop=this.add.image(-10,VIEW_TOP,key).setOrigin(0,0).setDisplaySize(120,VIEW_HEIGHT).setDepth(0);};
  if(this.textures.exists(key)){place();return;}
  const img=new Image();
  img.onload=()=>{if(!this.textures.exists(key))this.textures.addImage(key,img);place();};
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(backdropSvg(sponsors,density,endZones));
 }
 private fitCamera(s:FieldScene){
  const cam=this.cameras.main,{width,height}=this.scale;
  if(cam.width!==width||cam.height!==height)cam.setSize(width,height);
  cam.setRoundPixels(false);
  const zoom=Math.min(width/s.camera.length,height/s.camera.height);
  cam.setZoom(zoom);cam.centerOn(s.camera.left+s.camera.length/2,s.camera.top+s.camera.height/2);
  return zoom;
 }
 private athleteView(a:AthleteSpec):AthleteView{
  let v=this.athletes.get(a.id);
  if(v&&v.role!==a.role){v.label.setText(a.role);v.role=a.role;}
  if(v)return v;
  const under=this.add.graphics(),over=this.add.graphics();
  const body=this.pack.createBody(this,a);
  const label=this.add.text(0,LABEL.y,a.role,{fontFamily:FONT,fontSize:`${LABEL.size*LABEL_RES}px`,fontStyle:'bold',color:'#ffffff',stroke:'#092620',strokeThickness:.2*LABEL_RES}).setScale(1/LABEL_RES).setDepth(3.9);
  {const tm=label.getTextMetrics();label.setOrigin(.5,label.height?Math.min(1,(tm.ascent+label.style.strokeThickness/2)/label.height):.8);}
  const root=this.add.container(a.x,a.y,[under,body.object,over]).setDepth(3);
  v={root,under,body,over,label,role:a.role};this.athletes.set(a.id,v);return v;
 }
 /** Forget the last drawn frame so the next update draws again (after a resize). */
 invalidate(){this.drawn=null;}
 update(){
  const s=this.latest;if(!s||s===this.drawn)return;this.drawn=s;
  const zoom=this.fitCamera(s),density=zoom;
  this.ensureBackdrop(s,zoom);
  // Markers between the backdrop and the field border, as in the SVG field.
  const m=this.markers.clear();
  m.lineStyle(.3,hex('#4dd9ff'),1);dashedLine(m,s.lineOfScrimmage,0,FIELD_WIDTH,1,.6);
  m.lineStyle(.35,hex('#ffda49'),1);m.lineBetween(s.lineToGain,0,s.lineToGain,FIELD_WIDTH);
  // Step 97: route overlay, between the field border and the athletes (as in the SVG field).
  const rl=this.routeLayer.clear();
  if(s.routes){
   const {path,flight}=ROUTE_STYLE;
   rl.lineStyle(path.width,hex(path.color),path.opacity);
   for(const r of s.routes.paths)polyline(rl,r.points,path.width,hex(path.color),path.opacity);
   for(const l of s.routes.flights){rl.lineStyle(flight.width,hex(flight.color),flight.opacity);dashedPolyline(rl,l,flight.dash,flight.gap);}
  }
  const seen=new Set<string>();
  s.athletes.forEach((a,i)=>{
   seen.add(a.id);const v=this.athleteView(a);
   v.label.setVisible(a.label).setPosition(a.x,a.y+LABEL.y);v.root.setPosition(a.x,a.y).setDepth(3+i*1e-3);
   const u=v.under.clear();
   if(a.kind==='upright'){u.fillStyle(0x092c20,a.jumping?.35:.55);u.fillEllipse(.18,.22,2.6,1.96);}
   else if(a.kind==='prone'){u.fillStyle(0x092c20,.48);u.fillEllipse(0,0,3.1,1.64);}
   else if(a.kind==='carrier-dive'){u.fillStyle(0x092c20,a.land?.51:.41);u.fillEllipse(0,0,2*(1.3+.32*a.horizontal),1.76);}
   else{u.fillStyle(0x092c20,.51-.18*a.lift);u.fillEllipse(0,0,2*(1.32+.33*a.horizontal),1.8);}
   if(a.follow){u.lineStyle(.32,0x73eaff,1);u.strokeCircle(0,0,1.95);}
   if(a.carrier){u.lineStyle(.22,0xfff06a,1);u.strokeCircle(0,0,1.65);}
   v.body.update(a,density*this.dpr);
   const o=v.over.clear();
   if(a.kind==='upright'&&a.streaks){o.lineStyle(.18,0xf4e4c0,.75);o.lineBetween(-1.6,-.8,-2,-1.06);o.lineBetween(-1.7,0,-2.15,0);o.lineBetween(-1.6,.8,-2,1.06);}
  });
  for(const [id,v] of this.athletes)if(!seen.has(id)){v.body.destroy();v.label.destroy();v.root.destroy();this.athletes.delete(id);}
  const b=s.ball,g=this.ballLayer.clear();
  if(b.shadow){g.fillStyle(0x102b1d,b.shadow.opacity);g.fillEllipse(b.shadow.x,b.shadow.y,2*b.shadow.rx,2*b.shadow.ry);}
  if(b.glyph)football(g,b.glyph.x,b.glyph.y,b.glyph.scale,b.glyph.flight);
  if(b.loose){g.lineStyle(.24,0xffcc55,1);dashedCircle(g,b.loose.x,b.loose.y,b.loose.r,.5,.3);this.bang.setPosition(b.loose.x,b.loose.y-1.8+.2).setVisible(true);}
  else this.bang.setVisible(false);
 }
}

/** Starts a Phaser game in `parent` (CSS size × device pixel ratio, scaled back with CSS zoom). */
export function startFieldGame(parent:HTMLElement){
 const dpr=Math.min(3,window.devicePixelRatio||1);
 const size=()=>({w:Math.max(1,Math.round(parent.clientWidth*dpr)),h:Math.max(1,Math.round(parent.clientHeight*dpr))});
 const scene=new FieldGameScene(),{w,h}=size();
 const game=new Phaser.Game({type:Phaser.CANVAS,// the vector pack draws with Canvas 2D: the Canvas renderer skips 22 texture uploads per frame (WebGL: AUTO for sprite packs)
 parent,width:w,height:h,transparent:true,banner:false,audio:{noAudio:true},scale:{mode:Phaser.Scale.NONE,zoom:1/dpr},scene,antialias:true,roundPixels:false});
 // Resizing a canvas clears it. Redraw in the same callback (before the browser paints), or a phone shows a
 // blank field for a frame on every resize — many times a second while its address bar slides.
 let last={w,h};
 const observer=new ResizeObserver(()=>{
  const s=size();if(s.w===last.w&&s.h===last.h)return;last=s;
  game.scale.resize(s.w,s.h);game.scale.setZoom(1/dpr);
  if(game.isBooted&&scene.sys.isActive()){scene.invalidate();game.step(performance.now(),0);}
 });
 observer.observe(parent);
 game.events.once(Phaser.Core.Events.READY,()=>{game.canvas.style.imageRendering="auto";});
 if(import.meta.env.DEV)(window as unknown as {__endzoneField?:Phaser.Game}).__endzoneField=game;
 return {scene,dpr,destroy(){observer.disconnect();game.destroy(true);}};
}

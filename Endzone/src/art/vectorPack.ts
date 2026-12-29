/**
 * Step 95: the default art pack — today's overhead vector athletes, drawn per athlete into a small canvas texture.
 * The body canvas covers BODY_SPAN yards around the athlete and is redrawn each frame at the screen's resolution.
 */
import type Phaser from 'phaser';
import type {ArtPack,BodyView} from './artPack';
import type {AthleteSpec} from '../fieldScene';
import {drawAthleteBody} from './canvasVector';

/** Yards covered by an athlete's body texture (reach, dives, jumps and scale included). */
export const BODY_SPAN=9;
/** Texture pixels per yard from which the makers' marks can be read. */
export const MARKS_DENSITY=32;
let serial=0;

export const vectorPack:ArtPack={
 id:'vector',
 createBody(scene:Phaser.Scene,first:AthleteSpec):BodyView{
  const key=`ez-body-${first.id}-${++serial}`;
  let density=0,texture:Phaser.Textures.CanvasTexture|null=null;
  const image=scene.add.image(0,0,'__DEFAULT');
  const resize=(d:number)=>{
   density=d;const px=Math.ceil(BODY_SPAN*d);
   if(texture)scene.textures.remove(texture);
   texture=scene.textures.createCanvas(key,px,px);
   image.setTexture(key);image.setDisplaySize(BODY_SPAN,BODY_SPAN);
  };
  return {
   object:image,
   update(a,d){
    const want=Math.max(8,Math.min(48,Math.ceil(d/4)*4));
    // A new texture only for a real change of scale (not every few pixels of a resize): 15% sharper or 30% smaller.
    if(!texture||want>density*1.15||want<density*.7)resize(want);
    const ctx=texture!.getContext(),px=texture!.width;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,px,px);
    ctx.setTransform(density,0,0,density,px/2,px/2);
    drawAthleteBody(ctx,a,density>=MARKS_DENSITY);
    texture!.refresh();
   },
   destroy(){image.destroy();if(texture)scene.textures.remove(texture);texture=null;},
  };
 },
};

/**
 * Step 95: the sprite-sheet art pack, ready for future drawn art (see docs/ART_PACKS.md).
 * A sheet holds overhead frames facing +x (downfield to the right). The manifest maps each pose to frames, per
 * team (or a tint per team) and optionally per role; the pack picks the frame from the athlete's description and
 * the field rotates it to his facing. No art ships yet, so the vector pack stays the default.
 */
import type {ArtPack,BodyView} from './artPack';
import type {AthleteSpec} from '../fieldScene';

/** Pose names a sheet can provide; `run` frames cycle with the stride. */
export type SpritePose='stand'|'run'|'block'|'throw'|'catch'|'jump'|'dive'|'prone'|'carry';
export type SpriteSheet={
 /** Texture key and file (PNG sprite sheet with fixed-size frames). */
 key:string;url:string;frameWidth:number;frameHeight:number;
 /** Field yards covered by one frame's width (an athlete is about 1.6 yd across the shoulders). */
 yards:number;
 /** Frame indexes per pose. Missing poses fall back to `stand`. */
 poses:Partial<Record<SpritePose,number[]>>;
};
export type SpriteManifest={
 id:string;
 /** One sheet for everybody, per team, or per role (`role` beats `team` beats `all`). */
 all?:SpriteSheet;team?:Partial<Record<'home'|'away',SpriteSheet>>;role?:Record<string,SpriteSheet>;
 /** Optional tint per team when the same sheet is used for both. */
 tint?:Partial<Record<'home'|'away',number>>;
};

/** Which pose an athlete's description shows (pure; unit-tested). */
export function spritePose(a:AthleteSpec):SpritePose{
 if(a.kind==='carrier-dive'||a.kind==='dive-catch')return 'dive';
 if(a.kind==='prone')return 'prone';
 if(a.jumping)return 'jump';
 if(a.qbStage==='load'||a.qbStage==='release'||a.qbStage==='follow-through')return 'throw';
 if(a.art.handOpen&&!a.carrier)return a.art.arms.some(arm=>arm.hand.x>1)?'catch':'block';
 if(a.carrier)return 'carry';
 const stride=Math.abs(a.art.legs[0].foot.x-a.art.legs[1].foot.x);
 return stride>.15?'run':'stand';
}
export function sheetFor(m:SpriteManifest,a:AthleteSpec){return m.role?.[a.role]??m.team?.[a.team]??m.all;}
/** Frame index for this athlete now (pure): run frames follow the stride phase, other poses use their first frame. */
export function spriteFrame(sheet:SpriteSheet,a:AthleteSpec){
 const pose=spritePose(a),frames=sheet.poses[pose]??sheet.poses.stand??[0];
 if(frames.length<2)return frames[0];
 const swing=a.art.legs[0].foot.x-a.art.legs[1].foot.x;// −stride…+stride
 const t=Math.max(0,Math.min(.999,(swing/1.2+1)/2));
 return frames[Math.floor(t*frames.length)];
}

export function spriteSheetPack(manifest:SpriteManifest):ArtPack{
 const sheets=[manifest.all,...Object.values(manifest.team??{}),...Object.values(manifest.role??{})].filter((s):s is SpriteSheet=>!!s);
 return {
  id:manifest.id,
  preload(scene){for(const s of sheets)if(!scene.textures.exists(s.key))scene.load.spritesheet(s.key,s.url,{frameWidth:s.frameWidth,frameHeight:s.frameHeight});},
  createBody(scene,first):BodyView{
   const sheet=sheetFor(manifest,first);
   const sprite=scene.add.sprite(0,0,sheet?.key??'__MISSING');
   const tint=manifest.tint?.[first.team];if(tint!==undefined)sprite.setTint(tint);
   return {
    object:sprite,
    update(a){
     const s=sheetFor(manifest,a);if(!s)return;
     if(sprite.texture.key!==s.key)sprite.setTexture(s.key);
     sprite.setFrame(spriteFrame(s,a));
     const scale=a.kind==='upright'&&typeof a.scale==='string'?Number(a.scale.split(/\s+/)[0]):typeof a.scale==='number'?a.scale:1;
     sprite.setDisplaySize(s.yards*scale,s.yards*scale*s.frameHeight/s.frameWidth);
     sprite.setAngle(a.rotate);
     sprite.setPosition(0,a.kind==='upright'||a.kind==='dive-catch'?-a.lift:0);
    },
    destroy(){sprite.destroy();},
   };
  },
 };
}

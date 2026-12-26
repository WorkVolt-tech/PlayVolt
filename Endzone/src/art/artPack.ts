/**
 * Step 95: art packs. The Phaser field asks an art pack for each athlete's body and hands it the athlete's
 * description every frame (`AthleteSpec` from fieldScene.ts: team, role, pose kind, facing, limbs, gear, ball).
 * The field itself draws the shadows, rings, labels, markers and the free ball, so a pack only draws bodies.
 *
 * - `vectorPack` (default) is the current overhead vector art drawn with Canvas 2D (canvasVector.ts).
 * - `spriteSheetPack(manifest)` draws bodies from sprite sheets once art exists (see docs/ART_PACKS.md).
 * Swapping art = registering another pack; nothing in the simulation, scene description or screens changes.
 */
import type Phaser from 'phaser';
import type {AthleteSpec} from '../fieldScene';

/** One athlete's body on the field. `object` is placed at the athlete's position by the field. */
export interface BodyView{
 readonly object:Phaser.GameObjects.GameObject&Phaser.GameObjects.Components.Transform&Phaser.GameObjects.Components.Visible;
 /** Called every frame with the athlete's current description; `density` is screen pixels per yard. */
 update(a:AthleteSpec,density:number):void;
 destroy():void;
}
export interface ArtPack{
 readonly id:string;
 /** Queue the pack's files on the scene loader (sprite sheets); vector packs need nothing. */
 preload?(scene:Phaser.Scene):void;
 createBody(scene:Phaser.Scene,a:AthleteSpec):BodyView;
}

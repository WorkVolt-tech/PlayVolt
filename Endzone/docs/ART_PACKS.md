# Field rendering and art packs

Since Step 95 (2026-12-26) the field is drawn by **Phaser**. The art an athlete wears comes from an **art pack**, so new art replaces the pack and nothing else.

## How a frame gets drawn

1. **The simulation** (`shared/`) produces replay frames. It knows nothing about drawing.
2. **`describeField()`** (`src/fieldScene.ts`) turns one frame into a `FieldScene`. This is plain data: the camera window, the line of scrimmage and line to gain, the sponsor boards, the free ball and, for each athlete, an `AthleteSpec`:
   - `id`, `x`, `y`, `team`, `role`;
   - `kind` (`upright`, `prone`, `dive-catch` or `carrier-dive`);
   - facing (`rotate`, in degrees) and `scale`;
   - jump `lift`;
   - the limbs, head and hands (`art`);
   - the helmet, jersey and sponsor marks;
   - the carried ball;
   - the rings (the followed player, the ball carrier).

   Every pose decision lives here, once, for both renderers.
3. **A renderer** draws the `FieldScene`:
   - `src/phaser/FieldGame.ts` (default) is the Phaser scene. It draws the static field as one texture, the marker lines, and per athlete a shadow, rings, a body from the art pack, streaks and a label, then the free ball.
   - `src/Field.tsx` → `FieldSvg` is the previous SVG field, kept as a fallback (`?renderer=svg`). Its markup is byte-identical to the pre-Phaser field.

Which renderer is used: `?renderer=phaser|svg` (remembered on the device), else the last choice, else `DEFAULT_RENDERER` in `src/fieldRenderer.ts`.

## Art packs

`src/art/artPack.ts`:

```ts
interface ArtPack{
 id:string;
 preload?(scene:Phaser.Scene):void;              // queue sprite sheets
 createBody(scene:Phaser.Scene,a:AthleteSpec):BodyView;
}
interface BodyView{
 object:Phaser GameObject;                       // placed at the athlete's position by the field
 update(a:AthleteSpec,density:number):void;      // every frame; density = screen pixels per yard
 destroy():void;
}
```

A pack draws only the **body**: the athlete, his gear marks and the ball he carries. The field draws shadows, rings and labels, so those stay the same whatever art is used.

### `vectorPack` (default): today's look

`src/art/vectorPack.ts` and `src/art/canvasVector.ts`. This is the overhead vector athlete drawn with Canvas 2D into one small texture per athlete (9 × 9 yards), redrawn each frame at screen resolution. It is a line-for-line port of `src/AthleteArt.tsx`: same path data, colours, stroke widths and shading gradients. The SVG gradients use bounding-box units; `bboxGradient` reproduces them exactly.

### `spriteSheetPack(manifest)`: drawn art, when it exists

`src/art/spriteSheetPack.ts`. To use drawn art:

1. **Draw the sheet.** Make overhead frames **facing right (+x, downfield)**, all the same size, in one PNG. Put it in `public/art/<pack>/`.
2. **Write a manifest:**

   ```ts
   const pack=spriteSheetPack({
    id:'drawn-v1',
    all:{key:'ez-athlete',url:'/art/drawn-v1/athlete.png',frameWidth:128,frameHeight:128,yards:2.4,
         poses:{stand:[0],run:[1,2,3,4,5,6],carry:[7],block:[8],throw:[9],catch:[10],jump:[11],dive:[12],prone:[13]}},
    tint:{home:0x245dc6,away:0xc52e3b},   // or give separate sheets per team: team:{home:…,away:…}
    role:{QB:{…}, OL:{…}},                 // optional per-position sheets (role beats team beats all)
   });
   ```

   - `yards` is how many field yards one frame's width covers. The vector athlete is about 1.6 yd across the shoulders, so 2.4 leaves room for arms.
   - Poses missing from a sheet fall back to `stand`.
   - `run` frames cycle with the athlete's real stride (from the simulation's leg positions), so feet match ground speed.
3. **Switch to it.** Call `scene.setPack(pack)` on the field scene, or change the default in `FieldGame.ts`. For sprite art, also switch the game's renderer from `Phaser.CANVAS` to `Phaser.AUTO` (WebGL), which is faster for sprites. The vector pack uses Canvas because its bodies are redrawn with Canvas 2D every frame, and the Canvas renderer skips uploading them as textures: 56 frames/s, the same as the SVG field, against 41 frames/s on WebGL in the headless test.

Pose selection (`spritePose`) and frame selection (`spriteFrame`) are pure functions with unit tests. Rotation, jump lift and move scales (spin, juke, hurdle) are applied by the pack from the `AthleteSpec`.

Not covered yet: separate jersey-number or helmet-logo layers. Add those as extra sprites in the pack's `BodyView` if the art needs them. Team colours by tint work only if the sheet is drawn in neutral greys.

## How it is checked

- **`src/fieldScene.ts` split.** The SVG field rendered from `describeField` gave byte-identical markup to the old field over 21,070 frames of real plays (all calls and defenses, follow and full views, sponsors). This temporary check ran during Step 95.
- **`tests/phaser-field-browser.mjs`** compares Phaser with SVG screenshots before the snap at 390×844, 844×390 and 1280×800:
  - under 1% of pixels may differ across the whole field;
  - under 2% may differ around the players (antialiasing within one pixel is tolerated);
  - a play must run on Phaser with no page errors at no less than 75% of the SVG field's frame rate on the same machine (or 30 frames/s).

  Moving every athlete half a yard in Phaser fails it (3.1–3.7% around the players).
- **`tests/athlete-art-browser.mjs`** draws 64 bodies sampled from real plays (every pose kind, QB throwing stages, jumps, carried balls, move scales, forward dives from launch to landing) both ways, at 24 and 64 px per yard: under 2% of each athlete's pixels may differ (all are 0.00% today). It fails when the athletes are turned 20°, when the home team wears the away colour, or when the gradient shading is reversed.
- **The other browser fixtures** (continuity, autoplay, delay of game) read the hidden DOM probe that the Phaser field keeps (`[data-athlete]` positions and the two marker `line`s). They pass on both renderers.

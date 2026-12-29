import React,{Suspense,lazy,useState} from 'react';
import {chosenRenderer} from './fieldRenderer';
import type {RouteOverlay} from './routeOverlay';
import {MANUFACTURER_MARKS} from '../shared/manufacturerMarks';
import type {ManufacturerId} from '../shared/equipment';
import type {PresentationFrame} from './playback';
import {FIELD_WIDTH} from '../shared/simulation';
import type {Match,Team} from '../shared/football';
import {AthleteArt} from './AthleteArt';
import {BODY_SCALE} from './art/athleteShapes';
import {numberColor} from '../shared/franchiseBranding';
import {describeField,LABEL,type AthleteSpec,type FieldLook,type FieldScene,type Mark} from './fieldScene';

export function GearMark({brand,x,y,size=.32}:{brand?:ManufacturerId;x:number;y:number;size?:number}){
 if(!brand||!Object.hasOwn(MANUFACTURER_MARKS,brand))return null;
 return <g transform={`translate(${x-size/2} ${y-size/2}) scale(${size/16})`}><path d={MANUFACTURER_MARKS[brand]} fill="none" stroke="#101c2a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/><path d={MANUFACTURER_MARKS[brand]} fill="none" stroke="#fff4d9" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"/></g>;
}
const M=({m}:{m:Mark})=><GearMark brand={m.brand} x={m.x} y={m.y} size={m.size}/>;
function FootballGlyph({scale=1,flight=false}:{scale?:number;flight?:boolean}){
 return <g transform={`scale(${scale})`}>
  {flight&&<ellipse rx=".74" ry=".45" fill="none" stroke="#fff5b7" strokeWidth=".09" opacity=".65"/>}
  <ellipse rx=".47" ry=".27" fill="#a95d30" stroke="#fff2ca" strokeWidth=".11"/>
  <path d="M-.19 0h.38 M-.10 -.07v.14 M0 -.07v.14 M.10 -.07v.14" stroke="#ffe8ca" strokeWidth=".035" strokeLinecap="round"/>
 </g>;
}
const lines=Array.from({length:21},(_,i)=>i*5);
const hashes=Array.from({length:99},(_,i)=>i+1);
const Rings=({a}:{a:AthleteSpec})=><>{a.follow&&<circle r="1.95" fill="none" stroke="#73eaff" strokeWidth=".32"/>}{a.carrier&&<circle r="1.65" fill="none" stroke="#fff06a" strokeWidth=".22"/>}</>;
const Label=({a}:{a:AthleteSpec})=>!a.label?null:<text x={a.x} y={a.y+LABEL.y} textAnchor="middle" fontSize={LABEL.size} fill="white" stroke="#092620" strokeWidth=".2" paintOrder="stroke" fontWeight="700">{a.role}</text>;
/** The athlete's body (art, gear marks, carried ball) in the frame of his position; art packs reproduce this. */
export function AthleteBodySvg({a}:{a:AthleteSpec}){return <g transform={`scale(${BODY_SCALE})`}><BodySvg a={a}/></g>;}
function BodySvg({a}:{a:AthleteSpec}){
 if(a.kind==='carrier-dive')return <g transform={`rotate(${a.rotate}) scale(${a.scale})`}>
   <AthleteArt {...a.art}/>
   <M m={a.marks.helmet}/><M m={a.marks.jersey}/><M m={a.marks.sponsor}/>
   {a.ball&&<g transform={`translate(${a.ball.x} ${a.ball.y})`}><FootballGlyph scale={.86}/></g>}
  </g>;
 if(a.kind==='dive-catch')return <g transform={`rotate(${a.rotate}) scale(${a.scale})`}>
   <AthleteArt {...a.art}/>
   <M m={a.marks.helmet}/><M m={a.marks.jersey}/><M m={a.marks.sponsor}/>
   {a.ball&&<g transform={`translate(${a.ball.x} 0) rotate(90)`}><FootballGlyph scale={.76}/></g>}
  </g>;
 if(a.kind==='prone')return <g transform={`rotate(${a.rotate}) translate(${-a.retreat} 0) scale(${a.scale})`}>
   <AthleteArt {...a.art}/>
   <M m={a.marks.helmet}/>
   <M m={a.marks.jersey}/><M m={a.marks.sponsor}/>
   {a.ball&&<g transform="translate(.18 .44)"><FootballGlyph scale={.88}/></g>}
  </g>;
 return <g transform={`translate(0 ${-a.lift}) rotate(${a.rotate}) scale(${a.scale})`}>
   <AthleteArt {...a.art}/>
   <g transform={a.helmetRotation?`rotate(${a.helmetRotation.deg} ${a.helmetRotation.x} ${a.helmetRotation.y})`:undefined}><M m={a.marks.helmet}/></g>
   <M m={a.marks.jersey}/><M m={a.marks.sponsor}/>
   {a.ball&&<g transform={`translate(${a.ball.x} ${a.ball.y}) rotate(${a.ball.rotate})`}><FootballGlyph scale={.83}/></g>}
  </g>;
}
/** Step 95: draws one athlete from the scene description (the overhead vector art). */
function AthleteSvg({a}:{a:AthleteSpec}){
 if(a.kind==='carrier-dive')return <g data-athlete={a.id} data-carrier-dive={a.land?'land':'launch'} transform={`translate(${a.x} ${a.y})`}>
  <ellipse rx={1.3+.32*a.horizontal} ry=".88" fill="#092c20" opacity={a.land?.51:.41}/>
  <Rings a={a}/>
  <AthleteBodySvg a={a}/>
 </g>;
 if(a.kind==='dive-catch')return <g data-athlete={a.id} transform={`translate(${a.x} ${a.y})`}>
  <ellipse rx={1.32+.33*a.horizontal} ry=".9" fill="#092c20" opacity={.51-.18*a.lift}/>
  <Rings a={a}/>
  <AthleteBodySvg a={a}/>
 </g>;
 if(a.kind==='prone')return <g data-athlete={a.id} transform={`translate(${a.x} ${a.y})`}>
  <ellipse rx="1.55" ry=".82" fill="#092c20" opacity=".48"/>
  <Rings a={a}/>
  <AthleteBodySvg a={a}/>
 </g>;
 return <g data-athlete={a.id} data-qb-motion={a.qbStage} transform={`translate(${a.x} ${a.y})`}>
  <ellipse rx="1.3" ry=".98" fill="#092c20" opacity={a.jumping?.35:.55} transform="translate(.18 .22)"/>
  <Rings a={a}/>
  <AthleteBodySvg a={a}/>
  {a.streaks&&<path d="M-1.6 -.8l-.4 -.26 M-1.7 0h-.45 M-1.6 .8l-.4 .26" stroke="#f4e4c0" strokeWidth=".18" opacity=".75"/>}
 </g>;
}
/** The static field (turf, end zones, yard lines, numbers, sponsor boards); drawn under the markers and athletes. */
export function FieldBackdrop({sponsors,endZones}:Pick<FieldScene,'sponsors'|'endZones'>){
 return <>
  <defs><pattern id="turf" width="10" height={FIELD_WIDTH} patternUnits="userSpaceOnUse"><rect width="10" height={FIELD_WIDTH} fill="#226347"/><rect width="5" height={FIELD_WIDTH} fill="#286d4b"/></pattern></defs>
  <rect x="-10" y="0" width="120" height={FIELD_WIDTH} fill="#102e29" stroke="#d0e7dc" strokeWidth=".25"/>
  <rect x="0" y="0" width="100" height={FIELD_WIDTH} fill="url(#turf)"/>
  <rect x="-10" y="0" width="10" height={FIELD_WIDTH} fill={endZones.home}/><rect x="100" y="0" width="10" height={FIELD_WIDTH} fill={endZones.away}/>
  <g fontSize="3.2" fontWeight="900" textAnchor="middle" letterSpacing=".7"><text fill={numberColor(endZones.home)} transform={'translate(-5 '+FIELD_WIDTH/2+') rotate(-90)'}>ENDZONE</text><text fill={numberColor(endZones.away)} transform={'translate(105 '+FIELD_WIDTH/2+') rotate(90)'}>ENDZONE</text></g>
  {sponsors.map(({side,id,name})=>{
   const x=side==='home'?22:78;
   return <g key={side}>
    {[-2.1,FIELD_WIDTH+1.1].map(y=><g key={y}><rect x={x-10} y={y-.8} width="20" height="1.8" rx=".25" fill="#112536" stroke="#b8c7d4" strokeWidth=".12"/><GearMark brand={id} x={x-8.6} y={y+.1} size={1.15}/><text x={x+.5} y={y+.48} textAnchor="middle" fill="#f5e7c9" fontSize="1.06" fontWeight="800">{name.toUpperCase()}</text></g>)}
    <text transform={`translate(${side==='home'?-7.7:107.7} ${FIELD_WIDTH/2}) rotate(${side==='home'?-90:90})`} textAnchor="middle" fontSize="1.1" fill="#f4e4bc" fontWeight="700">{name.toUpperCase()}</text>
   </g>;
  })}
  <g stroke="#e2f4dc" strokeOpacity=".7" strokeWidth=".16">{lines.map(x=><line key={x} x1={x} y1="0" x2={x} y2={FIELD_WIDTH}/>)}
  {hashes.map(x=><path key={x} d={'M'+x+' 0v.8 M'+x+' '+(FIELD_WIDTH-0.8)+'v.8 M'+x+' 23v.65 M'+x+' '+(FIELD_WIDTH-23.65)+'v.65'}/>)}</g>
  <g fill="#eff9e9" fillOpacity=".8" fontSize="2.2" fontWeight="bold" textAnchor="middle">{lines.filter(x=>x>0&&x<100&&x%10===0).map(x=><g key={x}><text x={x} y="6">{Math.min(x,100-x)}</text><text x={x} y={FIELD_WIDTH-4} transform={'rotate(180 '+x+' '+(FIELD_WIDTH-4)+')'}>{Math.min(x,100-x)}</text></g>)}</g>
  <g fill="none" stroke="#ffdc69" strokeWidth=".45"><path d={'M-9 '+(FIELD_WIDTH/2-3.1)+'v6.2 M-9 '+FIELD_WIDTH/2+'h-1 M109 '+(FIELD_WIDTH/2-3.1)+'v6.2 M109 '+FIELD_WIDTH/2+'h1'}/></g>
 </>;
}
/** Step 97: route overlay colours and widths, shared with the Phaser field. */
export const ROUTE_STYLE={path:{color:'#9be8ff',width:.24,opacity:.62},flight:{color:'#ffda49',width:.2,opacity:.85,dash:.6,gap:.4}} as const;
const pts=(l:{x:number;y:number}[])=>l.map(p=>`${+p.x.toFixed(2)},${+p.y.toFixed(2)}`).join(' ');
function RoutesSvg({routes}:{routes:NonNullable<FieldScene['routes']>}){
 const {path,flight}=ROUTE_STYLE;
 return <g className="endzone-routes" data-routes={routes.paths.length+routes.flights.length}>
  {routes.paths.map(r=><polyline key={r.id} data-route={r.id} points={pts(r.points)} fill="none" stroke={path.color} strokeWidth={path.width} strokeOpacity={path.opacity} strokeLinecap="round" strokeLinejoin="round"/>)}
  {routes.flights.map((l,i)=><polyline key={i} data-flight={i} points={pts(l)} fill="none" stroke={flight.color} strokeWidth={flight.width} strokeOpacity={flight.opacity} strokeDasharray={`${flight.dash} ${flight.gap}`} strokeLinecap="round"/>)}
 </g>;
}
/** The SVG renderer: draws a scene description. */
export function FieldSvg({scene,label}:{scene:FieldScene;label:string}){
 const {left,length,top,height}=scene.camera,b=scene.ball;
 const viewBox=[left,top,length,height].join(' ');
 return <svg className="endzone-field" role="img" aria-label={label} viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
  <FieldBackdrop sponsors={scene.sponsors} endZones={scene.endZones}/>
  <line x1={scene.lineOfScrimmage} x2={scene.lineOfScrimmage} y1="0" y2={FIELD_WIDTH} stroke="#4dd9ff" strokeWidth=".3" strokeDasharray="1 .6"/>
  <line x1={scene.lineToGain} x2={scene.lineToGain} y1="0" y2={FIELD_WIDTH} stroke="#ffda49" strokeWidth=".35"/>
  <rect x="0" y="0" width="100" height={FIELD_WIDTH} fill="none" stroke="#e8f9e8" strokeWidth=".28"/>
  {scene.routes&&<RoutesSvg routes={scene.routes}/>}
  {scene.athletes.map(a=><AthleteSvg key={a.id} a={a}/>)}
  {/* Position labels above every body, so no one covers them. */}
  <g>{scene.athletes.map(a=><Label key={a.id} a={a}/>)}</g>
  {b.shadow&&<ellipse cx={b.shadow.x} cy={b.shadow.y} rx={b.shadow.rx} ry={b.shadow.ry} fill="#102b1d" opacity={b.shadow.opacity}/>}
  {b.glyph&&<g transform={`translate(${b.glyph.x} ${b.glyph.y})`}><FootballGlyph scale={b.glyph.scale} flight={b.glyph.flight}/></g>}
  {b.loose&&<g><circle cx={b.loose.x} cy={b.loose.y} r={b.loose.r} fill="none" stroke="#ffcc55" strokeWidth=".24" strokeDasharray=".5 .3"/><text x={b.loose.x} y={b.loose.y-1.8} fontSize="1.1" fontWeight="bold" textAnchor="middle" fill="#fff2b3" stroke="#183128" strokeWidth=".14" paintOrder="stroke">!</text></g>}
 </svg>;
}
const PhaserField=lazy(()=>import('./phaser/PhaserField'));
export function Field({frame,match,full,label,followKey,sponsors,routes,uniforms,close}:FieldLook&{frame:PresentationFrame;match:Match;full:boolean;label:string;followKey?:string;sponsors?:Partial<Record<Team,ManufacturerId|null>>;routes?:RouteOverlay}){
 const [renderer]=useState(chosenRenderer);
 const scene=describeField(frame,match,full,followKey,sponsors,routes,{uniforms,close});
 if(renderer==='phaser')return <Suspense fallback={<FieldSvg scene={scene} label={label}/>}><PhaserField scene={scene} label={label}/></Suspense>;
 return <FieldSvg scene={scene} label={label}/>;
}

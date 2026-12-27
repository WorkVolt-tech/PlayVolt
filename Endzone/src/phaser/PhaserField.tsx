/**
 * Step 95: React host for the Phaser field. Phaser draws the canvas; a hidden SVG probe mirrors each athlete's
 * position and the two marker lines in the DOM (the same `data-athlete` / line attributes as the SVG field), so
 * browser tests and assistive tech read the same facts whichever renderer is active.
 */
import React,{useEffect,useRef} from 'react';
import type {FieldScene} from '../fieldScene';
import {FIELD_WIDTH} from '../../shared/simulation';
import {startFieldGame} from './FieldGame';

export default function PhaserField({scene,label}:{scene:FieldScene;label:string}){
 const host=useRef<HTMLDivElement>(null);
 const game=useRef<ReturnType<typeof startFieldGame>|null>(null);
 useEffect(()=>{
  if(!host.current)return;
  const g=startFieldGame(host.current);game.current=g;
  return ()=>{g.destroy();game.current=null;};
 },[]);
 useEffect(()=>{const g=game.current;if(g)g.scene.show(scene,g.dpr);});
 return <div className="endzone-field endzone-field-phaser" role="img" aria-label={label} data-renderer="phaser" ref={host}>
  <svg className="endzone-field-probe" aria-hidden="true" focusable="false" data-routes={scene.routes?scene.routes.paths.length+scene.routes.flights.length:undefined}>
   <line x1={scene.lineOfScrimmage} x2={scene.lineOfScrimmage} y1="0" y2={FIELD_WIDTH} stroke="#4dd9ff"/>
   <line x1={scene.lineToGain} x2={scene.lineToGain} y1="0" y2={FIELD_WIDTH} stroke="#ffda49"/>
   {scene.athletes.map(a=><g key={a.id} data-athlete={a.id} data-carrier-dive={a.kind==='carrier-dive'?(a.land?'land':'launch'):undefined} data-qb-motion={a.kind==='upright'?a.qbStage:undefined} transform={`translate(${a.x} ${a.y})`}/>)}
  </svg>
 </div>;
}

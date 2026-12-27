import {describe,expect,it} from 'vitest';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {simulatePlay} from '../shared/specialTeams';
import {createMatch} from '../shared/football';
import {openingDown} from '../shared/realism';
import {routeTeam,routeTrails,ROUTE_ROLES} from './routeOverlay';
import {samplePresentationFrame,sampleFrame} from './playback';
import {Field} from './Field';

const m=openingDown();
const pass=()=>{for(let s=1;s<60;s++){const r=simulatePlay(m,'short-pass','zone',s,{alignmentSeed:s});if(r.events.some(e=>e.kind==='catch'))return r;}throw new Error('no completed pass');};

describe('route overlay (Step 97)',()=>{
 it('draws the offense\'s QB, backs, receivers and tight ends — never linemen or the defense',()=>{
  const r=pass(),last=r.frames.at(-1)!.tick,o=routeTrails(r.frames,last)!;
  const team=routeTeam(r.frames[0])!;
  const ids=new Set(r.frames[0].players.filter(p=>p.team===team&&ROUTE_ROLES.has(p.role)).map(p=>p.id));
  expect(o.paths.length).toBeGreaterThanOrEqual(4);
  for(const p of o.paths){expect(ids.has(p.id)).toBe(true);expect(p.team).toBe(team);}
 });
 it('each path runs from the snap spot to where the player is on screen',()=>{
  const r=pass(),t=12.5,o=routeTrails(r.frames,t)!,now=sampleFrame(r.frames,t);
  for(const p of o.paths){
   const start=r.frames[0].players.find(q=>q.id===p.id)!,here=now.players.find(q=>q.id===p.id)!;
   expect([p.points[0].x,p.points[0].y]).toEqual([start.x,start.y]);
   expect(Math.hypot(p.points.at(-1)!.x-here.x,p.points.at(-1)!.y-here.y)).toBeLessThan(.26);
  }
 });
 it('grows with the replay and shows nothing before the snap',()=>{
  const r=pass();
  expect(routeTrails(r.frames,-1)).toBeUndefined();
  const len=(t:number)=>routeTrails(r.frames,t)!.paths.reduce((a,p)=>a+p.points.length,0);
  expect(len(6)).toBeLessThan(len(14));
 });
 it('marks the pass in flight, and nothing in the air on a run',()=>{
  const r=pass(),throwAt=r.events.find(e=>e.kind==='throw')!.tick,catchAt=r.events.find(e=>e.kind==='catch')!.tick;
  expect(routeTrails(r.frames,throwAt-1)!.flights).toHaveLength(0);
  expect(routeTrails(r.frames,catchAt)!.flights).toHaveLength(1);
  const run=simulatePlay(m,'inside-run','zone',3,{alignmentSeed:3});
  expect(routeTrails(run.frames,run.frames.at(-1)!.tick)!.flights).toHaveLength(0);
 });
 it('a kickoff has no offense to trace, only the kick in the air',()=>{
  const ko={...createMatch(),phase:'kickoff' as const},r=simulatePlay(ko,'kickoff','zone',5);
  const o=routeTrails(r.frames,r.frames.at(-1)!.tick)!;
  expect(routeTeam(r.frames[0])).toBeNull();expect(o.paths).toHaveLength(0);expect(o.flights.length).toBeGreaterThan(0);
 });
 it('the SVG field draws the overlay only when asked, under the athletes',()=>{
  const r=pass(),t=r.events.find(e=>e.kind==='catch')!.tick,frame=samplePresentationFrame(r.frames,t,r.events);
  const without=renderToStaticMarkup(React.createElement(Field,{frame,match:m,full:false,label:'F'}));
  const html=renderToStaticMarkup(React.createElement(Field,{frame,match:m,full:false,label:'F',routes:routeTrails(r.frames,t)}));
  expect(without).not.toContain('endzone-routes');
  expect(html.match(/data-route=/g)!.length).toBeGreaterThanOrEqual(4);expect(html).toContain('data-flight="0"');
  expect(html.indexOf('endzone-routes')).toBeLessThan(html.indexOf('data-athlete'));
  expect(html.replace(/<g class="endzone-routes".*?<\/g>/,'')).toBe(without);
 });
});

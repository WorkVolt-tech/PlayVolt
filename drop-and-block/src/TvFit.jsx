import React,{useLayoutEffect,useRef} from 'react';

// Fit each TV pane to its available height, including changes in game mode,
// player count, replay events, fonts, and TV viewport size. Never upscale.
export function tvFitScale(available,natural){
 return available>0&&natural>0?Math.min(1,available/natural):1;
}
export function TvFit({children}){
 const viewport=useRef(null),body=useRef(null);
 useLayoutEffect(()=>{
  const outer=viewport.current,inner=body.current;
  if(!outer||!inner)return;
  const measure=()=>{
   const landscape=window.matchMedia('(orientation:landscape) and (min-width:600px)').matches;
   const scale=landscape?tvFitScale(outer.clientHeight,inner.offsetHeight):1;
   inner.style.setProperty('--tv-fit-scale',String(scale));
  };
  measure();
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
  observer?.observe(outer);observer?.observe(inner);
  window.addEventListener('resize',measure);
  return()=>{observer?.disconnect();window.removeEventListener('resize',measure);};
 },[children]);
 return <div ref={viewport} className="tv-fit-window"><div ref={body} className="tv-fit-body">{children}</div></div>;
}

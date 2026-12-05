import React,{useLayoutEffect,useRef} from 'react';

// Size only the board, never the entire interface. Keep buttons legible and
// let optional content scroll naturally on exceptionally short viewports.
export function boardWidthForViewport({availableHeight,availableWidth,columns,rows,chrome=38}){
 const fit=Math.floor(Math.max(0,availableHeight-chrome)*columns/Math.max(1,rows));
 return Math.min(availableWidth,Math.max(0,fit),720);
}
export function RoomBoardFit({game,children}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const root=ref.current;
  if(!root)return;
  let frame=0;
  const measure=()=>{
   const board=root.querySelector(':scope > .board-wrap');
   if(!board)return;
   const viewport=window.visualViewport;
   const bottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
   const style=getComputedStyle(root);
   const sideways=style.display==='grid';
   const items=Array.from(root.children).filter(el=>el!==board&&getComputedStyle(el).display!=='none');
   const used=sideways?0:items.reduce((sum,el)=>{
    const css=getComputedStyle(el);
    return sum+el.offsetHeight+(parseFloat(css.marginTop)||0)+(parseFloat(css.marginBottom)||0);
   },0);
   const gap=sideways?0:(parseFloat(style.rowGap)||0)*items.length;
   const availableHeight=bottom-Math.max(0,root.getBoundingClientRect().top)-used-gap-18;
   const firstTrack=parseFloat(style.gridTemplateColumns);
   const availableWidth=sideways&&Number.isFinite(firstTrack)?firstTrack:root.clientWidth;
   const chrome=game.status==='playing'?52:16;
   const fit=boardWidthForViewport({availableHeight,availableWidth,columns:game.width,rows:game.height,chrome});
   // Smallest usable board takes precedence over hiding controls on extreme
   // viewport heights. Normal phone sizes should fit without scrolling.
   const minWidth=Math.min(availableWidth,game.width*19);
   root.style.setProperty('--room-fit-board-width',Math.max(minWidth,fit)+'px');
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
  measure();
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  for(const child of root.children){if(!child.classList.contains('board-wrap'))observer?.observe(child);}
  const workspace=root.closest('.room-workspace');
  if(workspace)for(const child of workspace.children){if(child!==root.parentElement)observer?.observe(child);}
  window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
  return()=>{cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);};
 },[game.width,game.height,game.status,game.mode,children]);
 return <div ref={ref} className={'compact-play room-board-content'+(game.status!=='playing'?' result-board-content':'')}>{children}</div>;
}

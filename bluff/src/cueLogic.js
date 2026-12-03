// All pre-reveal cues depend exclusively on public phase and clock.
export const CUES={role:'drawer-open',clue1:'notification-ding',review:'confirm-unlock',clue2:'notification-ding',review2:'confirm-unlock',discussion:'drawer-open',vote:'notification-ding',guess:'drawer-open',reveal:'level-up'};
export function nextCue(previous,{round,phase,seconds,ready=true}){
 if(!phase||phase==='home'||phase==='lobby')return {state:null,cue:null};
 const key=String(round||'round')+':'+phase+(phase==='reveal'&&ready?':complete':'');
 const second=Number.isFinite(seconds)?Math.max(0,Math.ceil(seconds)):null;
 const state={key,second};
 if(!previous)return {state,cue:null}; // don't replay old sounds on reconnect
 if(previous.key!==key)return {state,cue:phase==='reveal'&&!ready?'drawer-open':CUES[phase]||null};
 if(second!==null&&second>=1&&second<=5&&previous.second!==null&&second<previous.second&&phase!=='reveal')return {state,cue:'tap-ui-tick'};
 // Keep a monotonic second watermark despite server-clock corrections.
 if(previous.second!==null&&second!==null)state.second=Math.min(second,previous.second);
 return {state,cue:null};
}
export function voteRows(players=[],results=[]){const rows=results.map(r=>({...r,player:players.find(p=>p.id===r.id)})).filter(r=>r.player).sort((a,b)=>(b.votes||0)-(a.votes||0));return {rows,max:Math.max(1,...rows.map(r=>r.votes||0)),imposters:rows.filter(r=>r.role==='imposter'),leaders:rows.filter(r=>r.points>0&&r.points===Math.max(...rows.map(x=>x.points||0)))};}

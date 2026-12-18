import React,{useEffect,useState} from 'react';
import {db} from './supabase.js';
import {outcomeLabel,modeLabels} from './replayModel.js';

const PAGE=20;
function dateLabel(iso) {
 if(!iso)return 'Unknown date';
 const d=new Date(iso);
 return Number.isFinite(d.getTime())?d.toLocaleString():'Unknown date';
}
// Saved history is results only. The TV can replay a match while its room
// exists; individual moves and boards are not retained after final departure.
export function ReplayHub({userId,onBack}) {
 const [offset,setOffset]=useState(0);
 const [listing,setListing]=useState(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{
  if(!userId){setLoading(false);return;}
  let alive=true;
  setLoading(true);setError('');
  db.rpc('drop_block_match_history',{p_action:'list',p_code:'',p_match:1,p_offset:offset})
   .then(({data,error:e})=>{if(!alive)return;if(e)throw e;setListing(data);})
   .catch(e=>{if(alive){setError(e.message);setListing(null);}})
   .finally(()=>{if(alive)setLoading(false);});
  return ()=>{alive=false;};
 },[userId,offset]);
 return <section className="panel replay-hub">
  <div className="replay-header">
   <div><div className="section-eyebrow">PLAYVOLT · DROP &amp; BLOCK</div>
     <h2>Match History</h2>
     <p className="sub">Completed online match results.</p>
   </div>
   <div className="replay-header-actions">
     <button className="btn ghost" onClick={onBack}>← Back to game</button>
   </div>
  </div>
  {error&&<div className="notification" role="alert">{error}</div>}
  {loading&&<div className="replay-loading" role="status">Loading your saved matches…</div>}
  {!loading&&!error&&<>
   <div className="replay-list-caption">{listing?.total||0} completed match{listing?.total===1?'':'es'}</div>
   {(listing?.matches||[]).length
    ? <div className="replay-list">{listing.matches.map(m=><div key={(m.roomId||m.code)+'-'+m.matchNumber} className="replay-match-row">
      <div className="replay-match-icon"><span>{m.outcome==='win'?'🏆':'•'}</span></div>
      <div className="replay-match-main">
       <strong>{modeLabels[m.mode]||m.mode} · Match {m.matchNumber}</strong>
       <small>{dateLabel(m.finishedAt)}</small>
       <small>{m.playerCount} players{m.score!=null?' · Score: '+m.score:''}</small>
      </div>
      <span className={'replay-outcome '+m.outcome}>{outcomeLabel(m.outcome)}</span>
     </div>)}</div>
    : <div className="replay-empty">
       <strong>No completed matches yet</strong>
       <p>Completed online match results appear here. Local games and No Contest matches do not count.</p>
      </div>}
   <div className="replay-pagination">
    <button className="btn ghost" disabled={offset===0} onClick={()=>setOffset(Math.max(0,offset-PAGE))}>← Previous</button>
    <span>Showing {listing?.total?offset+1:0}–{Math.min(offset+PAGE,listing?.total||0)} of {listing?.total||0}</span>
    <button className="btn ghost" disabled={!listing?.hasMore} onClick={()=>setOffset(offset+PAGE)}>Next →</button>
   </div>
  </>}
 </section>;
}

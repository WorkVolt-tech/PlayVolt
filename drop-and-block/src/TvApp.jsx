import React, { useEffect, useState } from 'react';
import { db } from './supabase.js';
import {stampRoom} from './roomTiming.js';
import { TvMatch } from './TvMatch.jsx';
import {useArcadeSound,SoundToggle} from './ArcadeSounds.jsx';
import { TvFit } from './TvFit.jsx';
import { buildJoinUrl } from './tvLink.js';
import {AvatarBadge,ChipDisc} from './looks.jsx';
import {TvReplayScreen} from './TvReplayScreen.jsx';
import {watchRoomPulse,reconcileRoom,createRefreshCoordinator} from './roomRealtime.js';

const modeNames = { speed: 'SPEED ROUND', classic: 'CLASSIC', territory: 'TERRITORY', elimination: 'ELIMINATION', collapse: 'BOTTOM DROP', chaos: 'CHAOS', gravity: 'GRAVITY SHIFT', power: 'POWER-UP ARCADE', team: 'TEAM BATTLE' };
const icons = ['', '◆', '●', '▲', '■', '★', '⬡', '✦', '✳', '⬢'];

export function TvApp({link,onChangeRoom}) {
  const [game, setGame] = useState(null);
  const [error, setError] = useState(link ? '' : 'Open TV Display from a Drop & Block room to get a secure screen link.');
  const [lastUpdated, setLastUpdated] = useState(0);
  const [transport,setTransport] = useState('connecting');
  const [replay,setReplay]=useState(null);
  const [replayError,setReplayError]=useState('');
  const sound=useArcadeSound();

  // The display is read-only: room broadcasts only invalidate the board.
  // All state still comes through the bearer-token TV RPC, never the socket.
  useEffect(() => {
    if (!link) return undefined;
    let active=true,live=false,lastAttempt=0,controller=null;
    const refresh=async()=>{
      if(!active)return;
      lastAttempt=Date.now();
      const request=new AbortController();
      controller=request;
      const deadline=window.setTimeout(()=>request.abort(),6000);
      try{
        const started=performance.now();
        const {data,error:rpcError}=await db.rpc('drop_block_tv_state',{
          p_code:link.code,p_token:link.token
        }).abortSignal(request.signal);
        if(rpcError)throw rpcError;
        if(active){
          const snapshot=stampRoom(data,started);
          setGame(current=>reconcileRoom(current,snapshot));
          setError('');
          setLastUpdated(Date.now());
        }
      }catch(e){
        if(active){
          const message=e.message||'Connection lost. Reconnecting…';
          if(/display link is unavailable or expired|invalid TV display link/i.test(message)){setGame(null);setLastUpdated(0);}
          setError(message);
        }
      }finally{
        window.clearTimeout(deadline);
        if(controller===request)controller=null;
      }
    };
    const gate=createRefreshCoordinator(refresh,{delay:110});
    const stop=watchRoomPulse(db,link.token,gate.request,status=>{
      if(!active)return;
      live=status==='SUBSCRIBED';
      setTransport(live?'live':'fallback');
      if(live)gate.request();
    });
    const timer=window.setInterval(()=>{
      const fallbackMs=live?6000:3500;
      if(!document.hidden&&Date.now()-lastAttempt>=fallbackMs)gate.request();
    },1000);
    const onFocus=()=>{if(!document.hidden)gate.request();};
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onFocus);
    window.addEventListener('online',onFocus);
    gate.request();
    return ()=>{
      active=false;controller?.abort();stop();gate.dispose();window.clearInterval(timer);
      window.removeEventListener('focus',onFocus);
      document.removeEventListener('visibilitychange',onFocus);
      window.removeEventListener('online',onFocus);
    };
  },[link?.code,link?.token]);

  const replaySession=game?.status!=='playing'&&game?.tvReplay?.active
    ? game.tvReplay.startedAt : null;
  useEffect(()=>{
    if(!link||!replaySession){setReplay(null);setReplayError('');return undefined;}
    let alive=true,fetching=false;
    setReplay(null);setReplayError('');
    const fetchReplay=async()=>{
      if(!alive||fetching)return;
      fetching=true;
      try{
        const {data,error:e}=await db.rpc('drop_block_tv_replay_state',{
          p_code:link.code,p_token:link.token
        });
        if(e)throw e;
        if(!alive)return;
        if(data?.active&&data.startedAt===replaySession){
          setReplay(data);setReplayError('');
          window.clearInterval(timer);
        }else setReplayError('The selected replay is not available yet.');
      }catch(e){
        if(alive)setReplayError(e.message||'Reconnecting to the TV replay…');
      }finally{fetching=false;}
    };
    const timer=window.setInterval(fetchReplay,5000);
    const onFocus=()=>{if(!document.hidden)void fetchReplay();};
    void fetchReplay();
    window.addEventListener('focus',onFocus);
    return ()=>{alive=false;window.clearInterval(timer);window.removeEventListener('focus',onFocus);};
  },[link?.code,link?.token,replaySession]);
  const showReplay=Boolean(replaySession);
  const replayReady=showReplay&&replay?.active&&replay.startedAt===replaySession;
  const joinUrl = link ? buildJoinUrl(window.location, link.code) : null;
  const lobby=game?.status==='lobby'&&!showReplay;
  const dimensions=showReplay&&replayReady?replay:game;
  const boardRatio=dimensions?.width&&dimensions?.height?dimensions.width/dimensions.height:7/6;
  // Departed players stay visible during a match (marked LEFT) but not in the lobby.
  const tvPlayers=(game?.players||[]).filter(p=>!(lobby&&p.left));
  const inMatch=!!game&&!lobby&&!showReplay&&game.status!=='cancelled';
  return <div className={'tv-shell tv-one-screen'+(lobby?' tv-lobby':'')+(showReplay?' tv-show-replay':'')} style={{'--tv-board-max':'calc((100vh - 235px) * '+boardRatio.toFixed(3)+')'}}>
    <header className="tv-topbar">
      <span className="tv-logo">DROP <em>&</em> BLOCK <small>BY PLAYVOLT</small></span>
      <div className="tv-topbar-status">
        <span className={'tv-connection'+(error?' is-away':' is-live')} role="status">
          {error?(!link?'◌ Link required':/display link is unavailable or expired|invalid TV display link/i.test(error)?'◌ Room expired · Change room':'◌ Reconnecting'):!lastUpdated?'◌ Connecting':transport==='live'?'● Instant updates':'◌ Auto-refresh'}
        </span>
        <SoundToggle enabled={sound.enabled} onToggle={sound.toggle}/>
        <button type="button" className="btn ghost tv-change-room" onClick={onChangeRoom}>Change room</button>
      </div>
    </header>
    <main className="tv-layout">
      <section className="tv-stage">
        {!inMatch&&<div className="tv-mode-label">{showReplay
           ? 'TV PARTY REPLAY · MATCH '+(game.tvReplay.matchNumber||1)
           : game ? (modeNames[game.mode] || 'MULTIPLAYER') + ' · MATCH ' + (game.matchNumber || 1) : 'CONNECTING TO YOUR GAME'}</div>}
        <TvFit>{game ? <>
          {showReplay
            ? replayReady
               ? <TvReplayScreen key={replaySession} detail={replay}/>
               : <div className="tv-waiting" role="status">{replayError
                  ? 'Replay connection interrupted · Retrying automatically…'
                  : 'Loading '+(game.tvReplay.mode==='highlights'?'party highlights':'full match replay')+'…'}</div>
            : game.status==='cancelled'&&game.endReason==='closed_lobby'
            ? <div className="tv-closed-state">This room was closed by the host.</div>
            : lobby ? <div className="tv-lobby-ready">
                <span>ROOM {game.code}</span>
                <strong>CONNECT {game.winLength===3?3:4} {game.mode==='territory'?'TO SCORE':'TO WIN'}</strong>
                <p>{game.players.filter(p=>!p.left).length} / {game.maxPlayers} players</p>
              </div>
            : <TvMatch game={game} soundEnabled={sound.enabled}/>}
          {replayError&&showReplay&&<div className="tv-error" role="status">{replayError}</div>}
          {!showReplay&&game.status === 'lobby' && <div className="tv-waiting">{game.matchNumber > 1 ? 'Rematch lobby · Players getting ready' : 'Waiting for the host to start'}</div>}
        </> : <div className="tv-waiting">Waiting for your room's board…</div>}
        {error && <p className="tv-error" role="status">{error}</p>}</TvFit>
      </section>
      <aside className={'tv-sidebar'+(inMatch?' tv-sidebar-match':'')}><TvFit>
        {inMatch
          ? <div className="tv-join-compact"><span>ROOM</span><strong>{link?.code||'------'}</strong></div>
          : <>
            <span className="tv-side-label">JOIN FROM YOUR PHONE</span>
            <div className="tv-room-code">{link?.code || '------'}</div>
            {game?.status==='cancelled'
              ? <p>This room is not accepting moves or new players. {game.endReason==='stalled_no_contest'?'The host may start a rematch.':'The room is closed.'}</p>
              : <p>Open Drop &amp; Block on your phone and enter this room code.</p>}
            {joinUrl && <a className="tv-join-address" href={joinUrl}>{new URL(joinUrl).host}</a>}
            <div className="tv-divider" />
          </>}
        <h2>PLAYERS</h2>
        {tvPlayers.length ? <div className="tv-player-list">{tvPlayers.map(p =>
          <div key={p.seat} className={'tv-player tv-seat-' + p.seat + (p.eliminated?' tv-eliminated':'') + (p.seat === game.turnSeat&&!p.left?' tv-current':'')}>
            <AvatarBadge id={p.avatarStyle||'sentinel'} small/><ChipDisc seat={p.seat} style={p.chipStyle||'round'} compact/>
            <span className="tv-player-name">{p.name}
              {p.online!==undefined&&<small className={'player-presence '+(p.online?'online':'away')}>{p.left?'Left room':p.online?'● Online':'○ Away'}{p.timedOutTurns?' · '+p.timedOutTurns+' missed':''}</small>}
            </span>
            {!lobby&&game.mode==='power'&&game.power?.energy&&<span className="tv-player-metric">{game.power.energy[p.seat-1]??0}<small> EP</small></span>}
            <strong>{p.left?'LEFT':p.eliminated?'OUT':game.mode==='speed'
              ? game.status==='finished'?(p.seat===game.winnerSeat?'WINNER':'FINISHED')
                :game.speedPlayedSeats?.includes(p.seat)
                 ? '#'+(game.speedOrder?.find(row=>row.seat===p.seat)?.place||'?')+' DROPPED'
                 : '⚡ READY'
              :game.mode==='team'?(p.seat%2===1?'GOLD':'BLUE'):game.mode==='territory'?p.score+' pts':game.mode==='chaos'?'⬢'+(p.chaosBlockUsed?'0':'1')+' ✹'+(p.chaosBlastUsed?'0':'1'):p.seat===game.turnSeat&&!p.left?'PLAYING':''}</strong>
          </div>
        )}</div> : <p className="tv-empty">Players will appear here when they join.</p>}
        <div className="tv-status">{showReplay?'★ TV PARTY REPLAY':game?.status==='playing'?'● MATCH LIVE':game?.status==='finished'?'✓ MATCH FINISHED':game?.status==='cancelled'?(game.endReason==='stalled_no_contest'?'⊘ NO CONTEST':'⊘ ROOM CLOSED'):'◌ WAITING IN LOBBY'}</div>
        {!inMatch&&<span className="tv-footer-note">Read-only TV view · All moves stay on players’ phones</span>}
      </TvFit></aside>
    </main>
  </div>;
}

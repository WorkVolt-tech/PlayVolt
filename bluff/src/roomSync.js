import {useEffect,useRef,useState} from 'react';
import {getSupabase} from './accountAuth.js';
import {validTopic,refreshDelay,createRefreshLoop} from './syncLogic.js';
// Public opaque topic; data always comes from the authenticated seat or TV RPC.
// Never trust payloads or use a broadcast to mutate local game state.
export function useRoomSignals(topic,onState,onChat){
 const callbacks=useRef({onState,onChat});callbacks.current={onState,onChat};
 const [live,setLive]=useState(false);
 useEffect(()=>{setLive(false);if(!validTopic(topic))return;let stopped=false,client,channel;
  (async()=>{try{client=await getSupabase();if(stopped)return;
   channel=client.channel(topic,{config:{private:false}}).on('broadcast',{event:'state'},()=>{if(!stopped)callbacks.current.onState?.()}).on('broadcast',{event:'chat'},()=>{if(!stopped)callbacks.current.onChat?.()}).subscribe(status=>{if(stopped)return;setLive(status==='SUBSCRIBED');if(status==='SUBSCRIBED'){callbacks.current.onState?.();callbacks.current.onChat?.()}});
  }catch{if(!stopped)setLive(false)}})();
  return()=>{stopped=true;if(client&&channel)client.removeChannel(channel).catch(()=>{})};
 },[topic]);return live;
}
export function useRefresh({enabled,identity,read,connected=false,deadline=null,deadlineKey=null,pendingPeek=false,visibleOnly=true,onFailure}){
 const latest=useRef(null),loop=useRef(null),failures=useRef(0);
 latest.current={read,connected,deadline,pendingPeek,visibleOnly,onFailure};
 useEffect(()=>{if(!enabled)return;failures.current=0;
  const l=createRefreshLoop({read:async()=>{await latest.current.read();failures.current=0},delay:()=>refreshDelay({...latest.current,failures:failures.current}),allowed:()=>navigator.onLine!==false&&(!latest.current.visibleOnly||!document.hidden),onFailure:e=>{failures.current++;latest.current.onFailure?.(e)}});
  loop.current=l;const wake=()=>l.hint();l.start();window.addEventListener('online',wake);window.addEventListener('pageshow',wake);document.addEventListener('visibilitychange',wake);
  return()=>{l.stop();loop.current=null;window.removeEventListener('online',wake);window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',wake)};
 },[enabled,identity]);
 useEffect(()=>{loop.current?.hint()},[deadlineKey,connected,pendingPeek]);
 return ()=>loop.current?.hint();
}

import React,{useCallback,useState} from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { TvApp } from './TvApp.jsx';
import {TvPairPage} from './TvPairPage.jsx';
import {isTvPage,readTvLink,buildTvDisplayUrl} from './tvLink.js';
import {VersionAlert} from './VersionAlert.jsx';
import './styles.css';
import './tvChips.css';

// Match Pin & Spin: keep the TV application mounted during pairing.
// Updating the address preserves refresh/relaunch without reloading assets.
function TvSession(){
 const [link,setLink]=useState(()=>readTvLink(window.location));
 const paired=useCallback(next=>{
  const url=buildTvDisplayUrl({origin:window.location.origin,pathname:'/'},next.code,next.token);
  const valid=readTvLink(new URL(url));
  if(!valid)return;
  history.replaceState(null,'',url);
  setLink(valid);
 },[]);
 const changeRoom=useCallback(()=>{
  history.replaceState(null,'','/?tv-connect=1');
  setLink(null);
 },[]);
 return <>{link?<TvApp key={link.code+link.token} link={link} onChangeRoom={changeRoom}/>:<TvPairPage onPaired={paired}/>}<VersionAlert autoUpdate/></>;
}
const isTV=new URLSearchParams(window.location.search).has('tv-connect')||/^\/tv\/?$/i.test(window.location.pathname)||isTvPage(window.location);
createRoot(document.getElementById('root')).render(<React.StrictMode>{isTV?<TvSession/>:<App/>}</React.StrictMode>);

// Optional installation; same guest/account flow, no TV prompt and no forced signup.
import {isTvPage} from './tv/tvLogic.js';
let pending=null,installedEvent=false,initialized=false;
const listeners=new Set();
const emit=()=>listeners.forEach(fn=>fn());
export const standalone=()=>typeof window!=='undefined'&&(installedEvent||!!window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true);
export const isIos=()=>typeof navigator!=='undefined'&&(/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
export const canInstall=()=>!!pending;
export function onInstallChange(fn){listeners.add(fn);return()=>listeners.delete(fn)}
export async function requestInstall(){
 if(!pending)return false;
 const prompt=pending;pending=null;emit();
 try{await prompt.prompt();const choice=await prompt.userChoice;return choice?.outcome==='accepted';}catch{return false;}
}
export function initPwa(){
 if(initialized||typeof window==='undefined'||isTvPage())return;
 initialized=true;
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pending=e;emit()});
 window.addEventListener('appinstalled',()=>{installedEvent=true;pending=null;emit()});
 const mq=window.matchMedia?.('(display-mode: standalone)');mq?.addEventListener?.('change',emit);
 if('serviceWorker' in navigator&&import.meta.env.PROD){
  const register=()=>navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(e=>console.warn('Bluff service worker:',e.message));
  if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
 }
}

import React,{useSyncExternalStore} from 'react';
import {getLanguage,setLanguage,subscribeLanguage} from './i18n.js';
export const useLanguage=()=>useSyncExternalStore(subscribeLanguage,getLanguage,getLanguage);
export default function LanguagePicker(){const language=useLanguage();return <div className="language-picker" role="group" aria-label={language==='fr'?'Langue de l’interface':'Interface language'}>{['en','fr'].map(l=><button type="button" key={l} className={language===l?'selected':''} aria-pressed={language===l} aria-label={l==='en'?'English':'Français'} lang={l} onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div>}

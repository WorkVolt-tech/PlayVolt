import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { TvApp } from './tv/TvApp.jsx';
import { isTvLink } from './tv/tvLink.js';
import { VersionAlert } from './components/VersionAlert.jsx';
import './pwa.js';
import '../styles.css';
import './polish.css';
import './rally/rally.css';

// "?tv=ROOM#token" opens the shared big-screen display; anything else is the phone game.
const tv = isTvLink();
const voicePreview = (__VOICE_PREVIEW__ || import.meta.env.DEV)
  && new URLSearchParams(location.search).has('voice-preview');
const VoicePreview = voicePreview ? React.lazy(() => import('./voice/VoicePreview.jsx').then(
  ({ VoicePreview }) => ({ default: VoicePreview }),
)) : null;

createRoot(document.getElementById('root')).render(
  <React.StrictMode>{tv ? <><TvApp /><VersionAlert autoUpdate /></> : VoicePreview ? <React.Suspense fallback={null}><VoicePreview /></React.Suspense> : <App />}</React.StrictMode>
);

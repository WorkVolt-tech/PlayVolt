import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { TvApp } from './TvApp.jsx';
import {TvPairPage} from './TvPairPage.jsx';
import { isTvPage, readTvLink } from './tvLink.js';
import './styles.css';
createRoot(document.getElementById('root')).render(<React.StrictMode>{new URLSearchParams(window.location.search).has('tv-connect') || /^\/tv\/?$/i.test(window.location.pathname) || (isTvPage(window.location) && !readTvLink(window.location)) ? <TvPairPage/> : isTvPage(window.location) ? <TvApp/> : <App/>}</React.StrictMode>);

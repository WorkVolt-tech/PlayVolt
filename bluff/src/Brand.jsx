import {t} from './i18n.js';
import React from 'react';
// Both files are the owner's original uploaded assets in public/.
// Absolute paths match Bluff's dedicated Cloudflare Pages root.
export function BluffLogo({className=''}){return <img className={'bluff-logo '+className} src="/bluff-logo.webp" alt="Bluff" decoding="async"/>}
export function BluffIcon({className=''}){return <img className={'bluff-app-icon '+className} src="/bluff-icon.png" alt="" width="32" height="32" decoding="async"/>}
export function BluffHero({subtitle}){return <section className="hero branded-hero"><h1 className="brand-heading"><BluffLogo/></h1><p>{t("TRUST NO ONE.")}</p><small>{subtitle}</small></section>}

import React from 'react';
import {t} from '../i18n.js';
import {DOWNLOADER_CODE,tvDownloadPath} from './tvLogic.js';

export default function TvSetupGuide(){
 const host=location.host,download=tvDownloadPath(host);
 return <div className="bluff-tv-guide">
  <section>
   <h3>{t('Download for Fire TV / Android TV')}</h3>
   <p>{t('Install the free Bluff TV display app using Downloader:')}</p>
   <div className="bluff-downloader-code"><span>{t('Downloader code')}</span><strong>{DOWNLOADER_CODE}</strong></div>
   <ol>
    <li>{t('On Fire TV, open Settings → My Fire TV → About. Select your device name seven times to enable Developer Options.')}</li>
    <li>{t('Install Downloader from the Amazon Appstore.')}</li>
    <li>{t('Under Developer Options → Install unknown apps, allow Downloader.')}</li>
    <li>{t('Enter the Downloader code above, press Go, then Install.')}</li>
    <li>{t('Open Bluff TV. Enter its separate six-character pairing code in Show on TV on your phone.')}</li>
   </ol>
   <p>{t('Android TV / Google TV: allow Downloader to install unknown apps in device settings.')}</p>
   <p>{t('Direct APK download:')} <a href={download}>{host}{download}</a></p>
   <small>{t('Requires Android-based Fire OS or Android TV. Vega OS is not supported.')}</small>
  </section>
  <section>
   <h3>{t('📺 TV browser or laptop')}</h3>
   <p>{t('Open this address in the TV browser or on a laptop connected to the TV:')}</p>
   <a href="/tv" target="_blank" rel="noopener noreferrer">{host}/tv</a>
   <p>{t('Press Start sound & full screen once with the remote.')}</p>
  </section>
  <section>
   <h3>{t('📱 Connect your room')}</h3>
   <p>{t('Create a room on your phone, tap Show on TV and enter the code shown on the television. Players keep playing on their phones. Several TVs can show the same room.')}</p>
  </section>
 </div>
}

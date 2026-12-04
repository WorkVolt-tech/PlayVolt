# Bluff TV — Android / Fire TV
Dedicated landscape WebView shell for the live HTTPS `/tv` route. Phones still host and play; the TV is a read-only public screen. No player credentials or database secrets bundled. Uses the existing expiring six-character pairing code, QR and EN/FR preference. The website remains the source of game updates. Remote left/right cycles focus, OK activates, up/down scrolls, Back exits. A native bilingual retry screen handles main-page network errors.
 
Package: `ca.chezmaxo.bluff.tv`. Android min API 22; a modern compatible system WebView is required by the React site. Android-based Fire OS devices only (not Vega OS). No store submission. APK is debug-signed for sideload testing; reinstall may be needed if a later APK uses another key.

Test download: https://github.com/WorkVolt-tech/PlayVolt/releases/download/bluff-tv-preview/BluffTV.apk
Approved main build: https://github.com/WorkVolt-tech/PlayVolt/releases/download/bluff-tv/BluffTV.apk

On a compatible Fire TV, install Downloader, enable Install unknown apps for Downloader, and enter the appropriate APK URL. Open Bluff TV, create a room on a phone, select Show on TV and enter the six-character code. Other phones join using the room code or QR. Existing website rules and database permissions apply unchanged. A real Firestick install and remote/pairing test is required before declaring device compatibility verified.

The GitHub workflow generates icons and a banner from the approved Bluff logo, builds with Java 17/Gradle 8.9/Android SDK 34, verifies package ID and APK signature, and publishes an APK and SHA-256 checksum. No permanent signing key is committed.

## Pin & Spin-style setup
Downloader code provided by the owner: **1009970** (installation code, not the separate TV pairing code). The phone's Show on TV menu includes the installation guide and direct APK download; it can be opened before creating a room. /app points to the approved main installer; /app-preview points to the preview installer. The APK opens /?tv=pair directly and also permits the short /tv route, which redirects there. Browser users get a one-click sound/fullscreen control; native TV skips it. Native playback respects the saved mute preference. No backend or pairing-length changes. The previous installer could block the short-address redirect, so existing installations should be replaced with the corrected APK. Owner-provided Downloader code target has not been independently verified.

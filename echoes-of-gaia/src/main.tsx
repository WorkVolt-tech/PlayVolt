import { useState } from 'react'; import { createRoot } from 'react-dom/client';
import { BRAND } from './config/brand.ts'; import { store, type Active } from './client/storage.ts'; import { watch } from './client/update.ts'; import { account } from './client/account.ts'; import { Home, SERVER } from './ui/Home.tsx'; import { Play } from './ui/Play.tsx'; import { cleanCode } from './ui/logic.ts'; import './ui/style.css';
document.title = BRAND.title; account.start(); watch(import.meta.env.VITE_WILDREACH_TEST ? 1000 : undefined);
function App() {
  // A refresh returns to whatever this tab was doing.
  const [active, setActive] = useState<Active | null>(() => { const a = store.active(); return a?.kind === 'room' && !SERVER ? null : a; }), [run, setRun] = useState(0), invite = cleanCode(new URLSearchParams(location.search).get('room') ?? '');
  const play = (a: Active) => { store.setActive(a); setActive(a); setRun(n => n + 1); try { history.replaceState(null, '', a.kind === 'room' ? '?room=' + a.code : location.pathname); } catch { /* not allowed inside some embeds */ } };
  return active ? <Play key={run} active={active} exit={() => { setActive(null); try { history.replaceState(null, '', location.pathname); } catch { /* same */ } }} retry={() => { play(active); }} /> : <Home invite={invite.length === 4 ? invite : ''} play={play} />;
}
createRoot(document.getElementById('root')!).render(<App />);

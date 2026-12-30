import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { account, NO_LOGIN } from '../client/account.ts'; import { ACCOUNT, accountError } from './copy.ts';
export const useAccount = () => useSyncExternalStore(account.subscribe, account.now);
/** The line under the menu that says who is signed in. */
export function Who({ open }: { open: () => void }) { const a = useAccount(); return <button className="quiet who" onClick={open}>{a.state === 'in' ? <>Signed in as <b>{a.name}</b></> : a.state === 'checking' ? 'Checking your login' : ACCOUNT.open}</button>; }
/** Signing in, making an account and signing out. Playing never needs it. */
export function AccountPane({ back }: { back: () => void }) {
  const a = useAccount(), [anew, setAnew] = useState(false), [email, setEmail] = useState(''), [word, setWord] = useState(''), [nick, setNick] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sent, setSent] = useState(false);
  const run = async (f: () => Promise<void>) => { if (busy) return; setBusy(true); setError(''); try { await f(); } catch (e) { setError(accountError(e)); } setBusy(false); };
  const send = (e: FormEvent) => { e.preventDefault(); void run(async () => { if (anew) setSent(await account.signUp(email.trim(), word, nick.trim())); else await account.signIn(email.trim(), word); setWord(''); }); };
  if (NO_LOGIN) return <div className="pane"><h2>{ACCOUNT.title}</h2><p>{ACCOUNT.notHere}</p><button onClick={back}>Back</button></div>;
  if (a.state === 'in') return <div className="pane"><h2>{a.name}</h2><p>{a.admin ? ACCOUNT.admin : ACCOUNT.in}</p><div className="pair"><button disabled={busy} onClick={() => void run(() => account.signOut())}>Sign out</button><button className="primary" onClick={back}>Play</button></div>{error && <p className="error" role="alert">{error}</p>}</div>;
  if (sent) return <div className="pane"><h2>Check your email</h2><p>{ACCOUNT.sent}</p><button onClick={() => { setSent(false); setAnew(false); }}>Sign in</button></div>;
  return <form className="pane" onSubmit={send}><h2>{ACCOUNT.title}</h2><p className="fine">{ACCOUNT.why}</p>
    {anew && <label>Nickname<input value={nick} onChange={e => setNick(e.target.value.slice(0, 16))} autoComplete="nickname" required minLength={2} /></label>}
    <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label><label>Password<input type="password" value={word} onChange={e => setWord(e.target.value)} autoComplete={anew ? 'new-password' : 'current-password'} required minLength={anew ? 6 : undefined} /></label>
    {error && <p className="error" role="alert">{error}</p>}<div className="pair"><button type="button" onClick={back}>Back</button><button className="primary" disabled={busy}>{busy ? 'One moment' : anew ? 'Create account' : 'Sign in'}</button></div>
    <button type="button" className="quiet" onClick={() => { setAnew(!anew); setError(''); }}>{anew ? 'I already have an account' : 'Create a PlayVolt account'}</button></form>;
}

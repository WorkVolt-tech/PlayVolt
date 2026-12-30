// The one PlayVolt login, shared by every PlayVolt game: the same accounts, the same nicknames, the same list of admins.
// Nobody needs it to play. The library is large, so it is fetched only when someone signs in or already has.
import type { SupabaseClient } from '@supabase/supabase-js';
const URL = 'https://eybzbtyfafmqbkulyvog.supabase.co';
/** The public browser key, as in the other games. What an account may do is decided by the database. */
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5YnpidHlmYWZtcWJrdWx5dm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MjE0MDksImV4cCI6MjA5MDM5NzQwOX0.65mO6dICDWAlS4nh0gBs7tSNobuNMNo103YY0Ylccq8';
const STORED = 'sb-eybzbtyfafmqbkulyvog-auth-token';
/** Previews that run inside another page cannot reach the login. */
export const NO_LOGIN = Boolean(import.meta.env.VITE_WILDREACH_NO_LOGIN);
/** The owner's own private preview opens the editor without a login. Never set this for a build that testers or players get. */
const OPEN_EDITOR = Boolean(import.meta.env.VITE_WILDREACH_OPEN_EDITOR);
export interface Account { state: 'guest' | 'checking' | 'in'; name: string; admin: boolean }
const GUEST: Account = { state: 'guest', name: '', admin: OPEN_EDITOR };
let now: Account = GUEST, client: Promise<SupabaseClient> | null = null, turn = 0; const listeners = new Set<() => void>();
const set = (a: Account) => { now = a; for (const f of listeners) f(); };
const connect = () => client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(URL, KEY)).catch(e => { client = null; throw e; });
const stored = () => { try { return Boolean(localStorage.getItem(STORED)); } catch { return false; } };
/** Who this is, asked of the server each time: a stored session alone proves nothing. */
async function load() {
  const mine = ++turn, db = await connect(), { data } = await db.auth.getUser(); if (!data.user) { if (mine === turn) set(GUEST); return; }
  const [who, admin] = await Promise.all([db.from('profiles').select('nickname').eq('id', data.user.id).maybeSingle(), db.rpc('am_i_admin')]);
  if (mine === turn) set({ state: 'in', name: String(who.data?.nickname ?? 'Player'), admin: OPEN_EDITOR || admin.data === true });
}
export const account = {
  now: () => now, subscribe: (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; },
  /** Picks up a login this browser already has. */
  start() { if (NO_LOGIN || !stored() || now.state !== 'guest') return; set({ ...GUEST, state: 'checking' }); load().catch(() => set(GUEST)); },
  async signIn(email: string, password: string) { const { error } = await (await connect()).auth.signInWithPassword({ email, password }); if (error) throw error; await load(); },
  /** True when the new account has to be confirmed from an email first. */
  async signUp(email: string, password: string, nickname: string): Promise<boolean> { const { data, error } = await (await connect()).auth.signUp({ email, password, options: { data: { nickname } } }); if (error) throw error; if (!data.session) return true; await load(); return false; },
  async signOut() { turn++; await (await connect()).auth.signOut({ scope: 'local' }); set(GUEST); },
};

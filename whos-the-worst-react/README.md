# Who's The Worst? — React/Vite migration (phase 1)

Family: / ; Adult: /adult.html. Each edition uses its original Supabase project, question fallback, scoring, abilities, animations and multiplayer runtime. No DB schema changes. Static screens are React components with React click handlers; existing dynamic DOM updates and state remain in the compatibility runtime, intentionally, to preserve gameplay before a full state migration. Original HTML editions and hub links remain untouched. Sessions are now isolated by edition and will not resume old legacy-tab sessions.

Cloudflare Pages: root directory `whos-the-worst-react`, build command `npm run build`, output `dist`, Node 22.12+ (Vite 8). Run `npm install`, `npm test`, `npm run build` before release. Check create/join, reconnect, instigator, voting, ties, all penalties, all abilities, round transitions, replay and both editions with real devices before changing hub links.

## Phase 2

React owns screen navigation, connection status, lobby player cards, scoreboard, voter status and vote target cards via the shared view bridge. Both editions still use their original rules, database operations, result/ability rendering and animation hooks. The Adult Edition keeps confirm-vote; Family retains direct submission. Fixed competing native/React handlers on the draw/confirm-instigator button. Tests verify unchanged non-view runtime code and pure view models. Full build and multiplayer validation remain required.

# Task tracker — PlayVolt Endzone

The short list of what is open right now. AGENTS.md §5 stays the full checklist and HANDOFF.md the detailed history; this file says what to do next and what is waiting on whom. Update it in the same commit as the work that changes it.

Last updated: 2026-12-24 (after Steps 79–81 and the P01 branding derivatives).

## Waiting on the owner (Maxo)

| Item | What is needed | Notes |
| --- | --- | --- |
| Online Worker redeploy (Steps 79–81) | An explicit "approve the Worker redeploy" | Live Worker runs Steps 77+78 (version fb906086). Steps 79 (open receivers catch), 80 (defenders win at the snap) and 81 (counter read) are on the preview's Practice only. |
| Release to main | "push to main" | endzone-preview is 59 commits ahead of main (last merge b13e87e, Steps 30–60, 2026-12-21). Production Pages tracks main. |
| Career activation | Approval to apply the staged career SQL to the shared DB and turn on `ENDZONE_CAREER_ENABLED` | Gate and steps: docs/CAREER-ACTIVATION.md. Everything career-side (Steps 25–53, 75 autoplay deadlines) is staged and tested, not live. |
| Unattended league game pacing | Confirm Step 75 settles it | AGENTS.md P16 "OWNER TO-DO 2026-12-18". League games the background runner starts go through the same registered match object (`server/leagueRunner.ts` → its `run` action), so since Step 75 each play after the first waits 4 s while no coach follows, 45 s when one does; only the first play still waits the full 45 s (`registeredMatchController.ts`, match creation). Results and rewards don't change, only timing. Not exercised end to end: career is not active. |
| Arcade theme review | A look at the preview | AGENTS.md P18, staged 2026-12-18, "awaiting owner review". |
| Scouting effect (optional) | Keep option (c) or switch to (a)/(b) | Agent call, docs/DECISIONS.md 2026-12-19. |
| Home-screen install | A try on a real phone | Icons/manifest/splash shipped 2026-12-24; not tested on a physical device. |

## Open engine gaps (realism 5.79, lower is better)

Measured with `realismReport(120)`; each row's score is how far it sits outside real-football bands.

| Row | Score | State |
| --- | --- | --- |
| End-around vs blitz | 1.43 | 9.6 yd avg, 17% explosive. Six engine-wide pursuit/tackle fixes reverted (HANDOFF.md 2026-12-24). Needs a play-specific design: backside contain vs the blitz. |
| Read-option vs deep coverage | 0.71 | No real losses; the read key is unblocked and only three rush. 4th rusher tried (no gain). |
| Inside run vs deep coverage | 0.44 | No explosive runs. |
| Play-action vs run-contain | 0.43 | 10.3 yd avg (band ≤ 9). |
| Jet sweep vs deep coverage | 0.41 | 29% losses. |
| Short pass vs blitz | 0.36 | 49% incomplete (band ≤ 45%) — misses under pressure since Step 79. |
| Short pass vs zone picks | — | ~3.5% of throws (NFL ~2.5%); within its test limit (4.5%). |

## Next unblocked work, in checklist order

1. **AGENTS.md §5 checklist audit.** Many P02–P07 boxes are still `[ ]` although the work is built and verified (React/Vite/TS and CI, Cloudflare preview Worker and rooms, shared auth, EN/FR shell, regulation field, overhead sprites, play selection, live multiplayer). Tick each only with evidence from the log, and split what is truly missing into its own line. Also refresh §8 and §9, which still describe the 2026-12-16 state.
2. **P02 PWA foundation:** offline support (service worker) — the install icons and manifest are done.
3. **P04 rules gaps:** overtime (the rules engine stops at "overtime pending"), plus the penalty set listed in P04.
4. Larger phases as the owner prioritises them: P05 advanced moves (juke, spin, stiff-arm, hurdle), P06 formations/fronts and audibles, P14 custom playbook, P16 ranked play.

## Known risks

- The engine is sensitive: small pursuit or tackle changes swing whole play/defense pairs (see the reverted attempts in AGENTS.md Steps 57–81). Always run the full realism report and the golden fingerprints before committing engine changes.
- The Worker is deployed by hand through the owner's signed-in Cloudflare dashboard (no wrangler credentials in the workspace or the repo). Each redeploy needs the owner present and signed in.

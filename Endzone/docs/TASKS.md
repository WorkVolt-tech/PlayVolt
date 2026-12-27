# Task tracker — PlayVolt Endzone

The short list of what is open right now. AGENTS.md §5 stays the full checklist and HANDOFF.md the detailed history; this file says what to do next and what is waiting on whom. Update it in the same commit as the work that changes it.

Last updated: 2026-12-26 (after Step 98 Practice layout; online Worker runs Steps 79–85).

## Waiting on the owner (Maxo)

| Item | What is needed | Notes |
| --- | --- | --- |
| Online Worker redeploy (Steps 86–88, 91–93) | An explicit "approve the Worker redeploy" | Live Worker runs Steps 79–85 (version a6b43df2). Steps 86 (blitz sight adjustment) 87 (throwaways) 88 (linebackers read the inside run) 91 (overtime) 92 (extra point from the 15) and 93 (intentional grounding) are on the preview only. |
| Release to main | "push to main" | endzone-preview is 73 commits ahead of main (last merge b13e87e, Steps 30–60, 2026-12-21). Production Pages tracks main. |
| Career activation | Approval to apply the staged career SQL to the shared DB and turn on `ENDZONE_CAREER_ENABLED` | Gate and steps: docs/CAREER-ACTIVATION.md. Everything career-side (Steps 25–53, 75 autoplay deadlines) is staged and tested, not live. |
| Unattended league game pacing | Confirm Step 75 settles it | AGENTS.md P16 "OWNER TO-DO 2026-12-18". League games the background runner starts go through the same registered match object (`server/leagueRunner.ts` → its `run` action), so since Step 75 each play after the first waits 4 s while no coach follows, 45 s when one does; only the first play still waits the full 45 s (`registeredMatchController.ts`, match creation). Results and rewards don't change, only timing. Not exercised end to end: career is not active. |
| Phaser field look | A look at the preview (and a real phone) | Step 95: Phaser draws the field by default; `?renderer=svg` shows the old one. Then: remove the SVG field or keep it as a fallback. |
| Arcade theme review | A look at the preview | AGENTS.md P18, staged 2026-12-18, "awaiting owner review". |
| Scouting effect (optional) | Keep option (c) or switch to (a)/(b) | Agent call, docs/DECISIONS.md 2026-12-19. |
| Home-screen install | A try on a real phone | Icons/manifest/splash shipped 2026-12-24; not tested on a physical device. |

## Open engine gaps (realism 2.47, lower is better)

Measured with `realismReport(120)`; each row's score is how far it sits outside real-football bands.

| Row | Score | State |
| --- | --- | --- |
| End-around vs blitz | 0.37 | 7.1 yd avg, 12% penalties (band ≤ 12%), 11% losses. |
| Counter run vs deep coverage | 0.35 | No explosive runs (0%): the cut meets an unblocked interior lineman. Lane reads, single pullers (Step 89) and a full gap scheme (Step 90) all failed; start with the defense's reaction to pullers. |
| Short pass vs blitz | 0.32 | 46.5% incomplete (band ≤ 45%) — missed hot reads now end in throwaways (Step 87). |
| Short pass vs zone picks | — | ~3.5% of throws (NFL ~2.5%); within its test limit (4.5%). |

## Next unblocked work, in checklist order

1. **Gaps found by the 2026-12-24 checklist audit** (AGENTS.md §5, each item now says what is done and missing): lint done (Step 94, no formatter by decision; 58 warnings to review case by case); Phaser adopted (Step 95); (overtime done in Step 91; tied games used to end as `overtime-pending`); in-play route overlay done (Step 97); animation states done (Step 96, celebration added). Owner-gated: production Worker/release, DB activation, real signed-in end-to-end match, real-device stress tests.
2. **P02 PWA foundation:** offline support (service worker) — the install icons and manifest are done.
3. **P04 rules gaps:** overtime (Step 91) and the written rule set with formation/eligibility checks (Step 92) are done; what remains is listed under "Not implemented" in docs/FOOTBALL_RULES.md — intentional grounding was done in Step 93.
4. Larger phases as the owner prioritises them: P05 advanced moves (juke, spin, stiff-arm, hurdle), P06 formations/fronts and audibles, P14 custom playbook, P16 ranked play.

## Known defects

- **Online and Career game screens: fit not checked.** Step 98 made Practice fit every screen (Run play always visible, `tests/practice-layout-browser.mjs`). The Online and Career game screens have their own layouts; CI's live test covers their behaviour on phone, desktop and landscape but not whether the play picker and lock button stay on screen. Next: measure them the same way (Online needs a live or mocked room) and fix what does not fit.
- Fixed in Step 98: Practice play picker and Run play below the fold (landscape at every size, portrait phones) and the 7 px horizontal scroll on 360 px phones.

## Known risks

- The engine is sensitive: small pursuit or tackle changes swing whole play/defense pairs (see the reverted attempts in AGENTS.md Steps 57–81). Always run the full realism report and the golden fingerprints before committing engine changes.
- The Worker is deployed by hand through the owner's signed-in Cloudflare dashboard (no wrangler credentials in the workspace or the repo). Each redeploy needs the owner present and signed in.

# Endzone rule set (P04)

The rules the game enforces, written from the code (Step 92, 2026-12-26). The rules engine is `shared/football.ts`. The
11-on-11 simulation that produces each play is `shared/simulation.ts` and `shared/specialTeams.ts`. Where Endzone
departs from the NFL, it says so. Each section names the tests that check it.

## Field and coordinates
- The field is 100 yards between goal lines, with a 10-yard end zone at each end. Spots are continuous yards from 0 to 100. Home attacks toward 100, away toward 0. The screen may mirror the field; the rules never do.
- A scrimmage spot must lie strictly inside the field (`INVALID_SPOT` otherwise).

## Teams, formations and eligibility
- Each side has 11 players on every play. Every scrimmage play has at least 7 offensive players on the line at the snap and at most 4 in the backfield, with nobody beyond the line. The formations are built by the simulator, so substitution and personnel are always legal; there is no 12-men or illegal-formation penalty.
- **Eligible receivers:** wide receivers, tight ends, running backs and the quarterback (who always lines up off the ball). Offensive linemen never catch a pass unless a defender has touched it first. Once a defender touches a pass, any player may catch it, as in the NFL.
- Backward passes (laterals, the double pass, hook-and-lateral, the flea-flicker pitch) may be caught by anyone.
- **Defensive personnel (Step 101):** the defense substitutes by situation — base 4-3 (4 linemen, 3 linebackers, 2 corners, 2 safeties) on 1st down, short yardage (2 yd or less), inside the 5, on 4th down and on tries; nickel (a third corner over the slot receiver for a linebacker) on 2nd & 8+, 3rd & 4–7 and anything 15+ to go; dime (also a sixth defensive back for another linebacker) on 3rd & 8+. The package is decided from the game state, shown beside down and distance, and is the same for both teams and the server. Coaches cannot pick it yet; offensive personnel and formations are fixed (one set: quarterback 4 yd deep, one back, three receivers, one tight end). **Coach control (Step 102):** the defensive coach may override it with a Personnel menu (Auto, Base 4-3, Nickel, Dime) on downs from scrimmage; the offense learns it at the snap.
- Tests: `shared/rules.test.ts`, which covers every call against every defense on first down, fourth down, the goal line and the try.

## Kickoffs and free kicks
- A kickoff is from the kicking team's 35. The free kick after a safety is from its 20.
- **Touchbacks:** a kickoff touchback puts the ball at the receiving team's 25 (Endzone tuning; the NFL uses the 30 or 35 under the 2025 kickoff rules). Punt, turnover and other touchbacks put it at the 20.
- The kicking team may recover an onside kick.
- The opening kickoff and the second-half kickoff are made by opposite teams.

## Downs and scoring
- Four downs to gain 10 yards, or to reach the goal line when the line to gain would be in the end zone. A fourth-down failure is a turnover on downs.
- **Points:** touchdown 6, field goal 3, safety 2.
- **The try** is snapped from the 2.
  - A two-point attempt is run from the 2 and scores 2.
  - An extra point is snapped from the 15 and kicked from 7 yards behind it, about a 33-yard kick, as in the NFL since 2015. It scores 1.
  - Defensive returns on a try are not implemented.
- A missed field goal goes to the defense at the spot of the kick, or at its own 20 if that is farther from its goal.
- Tests: `shared/football.test.ts` (rule settlement), `shared/rules.test.ts` (extra-point placement).

## Clock and timeouts
- Four quarters, 180 s each by default (configurable from 30 to 900 s). Each play runs the clock by its own elapsed time.
- **Between plays (Steps 120–121):** after a play that ends in bounds with the same team keeping the ball, the clock runs 20 s to the next snap (`EXHIBITION_RUNOFF`). It stops after incompletions, plays out of bounds, penalties, scores, kicks and changes of possession. It can end a quarter, a half or the game.
- **Hurrying:** the runoff is 3 s for an offense that is level or behind in the last 35 s of the 4th quarter or overtime, and for any offense in the last 25 s before halftime.
- **Timeouts are called by the bench:** a defense that is behind in the last 35 s of the game, or a hurrying offense in the last 12 s of a half. Coaches cannot call them yet.
- **Career matches** use the same clock (Step 121); each play tires players 18% more to make up for the shorter match. A match that started before Step 121 keeps the old clock.
- Tests: `shared/gameClock.test.ts`, `server/careerClock.test.ts`.
- A try at the end of a period is untimed.
- Each team gets 3 timeouts per half, reset at halftime, and 2 in overtime.
- The 20-second play clock is shown in Practice and Online. When it runs out, the offense is called for delay of game.

## Overtime
Exhibition games (practice and online) use the 2025 NFL regular-season rule:
- **The period:** one period, two-thirds of a quarter long (120 s by default). The team that kicked off the game receives.
- **Both teams get a possession.** Only a defensive score (a safety or a return touchdown) ends the first one.
- **The second team** wins as soon as it leads. The game ends when its first possession ends with either team ahead.
- **Sudden death:** a level score after that means the next score wins.
- **Tries:** a touchdown that decides the game ends it with no try; otherwise the try is played.
- **Return touchdowns:** a return touchdown counts as the scoring team's possession.
- **Clock:** when the clock runs out the game ends, tied or not. A tie has no winner.

Career matches keep their own opt-in provisional sudden-death rule (`careerOvertime`). Tests: the overtime blocks in `shared/football.test.ts`.

## Penalties
The table lists the 15 fouls the game calls. The team that did not commit the foul accepts or declines it. In Practice and Online the computer coach decides by comparing the field position each choice leaves. Fouls before the snap and dead-ball fouls cannot be declined.

| Foul | By | Yards | Enforcement |
|---|---|---|---|
| False start | Offense | 5 | Before the snap; no play; down replayed |
| Delay of game | Offense | 5 | Before the snap (play clock expired); down replayed |
| Offside | Defense | 5 | Automatic first down if it reaches the line to gain |
| Offensive holding | Offense | 10 | From the previous spot; down replayed |
| Illegal block | Offense | 10 | From the previous spot; down replayed |
| Offensive pass interference | Offense | 10 | From the previous spot; down replayed |
| Defensive holding | Defense | 5 | Automatic first down |
| Defensive pass interference | Defense | Spot of the foul (at least 1 yd) | Automatic first down; a foul in the end zone puts the ball at the 1 |
| Facemask, unnecessary roughness, roughing the passer, roughing the kicker | Either (roughing: defense only) | 15 | Defensive: automatic first down |
| Late hit, unsportsmanlike conduct | Either | 15 | May be dead-ball fouls, enforced after the play from where it ended |
| Intentional grounding | Offense (passer) | 10, or the spot of the pass if farther back | Loss of down (a turnover on downs on fourth down); a safety if thrown from his own end zone |

- **Half the distance:** no penalty moves the ball more than half the distance to the goal line, so the ball never reaches it.
- **Offsetting fouls:** fouls by both teams during the same live play offset and the down is replayed. Fouls before the snap and dead-ball fouls never offset.
- Deliberate or flagrant fouls may also carry discipline consequences in career mode (`shared/coachDiscipline.ts`).
- Tests: `shared/football.test.ts` (enforcement, accept/decline, offsetting, delay of game) and the penalty tests in `shared/simulation.test.ts`.

## Throwaways and intentional grounding
- A pressured QB with nobody open may throw the ball away (`THROWAWAY`, `GROUNDING` in `shared/simulation.ts`). The play shows "Thrown away".
- **Outside the tackle box** (more than 5 yd from the middle of the formation), he throws it out of bounds past the line of scrimmage, which is legal.
- **Inside the box**, the ball must land near an eligible receiver. He throws it at the feet of the receiver with the most room, which is legal. Sometimes, depending on his skill, he throws it out of bounds with nobody in the area instead, and intentional grounding is called. That happens on about 0.4% of dropbacks, close to the NFL rate.
- If another foul is already called on the play, the engine keeps that one.
- Tests: the intentional-grounding blocks in `shared/football.test.ts` and `shared/simulation.test.ts`.

## Not implemented (departures from the NFL)
- Penalty types other than the 15 above: for example illegal formation, illegal motion, illegal shift, encroachment, too many men, illegal forward pass, kick-catch interference.
- Two-minute warning, timeouts called by the coach, challenges and replay review.
- Defensive returns on a try, fair catches, the free kick after a fair catch.

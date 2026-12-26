import {describe,it,expect} from 'vitest';
import {createMatch,overtimeSeconds,penaltyOptions,settle,choosePenalty,settleWithCoach,settlePenalty,yardsToGo,useTimeout,winner,type Match,type Result} from './football';
const play=(m:Match,r:Result)=>settle(m,r).match;
const start=(spot=25)=>play(createMatch(),{kind:'kickoff',spot,elapsed:0});
describe('football rule settlement',()=>{
 it('starts with kickoff and touchback at receiving 25',()=>{
  const a=createMatch();expect(a.possession).toBe('away');
  const s=settle(a,{kind:'kickoff',spot:0,elapsed:0});
  expect(s.outcome).toBe('touchback');expect(s.match.ball).toBe(25);expect(s.match.possession).toBe('home');expect(yardsToGo(s.match)).toBe(10);
 });
 it('keeps original line to gain across losses and renews first down',()=>{
  const a=start();const b=play(a,{kind:'dead-ball',spot:22,elapsed:5});expect(b.down).toBe(2);expect(yardsToGo(b)).toBe(13);
  const c=play(b,{kind:'dead-ball',spot:35,elapsed:5});expect(c.down).toBe(1);expect(c.lineToGain).toBe(45);
  expect(a.ball).toBe(25);expect(a.seconds).toBe(180);expect(c.seconds).toBe(170);
 });
 it('changes possession on fourth down and reverses direction',()=>{
  let m=start();for(let i=0;i<3;i++)m=play(m,{kind:'incomplete',elapsed:3});
  expect(m.down).toBe(4);const s=settle(m,{kind:'dead-ball',spot:30,elapsed:4});
  expect(s.outcome).toBe('turnover-on-downs');expect(s.match.possession).toBe('away');expect(s.match.lineToGain).toBe(20);
 });
 it('handles goal to go and touchdowns in both directions',()=>{
  const a=start(96);expect(yardsToGo(a)).toBe(4);
  const td=play(a,{kind:'dead-ball',spot:100,elapsed:5});expect(td.phase).toBe('try');expect(td.score.home).toBe(6);
  const xp=play(td,{kind:'try',points:1});expect(xp.score.home).toBe(7);expect(xp.possession).toBe('home');expect(xp.phase).toBe('kickoff');
  const away=play(xp,{kind:'kickoff',spot:3,elapsed:5});
  const two=play(play(away,{kind:'dead-ball',spot:0,elapsed:2}),{kind:'try',points:2});expect(two.score.away).toBe(8);
 });
 it('handles safety, turnover touchback and defensive TD',()=>{
  const s=play(start(),{kind:'dead-ball',spot:0,elapsed:3});expect(s.score.away).toBe(2);expect(s.phase).toBe('free-kick');expect(s.possession).toBe('home');
  const t=settle(start(),{kind:'turnover',spot:100,elapsed:3});expect(t.outcome).toBe('touchback');expect(t.match.ball).toBe(80);
  const d=play(start(),{kind:'turnover',spot:0,elapsed:4});expect(d.score.away).toBe(6);expect(d.phase).toBe('try');
 });
 it('handles punt touchback and field goal success/miss',()=>{
  const p=play(start(),{kind:'punt',spot:100,elapsed:5});expect(p.possession).toBe('away');expect(p.ball).toBe(80);
  const f=play(start(75),{kind:'field-goal',made:true,elapsed:4});expect(f.score.home).toBe(3);expect(f.phase).toBe('kickoff');
  const miss=play(start(95),{kind:'field-goal',made:false,missSpot:90,elapsed:4});expect(miss.ball).toBe(80);expect(miss.possession).toBe('away');
 });
 it('preserves drive through Q1 and resets halftime receiver and timeouts',()=>{
  let m={...start(),seconds:1};m=play(m,{kind:'dead-ball',spot:29,elapsed:4});expect(m.quarter).toBe(2);expect(m.down).toBe(2);
  m=useTimeout(m,'home');expect(m.timeouts.home).toBe(2);
  m=play({...m,seconds:1},{kind:'incomplete',elapsed:2});expect(m.quarter).toBe(3);expect(m.phase).toBe('kickoff');expect(m.possession).toBe('home');expect(m.timeouts.home).toBe(3);
 });
 it('allows untimed try after fourth-quarter TD and refuses further play',()=>{
  const td=play({...start(95),quarter:4,seconds:1},{kind:'dead-ball',spot:100,elapsed:5});
  expect(td.phase).toBe('try');expect(td.seconds).toBe(0);
  const final=play(td,{kind:'try',points:0});expect(final.phase).toBe('finished');expect(winner(final)).toBe('home');
  expect(()=>play(final,{kind:'kickoff',spot:25,elapsed:0})).toThrow('MATCH_CLOSED');
 });
 it('sends a tied regulation game to overtime',()=>{
  const tied=play({...start(),quarter:4,seconds:1},{kind:'incomplete',elapsed:2});expect(tied.phase).toBe('kickoff');expect(tied.overtimePeriod).toBe(1);expect(winner(tied)).toBeNull();
 });
 it('rejects invalid phase, field, elapsed time and exhausted timeouts',()=>{
  expect(()=>play(createMatch(),{kind:'incomplete',elapsed:1})).toThrow('INVALID_PHASE');
  expect(()=>play(start(),{kind:'dead-ball',spot:101,elapsed:1})).toThrow('INVALID_SPOT');
  expect(()=>play(start(),{kind:'incomplete',elapsed:-1})).toThrow('INVALID_ELAPSED');
  let m=start();for(let i=0;i<3;i++)m=useTimeout(m,'home');
  expect(()=>useTimeout(m,'home')).toThrow('TIMEOUT_UNAVAILABLE');
 });
});

describe('opt-in career overtime',()=>{
 it('starts overtime after tied regulation and preserves play count',()=>{
  const m={...start(),careerOvertime:true,quarter:4 as const,seconds:1};
  const r=settle(m,{kind:'incomplete',elapsed:2});
  expect(r.match.phase).toBe('kickoff');expect(r.match.overtimePeriod).toBe(1);expect(r.match.playNumber).toBe(m.playNumber+1);expect(r.periodEnded).toBe(true);
 });
 it('ends on the first score without an extra try',()=>{
  const m={...start(95),careerOvertime:true,overtimePeriod:1,quarter:4 as const};
  const r=play(m,{kind:'dead-ball',spot:100,elapsed:5});expect(r.phase).toBe('finished');expect(r.seconds).toBe(0);expect(winner(r)).toBe('home');expect(r.score.home).toBe(6);
  const f=play(m,{kind:'field-goal',made:true,elapsed:4});expect(winner(f)).toBe('home');
  const safety=play(m,{kind:'dead-ball',spot:0,elapsed:4});expect(winner(safety)).toBe('away');
 });
 it('continues a scoreless overtime drive into the next period',()=>{
  const m={...start(),careerOvertime:true,overtimePeriod:1,quarter:4 as const,seconds:1};
  const r=settle(m,{kind:'incomplete',elapsed:2});expect(r.match.overtimePeriod).toBe(2);expect(r.match.down).toBe(2);expect(r.match.seconds).toBe(m.quarterSeconds);expect(r.periodEnded).toBe(true);
 });
});

describe('AI penalty decisions',()=>{
 const foul={code:'defensive-holding' as const,team:'away' as const,player:'D4',spot:30};
 it('declines defensive holding to preserve a touchdown',()=>{
  const r:Result={kind:'penalty',foul,elapsed:4,original:{kind:'dead-ball',spot:100,elapsed:4}};
  expect(choosePenalty(start(),r)).toBe('decline');
  expect(settleWithCoach(start(),r).match.score.home).toBe(6);
 });
 it('accepts defensive holding instead of a turnover',()=>{
  const r:Result={kind:'penalty',foul,elapsed:4,original:{kind:'turnover',spot:40,elapsed:4}};
  expect(choosePenalty(start(),r)).toBe('accept');
  expect(settleWithCoach(start(),r).match.possession).toBe('home');
 });
 it('rejects a decision by the offending team',()=>{
  const r:Result={kind:'penalty',foul,elapsed:4,original:{kind:'dead-ball',spot:40,elapsed:4}};
  expect(()=>settlePenalty(start(),r,'away','decline')).toThrow();
 });
});

describe('delay of game (Step 74)',()=>{
 it('backs the offense up 5 yards and replays the down, with no decline option',async()=>{
  const {penaltyOptions}=await import('./football');
  const a=start();const b=play(a,{kind:'dead-ball',spot:a.ball+3,elapsed:5});
  const r:Result={kind:'penalty',foul:{code:'delay-of-game',team:b.possession,player:'O5',spot:b.ball},elapsed:0};
  const s=settle(b,r);expect(s.match.down).toBe(b.down);expect(s.match.ball).toBe(b.ball-5*(b.possession==='home'?1:-1));
  expect(penaltyOptions(b,r)!.declined).toBeNull();
 });
 it('is half the distance to the goal deep in their own end',()=>{
  const a={...start(),ball:6};const r:Result={kind:'penalty',foul:{code:'delay-of-game',team:a.possession,player:'O5',spot:6},elapsed:0};
  expect(a.possession).toBe('home');expect(settle(a,r).match.ball).toBe(3);
 });
});

describe('exhibition overtime (2025 NFL regular-season rule)',()=>{
 // createMatch(): home received the opening kick, so away (which kicked off) receives in overtime. Away drives toward 0.
 const ot=()=>play({...start(),quarter:4,seconds:1},{kind:'incomplete',elapsed:2});
 const awayBall=()=>play(ot(),{kind:'kickoff',spot:100,elapsed:0}); // touchback: away 1st and 10 at its 25
 const homeBall=(m:Match)=>play(m,{kind:'kickoff',spot:0,elapsed:0}); // touchback: home at its 25
 it('starts with a kickoff to the team that kicked off the game, a shorter period and two timeouts each',()=>{
  const m=ot();expect(m.phase).toBe('kickoff');expect(m.possession).toBe('home');expect(m.seconds).toBe(overtimeSeconds(m.quarterSeconds));
  expect(m.seconds).toBe(120);expect(m.timeouts).toEqual({home:2,away:2});expect(m.overtime?.first).toBe('away');
  const a=awayBall();expect(a.phase).toBe('scrimmage');expect(a.possession).toBe('away');expect(a.overtime?.drives).toEqual(['away']);
 });
 it('a field goal on the first possession does not end it; a touchdown by the second team wins without a try',()=>{
  const fg=play(awayBall(),{kind:'field-goal',made:true,elapsed:5});expect(fg.phase).toBe('kickoff');expect(fg.score.away).toBe(3);
  const td=play(homeBall(fg),{kind:'dead-ball',spot:100,elapsed:8});
  expect(td.phase).toBe('finished');expect(td.score).toEqual({home:6,away:3});expect(winner(td)).toBe('home');
 });
 it('the second team loses when its possession ends still behind',()=>{
  const fg=play(awayBall(),{kind:'field-goal',made:true,elapsed:5});
  let m=homeBall(fg);for(let i=0;i<3;i++)m=play(m,{kind:'incomplete',elapsed:3});
  const punt=play(m,{kind:'punt',spot:60,elapsed:5});expect(punt.phase).toBe('finished');expect(winner(punt)).toBe('away');
  // away touchdown + PAT (7), then a home field goal (3): home's possession ended behind
  const pat=play(play(awayBall(),{kind:'dead-ball',spot:0,elapsed:6}),{kind:'try',points:1});
  const fg3=play(homeBall(pat),{kind:'field-goal',made:true,elapsed:6});expect(fg3.phase).toBe('finished');expect(winner(fg3)).toBe('away');expect(fg3.score).toEqual({home:3,away:7});
 });
 it('a first-possession touchdown keeps its try; trading touchdowns goes to sudden death',()=>{
  const td=play(awayBall(),{kind:'dead-ball',spot:0,elapsed:6});expect(td.phase).toBe('try');
  const pat=play(td,{kind:'try',points:1});expect(pat.phase).toBe('kickoff');expect(pat.score.away).toBe(7);
  const answer=play(homeBall(pat),{kind:'dead-ball',spot:100,elapsed:6});expect(answer.phase).toBe('try'); // behind 6–7: the try is played
  const tie=play(answer,{kind:'try',points:1});expect(tie.phase).toBe('kickoff');expect(tie.score).toEqual({home:7,away:7});
  const next=play(tie,{kind:'kickoff',spot:100,elapsed:0});expect(next.phase).toBe('scrimmage');
  const walkoff=play(next,{kind:'field-goal',made:true,elapsed:4});expect(walkoff.phase).toBe('finished');expect(winner(walkoff)).toBe('away');
 });
 it('the second team can win with a two-point try after a touchdown',()=>{
  const pat=play(play(awayBall(),{kind:'dead-ball',spot:0,elapsed:6}),{kind:'try',points:1});
  const two=play(play(homeBall(pat),{kind:'dead-ball',spot:100,elapsed:6}),{kind:'try',points:2});
  expect(two.phase).toBe('finished');expect(winner(two)).toBe('home');expect(two.score).toEqual({home:8,away:7});
 });
 it('a defensive score ends the first possession',()=>{
  const safety=play(awayBall(),{kind:'dead-ball',spot:100,elapsed:4}); // away tackled in its own end zone
  expect(safety.phase).toBe('finished');expect(winner(safety)).toBe('home');expect(safety.score).toEqual({home:2,away:0});
 });
 it('a return touchdown counts as the receiving team\'s possession',()=>{
  const fg=play(awayBall(),{kind:'field-goal',made:true,elapsed:5});
  const ret=play(fg,{kind:'kickoff',spot:100,elapsed:0}); // home returns the kickoff for a touchdown
  expect(ret.phase).toBe('finished');expect(winner(ret)).toBe('home');expect(ret.overtime?.drives).toEqual(['away','home']);
 });
 it('ends tied when the period runs out with the score level',()=>{
  const m={...awayBall(),seconds:2};const end=play(m,{kind:'incomplete',elapsed:3});
  expect(end.phase).toBe('finished');expect(end.seconds).toBe(0);expect(winner(end)).toBeNull();expect(()=>play(end,{kind:'incomplete',elapsed:1})).toThrow('MATCH_CLOSED');
 });
 it('career overtime keeps its own provisional rule',()=>{
  const m=play({...start(),careerOvertime:true,quarter:4,seconds:1},{kind:'incomplete',elapsed:2});expect(m.overtime).toBeUndefined();expect(m.seconds).toBe(m.quarterSeconds);
 });
});

describe('intentional grounding enforcement (Step 93)',()=>{
 const g=(spot:number)=>({kind:'penalty' as const,foul:{code:'intentional-grounding' as const,team:'home' as const,player:'O1',spot},elapsed:5,original:{kind:'incomplete' as const,elapsed:5}});
 it('loss of down and 10 yards from the previous spot',()=>{
  const m={...start(),ball:40,lineToGain:50,down:2 as const};const r=settle(m,g(35));
  expect(r.match.ball).toBe(30);expect(r.match.down).toBe(3);expect(r.match.lineToGain).toBe(50);expect(r.match.possession).toBe('home');
 });
 it('from the spot of the pass when it was thrown more than 10 yards back',()=>{
  const m={...start(),ball:40,lineToGain:50};const r=settle(m,g(26));expect(r.match.ball).toBe(26);expect(r.match.down).toBe(2);
 });
 it('half the distance near the goal, a safety from the end zone, a turnover on fourth down',()=>{
  expect(settle({...start(),ball:8,lineToGain:18},g(4)).match.ball).toBe(4);
  const safety=settle({...start(),ball:4,lineToGain:14},g(0));expect(safety.outcome).toBe('safety');expect(safety.match.score.away).toBe(2);
  const fourth=settle({...start(),ball:40,lineToGain:45,down:4 as const},g(34));expect(fourth.outcome).toBe('turnover-on-downs');expect(fourth.match.possession).toBe('away');
 });
 it('the defense may decline it and take the incomplete pass',()=>{
  const m={...start(),ball:40,lineToGain:50,down:2 as const};const o=penaltyOptions(m,g(35))!;
  expect(o.declined?.match.down).toBe(3);expect(o.declined?.match.ball).toBe(40);expect(o.accepted.match.ball).toBe(30);
 });
});

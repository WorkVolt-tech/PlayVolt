#!/bin/sh
# Step 108d: computer-match round trip on the CI database — the database builds the snapshot, the server code plays
# the whole match (both sides AI-called), the database settles the result. Usage: PSQL="psql -h … -U … -d …" sh tests/cpu-roundtrip.sh
set -e
P="$PSQL -At -q -v ON_ERROR_STOP=1"
COACH=10000000-0000-4000-8000-000000000002
T=$($P -c "select team_id from endzone_private.endzone_cpu_teams where tier=4 order by name limit 1")
RW0="set role authenticated; select set_config('request.jwt.claim.sub','$COACH',false) \\g /dev/null
"
M=$($P <<SQL
set role authenticated;
select set_config('request.jwt.claim.sub','$COACH',false) \g /dev/null
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1) \g /dev/null
select public.endzone_challenge_cpu('$T','c8000000-0000-4000-8000-0000000000e2')->>'matchId';
SQL
)
# Step 136: every man works on his composure; only a clean match he plays in counts.
test "$(printf '%s' "$RW0 select public.endzone_set_attitude((select jsonb_agg(jsonb_build_object('slot',(c->>'slot')::int,'focus','composure')) from jsonb_array_elements(public.endzone_player_cards()) c));" | $P)" = "32"
$P -c "select public.endzone_runtime_prepare('$M','$COACH')" > server/fixtures/cpu-snapshot.json
$P -c "select public.endzone_runtime_ack('$M','$COACH')" >/dev/null
# Step 114: before settlement the coach's post-match rewards are pending.
RW="set role authenticated; select set_config('request.jwt.claim.sub','$COACH',false) \\g /dev/null
"
test "$(printf '%s' "$RW select public.endzone_match_rewards('$M')->>'status';" | $P)" = "pending"
# Step 109: a ZoneBowl computer-vs-computer game — the season's first due game is prepared under the coach, played by
# the server engine with both sides AI-coached, and settled into the season.
S=$($P <<SQL
set role authenticated;
select set_config('request.jwt.claim.sub','$COACH',false) \g /dev/null
select public.endzone_zb_start('d9000000-0000-4000-8000-0000000000e2',3)->>'seasonId';
SQL
)
Z=$($P -c "select public.endzone_runtime_zb_due(1)->0->>'matchId'")
$P -c "select public.endzone_runtime_prepare('$Z','$COACH')" > server/fixtures/zb-snapshot.json
$P -c "select public.endzone_runtime_ack('$Z','$COACH')" >/dev/null
# Both snapshots are made; the server engine plays both matches.
ENDZONE_PAYLOAD_OUT=/tmp/endzone-cpu-payload.json ENDZONE_ZB_PAYLOAD_OUT=/tmp/endzone-zb-payload.json npx vitest run server/cpuSnapshot.test.ts
node -e "const p=require('/tmp/endzone-cpu-payload.json');const q=s=>JSON.stringify(s).replace(/'/g,\"''\");console.log(\"select public.endzone_runtime_settle('$M','\"+q(p.p_final)+\"'::jsonb,'\"+q(p.p_players)+\"'::jsonb);\")" > /tmp/endzone-cpu-settle.sql
test "$($P -f /tmp/endzone-cpu-settle.sql)" = "t"
test "$($P -c "select status from endzone_private.endzone_cpu_matches where match_id='$M'")" = "settled"
test "$($P -c "select count(*) from public.endzone_roster_players where user_id='$COACH' and xp>0")" -ge 22
# Step 114: after settlement the coach sees the score, coach/franchise XP and his 32 players' XP, as stored.
printf '%s' "$RW select public.endzone_match_rewards('$M');" | $P > /tmp/endzone-cpu-rewards.json
node -e "const r=require('/tmp/endzone-cpu-rewards.json'),f=require('/tmp/endzone-cpu-payload.json').p_final;const ok=r.status==='settled'&&r.kind==='cpu'&&r.score.you===f.score.home&&r.score.them===f.score.away&&r.players.length===32&&r.coachXp>0&&r.franchiseXp>0&&r.players.every(p=>p.name&&p.position&&p.xp>=0)&&r.players.every((p,i,a)=>!i||a[i-1].xp>=p.xp);if(!ok){console.error(JSON.stringify({...r,players:r.players.length}));process.exit(1);}console.log('Post-match rewards: '+r.score.you+'-'+r.score.them+' vs '+r.opponent+', coach +'+r.coachXp+' XP, '+r.players.length+' players')"
test "$($P -c "select (select sum((p->>'xp')::int) from jsonb_array_elements(results->'players') p where p->>'team'='home')=(select sum((p->>'xp')::int) from jsonb_array_elements('$(tr -d "'" < /tmp/endzone-cpu-rewards.json)'::jsonb->'players') p) from endzone_private.endzone_cpu_matches where match_id='$M'")" = "t"
# Step 135: the players' yards, touchdowns and tackles arrive with the result.
printf '%s' "$RW select public.endzone_player_games();" | $P > /tmp/endzone-cpu-games.json
node -e "const g=require('/tmp/endzone-cpu-games.json'),n=k=>g.reduce((s,p)=>s+(p.stats[k]??0),0);if(n('attempts')<5||n('rushes')<5||n('tackles')<5){console.error(JSON.stringify(g));process.exit(1);}console.log('Football totals: '+n('passYards')+' passing yards, '+n('rushYards')+' rushing yards, '+n('tackles')+' tackles')"
# Step 136: exactly the men who played without a personal or deliberate foul gained composure, 1 each (2 with a leader).
node -e "const p=require('/tmp/endzone-cpu-payload.json').p_players,s=require('./server/fixtures/cpu-snapshot.json');const home=new Map((s.home??s.snapshot.home).map(x=>[x.id,x.slot]));const clean=p.filter(x=>home.has(x.id)&&x.plays>0&&!x.behaviorEvidence?.personalFlags&&!x.behaviorEvidence?.deliberateFlags&&!x.behaviorEvidence?.disqualified).map(x=>home.get(x.id)).sort((a,b)=>a-b);if(!p.some(x=>x.behaviorEvidence))throw Error('no foul evidence in the result');console.log(clean.join(','))" > /tmp/endzone-clean.txt
test "$($P -c "select string_agg(s.roster_slot::text,',' order by s.roster_slot) from endzone_private.endzone_attitude a join endzone_private.endzone_ai_sponsor_profiles s using(identity_id) where s.coach_user='$COACH' and a.composure in(1,2)")" = "$(cat /tmp/endzone-clean.txt)"
echo "Attitude: clean men $(cat /tmp/endzone-clean.txt)"
# Step 138: the match paid the team once — the gate, plus the win bonus after a win — and the coach sees it.
node -e "const r=require('/tmp/endzone-cpu-rewards.json');const w=r.score.you>r.score.them;if(!(r.cashCents>=9000000)||(w?r.cashCents<14000000:r.cashCents>36000000)){console.error(r.cashCents,w);process.exit(1);}console.log('Match pay: '+r.cashCents/100)"
test "$($P -c "select count(*) from public.endzone_financial_ledger where user_id='$COACH' and entry_id='$M' and kind='match_income'")" = "1"
echo "Computer match round trip passed"
node -e "const p=require('/tmp/endzone-zb-payload.json');const q=s=>JSON.stringify(s).replace(/'/g,\"''\");console.log(\"select public.endzone_runtime_settle('$Z','\"+q(p.p_final)+\"'::jsonb,'\"+q(p.p_players)+\"'::jsonb);\")" > /tmp/endzone-zb-settle.sql
test "$($P -f /tmp/endzone-zb-settle.sql)" = "t"
test "$($P -c "select status from endzone_private.endzone_zb_fixtures where match_id='$Z'")" = "settled"
test "$($P -c "select count(*) from endzone_private.endzone_cpu_players p join endzone_private.endzone_zb_fixtures f on p.team_id in(f.home_id,f.away_id) where f.match_id='$Z' and p.xp>0")" -ge 44
test "$($P -c "select jsonb_array_length(public.endzone_runtime_zb_due(50))")" = "2"
echo "ZoneBowl computer game round trip passed"

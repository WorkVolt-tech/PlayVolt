-- Stage after full personal economy. Existing signed contracts and established AI salaries remain unchanged.
begin;
alter table public.endzone_roster_players add column skin_tone text check(skin_tone in ('#f1c9a5','#e1ab82','#c98c60','#ad704a','#855234','#593725'));
create function endzone_private.endzone_ai_identity(p_user uuid,p_slot int) returns jsonb language sql immutable strict set search_path='' as $$
 select jsonb_build_object('name',(array['Adrian','Malik','Gabriel','Darius','Mateo','Noah','Elias','Jalen','Luca','Isaiah','Andre','Kai','Samuel','Rafael','Jordan','Micah','Theo','Amir','Marcus','Owen','Julian','Ezra','Nicolas','Caleb','Leon','Daniel','Kofi','Xavier','Emmanuel','Sebastian','Jamal','Hugo'])[1+(s+p_slot*11)%32]||' '||(array['Bennett','Okafor','Morales','Chen','Baptiste','Reed','Diallo','Silva','Nguyen','Brooks','Haddad','Carter','Dubois','Patel','Rivera','Mensah','Walker','Kim','Santos','Wilson','Laurent','Garcia','Adeyemi','Morgan','Rossi','Pierre','Anderson','Ali','Flores','Johnson','Mendes','Thomas','Nakamura','Davis','Clarke','Joseph','Park','Martin','Gomez','Harris','N''Dour','Lopez','Lavoie','James','Ahmed','Foster','Costa','Brown','Sato','Wright','Desir','Robinson','Singh','Williams','Hernandez','Baker','Diaz','Scott','Lewis','King','Tremblay','Miller','Castillo','Taylor'])[1+(s+p_slot*17)%64],
 'skinTone',(array['#f1c9a5','#e1ab82','#c98c60','#ad704a','#855234','#593725'])[1+(get_byte(uuid_send(p_user),0)+p_slot*5)%6])
 from (select get_byte(uuid_send(p_user),0)*256+get_byte(uuid_send(p_user),1) s) x
$$;
create function endzone_private.endzone_ai_market_salary(p_position text,p_rating int,p_matches int) returns bigint language sql immutable strict set search_path='' as $$
 select (3000000::bigint+greatest(0,p_rating-40)::bigint*greatest(0,p_rating-40)*10000+least(p_matches,100)::bigint*250000)
 *case when p_position='QB' then 120 when p_position in ('K','P') then 85 else 100 end/100
$$;
revoke all on function endzone_private.endzone_ai_identity(uuid,int),endzone_private.endzone_ai_market_salary(text,int,int) from public,anon,authenticated;
create or replace function endzone_private.seed_roster(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare cap bigint;total bigint;n int;
begin
 select salary_cap_cents into cap from public.endzone_franchises where user_id=p_user for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 if exists(select 1 from public.endzone_roster_players where user_id=p_user) then return;end if;
 with template(ord,position,qty) as (values (1,'QB',2),(2,'RB',2),(3,'FB',1),(4,'WR',4),(5,'TE',2),(6,'OL',7),(7,'DL',4),(8,'LB',3),(9,'CB',3),(10,'S',2),(11,'K',1),(12,'P',1)),
 slots as (select row_number() over(order by t.ord,g.i)::int slot,t.position,g.i depth,greatest(50,65-(g.i-1)*3) rating from template t cross join lateral generate_series(1,t.qty) g(i))
 insert into public.endzone_roster_players(user_id,slot,position,name,rating,salary_cents,depth,skin_tone)
 select p_user,p.slot,p.position,j->>'name',p.rating,endzone_private.endzone_ai_market_salary(p.position,p.rating,0),p.depth,j->>'skinTone'
 from slots p cross join lateral endzone_private.endzone_ai_identity(p_user,p.slot) j;
 select count(*),coalesce(sum(salary_cents),0) into n,total from public.endzone_roster_players where user_id=p_user;
 if n<>32 or total>cap then raise exception 'INVALID_STARTING_ROSTER';end if;
end$$;
-- Only untouched placeholders, never an established identity, signed contract, or locked roster.
with candidates as (select p.user_id,p.slot,endzone_private.endzone_ai_identity(p.user_id,p.slot) j from public.endzone_roster_players p
 where p.name ~ '^(QB|RB|FB|WR|TE|OL|DL|LB|CB|S|K|P) [0-9]+$'
 and not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles a where a.coach_user=p.user_id and a.roster_slot=p.slot)
 and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot)
 and not exists(select 1 from endzone_private.endzone_match_roster_locks l where l.franchise_user=p.user_id))
update public.endzone_roster_players p set name=c.j->>'name',skin_tone=c.j->>'skinTone',salary_cents=endzone_private.endzone_ai_market_salary(p.position,p.rating,0)
from candidates c where p.user_id=c.user_id and p.slot=c.slot;
-- Cosmetic backfill does not rename or reset any existing AI identity.
update public.endzone_roster_players p set skin_tone=endzone_private.endzone_ai_identity(p.user_id,p.slot)->>'skinTone' where skin_tone is null;
create or replace function endzone_private.endzone_bound_roster_snapshot() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('revision',f.roster_revision,'capCents',f.salary_cap_cents,'reservedCents',coalesce((select sum(c.reserved_cents) from endzone_private.endzone_contracts c where c.coach_user=f.user_id),0),
 'players',coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'position',p.position,'name',coalesce(a.name,p.name),'rating',case when c.contract_id is null then p.rating else null end,'level',a.level,'salaryCents',p.salary_cents,'depth',p.depth,'skinTone',case when c.contract_id is null then p.skin_tone else null end,'matches',case when c.contract_id is null then coalesce(ap.matches,0) else null end,'marketSalaryCents',case when c.contract_id is null then endzone_private.endzone_ai_market_salary(p.position,p.rating,coalesce(ap.matches,0)) else null end,'human',c.contract_id is not null,'health',coalesce(a.health,p.health),'healthRevision',coalesce(a.health_revision,p.health_revision)) order by p.slot)
 from public.endzone_roster_players p left join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot left join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=p.user_id and ap.roster_slot=p.slot and c.contract_id is null where p.user_id=f.user_id),'[]'::jsonb))
 from public.endzone_franchises f where f.user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;

commit;

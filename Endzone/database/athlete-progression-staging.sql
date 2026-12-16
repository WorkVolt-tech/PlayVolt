-- P09 athlete allocation, isolated staging after franchise-records-staging.
begin;
create function endzone_private.athlete_base_attributes(p_position text) returns jsonb language sql immutable set search_path='' as $$
 select '{"stamina":50,"discipline":50,"durability":50,"confidence":50,"intelligence":50,"strength":50,"speed":50}'::jsonb ||
 case p_position
 when 'QB' then '{"throwPower":50,"throwAccuracy":50,"awareness":50,"acceleration":50}'::jsonb
 when 'RB' then '{"agility":50,"acceleration":50,"ballSecurity":50,"elusiveness":50}'::jsonb
 when 'FB' then '{"blocking":50,"power":50,"ballSecurity":50,"acceleration":50}'::jsonb
 when 'WR' then '{"catching":50,"routes":50,"jumping":50,"acceleration":50}'::jsonb
 when 'TE' then '{"catching":50,"blocking":50,"routes":50,"jumping":50}'::jsonb
 when 'OL' then '{"passBlocking":50,"runBlocking":50,"footwork":50,"awareness":50}'::jsonb
 when 'DL' then '{"passRush":50,"blockShedding":50,"tackling":50,"acceleration":50}'::jsonb
 when 'LB' then '{"tackling":50,"reaction":50,"pursuit":50,"coverage":50}'::jsonb
 when 'CB' then '{"coverage":50,"agility":50,"interception":50,"reaction":50}'::jsonb
 when 'S' then '{"awareness":50,"coverage":50,"tackling":50,"reaction":50}'::jsonb
 when 'K' then '{"kickPower":50,"kickAccuracy":50,"composure":50,"consistency":50}'::jsonb
 when 'P' then '{"kickPower":50,"placement":50,"consistency":50,"composure":50}'::jsonb
 else null end
$$;
revoke all on function endzone_private.athlete_base_attributes(text) from public,anon,authenticated;
alter table public.endzone_athletes
 add column attribute_points int not null default 20 check(attribute_points between 0 and 515),
 add column skill_points int not null default 0 check(skill_points between 0 and 198),
 add column attributes jsonb not null default '{}'::jsonb check(jsonb_typeof(attributes)='object'),
 add column progression_revision bigint not null default 0 check(progression_revision>=0);
update public.endzone_athletes set attributes=endzone_private.athlete_base_attributes(position),attribute_points=20+(level-1)*5,skill_points=(level-1)*2;
create function endzone_private.init_athlete_progress() returns trigger language plpgsql security definer set search_path='' as $$
begin new.attributes:=endzone_private.athlete_base_attributes(new.position);return new;end$$;
revoke all on function endzone_private.init_athlete_progress() from public,anon,authenticated;
create trigger endzone_init_athlete_progress before insert on public.endzone_athletes for each row execute function endzone_private.init_athlete_progress();
create function public.endzone_athlete_progress(p_slot int) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('position',position,'level',level,'xp',xp,'attributePoints',attribute_points,'skillPoints',skill_points,'attributes',attributes,'revision',progression_revision)
 from public.endzone_athletes where user_id=auth.uid() and slot=p_slot and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_athlete_progress(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_progress(int) to authenticated;
create function endzone_private.allocate_athlete(p_slot int,p_revision bigint,p_attribute text,p_amount int) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); a public.endzone_athletes%rowtype; cap int; current_value int;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or p_slot not between 1 and 3 or p_revision is null or p_revision<0 or p_attribute is null or char_length(p_attribute)>40 or p_amount is null or p_amount not between 1 and 50 then raise exception 'INVALID_ALLOCATION';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if a.progression_revision<>p_revision then raise exception 'STALE_PROGRESSION';end if;
 if not (endzone_private.athlete_base_attributes(a.position) ? p_attribute) then raise exception 'INVALID_ATTRIBUTE';end if;
 current_value:=(a.attributes->>p_attribute)::int;
 cap:=case when p_attribute in ('stamina','discipline','durability','confidence','intelligence','strength','speed') then 95 else 100 end;
 if current_value is null or current_value+p_amount>cap then raise exception 'ATTRIBUTE_CAP';end if;
 if a.attribute_points<p_amount then raise exception 'INSUFFICIENT_POINTS';end if;
 update public.endzone_athletes set attributes=jsonb_set(a.attributes,array[p_attribute],to_jsonb(current_value+p_amount),false),attribute_points=a.attribute_points-p_amount,progression_revision=a.progression_revision+1 where user_id=u and slot=p_slot;
 return a.progression_revision+1;
end$$;
revoke all on function endzone_private.allocate_athlete(int,bigint,text,int) from public,anon,authenticated;
grant execute on function endzone_private.allocate_athlete(int,bigint,text,int) to authenticated;
create function public.endzone_allocate_athlete(p_slot int,p_revision bigint,p_attribute text,p_amount int) returns bigint
language sql security invoker set search_path='' as $$select endzone_private.allocate_athlete(p_slot,p_revision,p_attribute,p_amount)$$;
revoke all on function public.endzone_allocate_athlete(int,bigint,text,int) from public,anon,authenticated;
grant execute on function public.endzone_allocate_athlete(int,bigint,text,int) to authenticated;
revoke insert,update,delete,truncate,references,trigger on public.endzone_athletes from public,anon,authenticated;
commit;

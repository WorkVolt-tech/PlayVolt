-- P09 profile staging, after athlete-progression-staging. Shared auth is unchanged.
begin;
create function endzone_private.athlete_profile_limits(p_position text)
returns table(min_h int,max_h int,min_w int,max_w int,default_h int,default_w int,styles text[])
language sql immutable set search_path='' as $$
 select v.min_h,v.max_h,v.min_w,v.max_w,v.default_h,v.default_w,v.styles
 from (values ('QB',175,210,75,125,191,100,array['pocket','deep-passer','mobile']),
 ('RB',165,195,75,120,180,95,array['power-runner','speed-runner','receiving-back']),
 ('FB',170,200,85,140,185,110,array['lead-blocker','short-yardage','utility-back']),
 ('WR',165,205,65,115,185,90,array['deep-route','precise-route','possession']),
 ('TE',180,215,90,145,195,115,array['blocking-end','receiving-end','balanced-end']),
 ('OL',180,215,110,180,195,145,array['pass-protection','run-blocking','balanced-line']),
 ('DL',175,215,100,180,193,130,array['edge-rush','run-defense','interior-rush']),
 ('LB',170,210,85,140,190,110,array['run-support','field-reader','coverage']),
 ('CB',165,200,65,115,181,88,array['man-coverage','zone-coverage','press']),
 ('S',165,205,70,125,185,95,array['deep-coverage','box-safety','ball-hawk']),
 ('K',165,200,65,115,182,85,array['distance','accuracy','pressure']),
 ('P',165,205,65,120,187,90,array['distance','placement','hang-time'])) v(pos,min_h,max_h,min_w,max_w,default_h,default_w,styles) where v.pos=p_position
$$;
revoke all on function endzone_private.athlete_profile_limits(text) from public,anon,authenticated;
alter table public.endzone_athletes
 add column height_cm int not null default 185 check(height_cm between 165 and 215),
 add column weight_kg int not null default 95 check(weight_kg between 65 and 180),
 add column jersey_number int not null default 1 check(jersey_number between 0 and 99),
 add column body_type text not null default 'balanced' check(body_type in ('lean','balanced','power')),
 add column hair_style text not null default 'short' check(hair_style in ('bald','short','curly','braids')),
 add column skin_tone text not null default '#a56e49' check(skin_tone in ('#f1c6a5','#c9966c','#a56e49','#794b36','#513325','#352219')),
 add column playing_style text not null default 'pocket';
update public.endzone_athletes a set height_cm=v.default_h,weight_kg=v.default_w,playing_style=v.styles[1]
 from (select p,lim.* from unnest(array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']) p cross join lateral endzone_private.athlete_profile_limits(p) lim) v where a.position=v.p;
create function endzone_private.init_athlete_profile() returns trigger language plpgsql security definer set search_path='' as $$
declare lim record;
begin
 select * into lim from endzone_private.athlete_profile_limits(new.position);
 if not found then raise exception 'INVALID_POSITION';end if;
 new.height_cm:=lim.default_h;new.weight_kg:=lim.default_w;new.playing_style:=lim.styles[1];
 return new;
end$$;
revoke all on function endzone_private.init_athlete_profile() from public,anon,authenticated;
create trigger endzone_init_athlete_profile before insert on public.endzone_athletes for each row execute function endzone_private.init_athlete_profile();
-- This routine creates the career and sets the profile in the same transaction.
-- The legacy create_career RPC retains valid defaults for backwards compatibility.
create function endzone_private.create_custom_athlete(p_name text,p_position text,p_slot int,p_height int,p_weight int,p_jersey int,p_body text,p_hair text,p_skin text,p_style text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); lim record;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_name is null or char_length(trim(p_name)) not between 2 and 40 or p_name ~ '[[:cntrl:]]' or p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_PROFILE';end if;
 select * into lim from endzone_private.athlete_profile_limits(p_position);
 if not found then raise exception 'INVALID_POSITION';end if;
 if p_height is null or p_height not between lim.min_h and lim.max_h or p_weight is null or p_weight not between lim.min_w and lim.max_w then raise exception 'INVALID_SIZE';end if;
 if p_jersey is null or p_jersey not between 0 and 99 then raise exception 'INVALID_JERSEY';end if;
 if p_body is null or p_body not in ('lean','balanced','power') or p_hair is null or p_hair not in ('bald','short','curly','braids') or p_skin is null or p_skin not in ('#f1c6a5','#c9966c','#a56e49','#794b36','#513325','#352219') or p_style is null or not(p_style=any(lim.styles)) then raise exception 'INVALID_PRESET';end if;
 perform endzone_private.create_career('athlete',p_name,'','#123456',p_position,p_slot);
 update public.endzone_athletes set height_cm=p_height,weight_kg=p_weight,jersey_number=p_jersey,body_type=p_body,hair_style=p_hair,skin_tone=p_skin,playing_style=p_style where user_id=u and slot=p_slot;
end$$;
revoke all on function endzone_private.create_custom_athlete(text,text,int,int,int,int,text,text,text,text) from public,anon,authenticated;
grant execute on function endzone_private.create_custom_athlete(text,text,int,int,int,int,text,text,text,text) to authenticated;
create function public.endzone_create_custom_athlete(p_name text,p_position text,p_slot int,p_height int,p_weight int,p_jersey int,p_body text,p_hair text,p_skin text,p_style text) returns void language sql security invoker set search_path='' as $$select endzone_private.create_custom_athlete(p_name,p_position,p_slot,p_height,p_weight,p_jersey,p_body,p_hair,p_skin,p_style)$$;
revoke all on function public.endzone_create_custom_athlete(text,text,int,int,int,int,text,text,text,text) from public,anon,authenticated;
grant execute on function public.endzone_create_custom_athlete(text,text,int,int,int,int,text,text,text,text) to authenticated;
create function public.endzone_athlete_profile(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('heightCm',height_cm,'weightKg',weight_kg,'jersey',jersey_number,'body',body_type,'hair',hair_style,'skin',skin_tone,'style',playing_style) from public.endzone_athletes where user_id=auth.uid() and slot=p_slot and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_athlete_profile(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_profile(int) to authenticated;
commit;

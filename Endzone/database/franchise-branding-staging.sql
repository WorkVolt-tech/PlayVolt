-- P08 cosmetic identity, apply after roster staging migration to isolated preview DB only.
begin;
alter table public.endzone_franchises
 add column branding_revision bigint not null default 0 check(branding_revision>=0),
 add column secondary_color text not null default '#071525' check(secondary_color ~ '^#[0-9a-fA-F]{6}$'),
 add column away_color text not null default '#ffffff' check(away_color ~ '^#[0-9a-fA-F]{6}$'),
 add column emblem text not null default 'shield' check(emblem in ('shield','bolt','star','wing','football')),
 add column uniform_style text not null default 'classic' check(uniform_style in ('classic','stripe','modern')),
 add column stadium_name text not null default 'Endzone Stadium' check(char_length(trim(stadium_name)) between 2 and 40),
 add column stadium_theme text not null default 'classic' check(stadium_theme in ('classic','urban','open'));
update public.endzone_franchises set away_color='#071525' where lower(color)=lower(away_color);
create function endzone_private.branding_default() returns trigger language plpgsql set search_path='' as $$
begin if lower(new.color)=lower(new.away_color) then new.away_color:=case when lower(new.color)='#ffffff' then '#071525' else '#ffffff' end;end if;return new;end$$;
revoke all on function endzone_private.branding_default() from public,anon,authenticated;
create trigger endzone_branding_defaults before insert on public.endzone_franchises for each row execute function endzone_private.branding_default();
alter table public.endzone_franchises add constraint endzone_uniform_distinct check(lower(color)<>lower(away_color));
create function public.endzone_branding_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',branding_revision,'name',name,'primary',color,'secondary',secondary_color,'away',away_color,'emblem',emblem,'uniform',uniform_style,'stadium',stadium_name,'theme',stadium_theme)
 from public.endzone_franchises where user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_branding_snapshot() from public,anon,authenticated;
grant execute on function public.endzone_branding_snapshot() to authenticated;
create function endzone_private.save_branding(p_revision bigint,p_name text,p_primary text,p_secondary text,p_away text,p_emblem text,p_uniform text,p_stadium text,p_theme text) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); rev bigint;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED'; end if;
 if p_revision is null or p_name is null or p_stadium is null or char_length(trim(p_name)) not between 2 and 40 or char_length(trim(p_stadium)) not between 2 and 40 or p_name ~ '[[:cntrl:]]' or p_stadium ~ '[[:cntrl:]]' then raise exception 'INVALID_NAME';end if;
 if p_primary is null or p_secondary is null or p_away is null or p_primary !~ '^#[0-9a-fA-F]{6}$' or p_secondary !~ '^#[0-9a-fA-F]{6}$' or p_away !~ '^#[0-9a-fA-F]{6}$' then raise exception 'INVALID_COLOR';end if;
 if lower(p_primary)=lower(p_away) then raise exception 'UNIFORM_CONFLICT';end if;
 if p_emblem is null or p_uniform is null or p_theme is null or p_emblem not in ('shield','bolt','star','wing','football') or p_uniform not in ('classic','stripe','modern') or p_theme not in ('classic','urban','open') then raise exception 'INVALID_PRESET';end if;
 select branding_revision into rev from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 if rev<>p_revision then raise exception 'STALE_BRANDING';end if;
 update public.endzone_franchises set name=trim(p_name),color=lower(p_primary),secondary_color=lower(p_secondary),away_color=lower(p_away),emblem=p_emblem,uniform_style=p_uniform,stadium_name=trim(p_stadium),stadium_theme=p_theme,branding_revision=rev+1 where user_id=u;
 return rev+1;
end$$;
revoke all on function endzone_private.save_branding(bigint,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function endzone_private.save_branding(bigint,text,text,text,text,text,text,text,text) to authenticated;
create function public.endzone_save_branding(p_revision bigint,p_name text,p_primary text,p_secondary text,p_away text,p_emblem text,p_uniform text,p_stadium text,p_theme text) returns bigint language sql security invoker set search_path='' as $$select endzone_private.save_branding(p_revision,p_name,p_primary,p_secondary,p_away,p_emblem,p_uniform,p_stadium,p_theme)$$;
revoke all on function public.endzone_save_branding(bigint,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.endzone_save_branding(bigint,text,text,text,text,text,text,text,text) to authenticated;
commit;

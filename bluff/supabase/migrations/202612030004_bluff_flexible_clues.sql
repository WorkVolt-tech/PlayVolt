-- Favor valid creative clues over strict vocabulary matching. The previous
-- lexicon stays available for advisory UI feedback only. No secret-dependent
-- rejection, and no changes to the existing fixed-dictionary chat censor.
create function bluff_private.bluff_clue_signature(value text) returns text
language sql stable set search_path=pg_catalog,bluff_private as $$
 select coalesce(string_agg(
 case
 when t ~ '^[a-z]+$' and length(t)>4 and right(t,3)='ies'
   and exists(select 1 from bluff_clue_dictionary d where d.term=left(t,-3)||'y') then left(t,-3)||'y'
 when t ~ '^[a-z]+$' and length(t)>4 and t ~ '(ches|shes|sses|xes|zes)$'
   and exists(select 1 from bluff_clue_dictionary d where d.term=left(t,-2)) then left(t,-2)
 when t ~ '^[a-z]+$' and length(t)>3 and right(t,1)='s' and right(t,2)<>'ss'
   and exists(select 1 from bluff_clue_dictionary d where d.term=left(t,-1)) then left(t,-1)
 else t end,' ' order by ord),'')
 from regexp_split_to_table(lower(regexp_replace(normalize(coalesce(value,''),NFKD),'[̀-ͯ]','','g')),'[^[:alnum:]]+') with ordinality s(t,ord)
 where t<>''
$$;
revoke all on function bluff_private.bluff_clue_signature(text) from public,anon,authenticated;

create or replace function bluff_private.bluff_clue_error(assigned text,role_name text,chaos_name text,objective_name text,clue text,previous text default null) returns text
language plpgsql stable set search_path=pg_catalog,bluff_private as $$
declare cleaned text:=btrim(coalesce(clue,'')); sig text; compact text;
begin
 if char_length(cleaned) not between 1 and 80 then return 'Enter a word or short phrase (1–80 characters).';end if;
 if cleaned !~ '[[:alnum:]]' then return 'Enter a clue containing a letter or number.';end if;
 if bluff_censor(cleaned)<>normalize(cleaned,NFKC) then return 'That clue contains a protected game word. Choose another.';end if;
 sig:=bluff_clue_signature(cleaned);
 compact:=replace(sig,' ','');
 -- Reject only recognizable keyboard mashing and a long single-letter run.
 -- Unknown real words, names, numbers, slang and other languages are allowed.
 if compact ~ '^(asdfgh(jkl)?|qwerty(uiop)?|zxcvbn(m)?|qazwsx|123qwe)$' or compact ~ '^([a-z])\1{5,}$' then return 'Enter a meaningful clue instead of keyboard mashing.';end if;
 if previous is not null and sig=bluff_clue_signature(previous) then return 'Use a different clue from your first submission.';end if;
 -- Never reject a clue based on unfamiliar vocabulary or its semantic relation.
 return null;
end $$;
revoke all on function bluff_private.bluff_clue_error(text,text,text,text,text,text) from public,anon,authenticated;
notify pgrst,'reload schema';

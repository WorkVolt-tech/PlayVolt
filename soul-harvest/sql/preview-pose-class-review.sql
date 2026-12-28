-- REVIEW ONLY. Not installed. Needs the owner's explicit approval before it is applied to the shared database.
-- Lets duel opponents, and party members on the database relay, see each other's class back piece.
-- It adds one checked, cosmetic field ("cls") to the two existing field allowlists. No tables, data, grants,
-- gameplay, rewards or limits change. Older clients ignore the field; unknown values become null.
-- The live definitions are patched in place, and the script stops without changing anything if they are not as expected.
begin;
do $migration$
declare
 rec record; def text; patched text;
 classes constant text:='(''gravewarden'',''duskrunner'',''soulweaver'',''soulreaver'',''bloodsovereign'',''voidlord'')';
begin
 for rec in select * from (values
   ('soul_harvest_private.sync_pose(jsonb)','pose_in'),
   ('soul_harvest_private.duel_appearance(jsonb)','appearance')) as t(fn,arg)
 loop
   def:=pg_get_functiondef(rec.fn::regprocedure);
   if position('''cls''' in def)>0 then raise notice '% already has cls',rec.fn; continue; end if;
   declare
     needle text:=format('then %s->>''evolution'' else null end)',rec.arg);
   begin
     if (length(def)-length(replace(def,needle,'')))/length(needle)<>1 then
       raise exception 'Unexpected definition of %, nothing changed',rec.fn; end if;
     patched:=replace(def,needle,format('then %1$s->>''evolution'' else null end,''cls'',case when %1$s->>''cls'' in %2$s then %1$s->>''cls'' else null end)',rec.arg,classes));
     execute patched;
   end;
 end loop;
end $migration$;
commit;
-- Rollback: run the same replacement in reverse, or restore both functions from sql/preview-party-visuals-review.sql
-- and the definitions saved from pg_get_functiondef immediately before installing.

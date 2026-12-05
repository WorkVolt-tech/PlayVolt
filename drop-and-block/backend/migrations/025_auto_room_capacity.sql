-- Size the board to actual starters, not room capacity. Applies only at
-- the lobby -> playing transition; existing active matches remain unchanged.
do $migration$
declare d text; marker text; replacement text;
begin
 d:=pg_get_functiondef('public.drop_block_action(text,text,jsonb)'::regprocedure);
 marker:='set status=''playing'',win_length=case when v_room.mode=''team'' or v_count<=3 then 4 else 3 end,';
 replacement:='set status=''playing'',win_length=case when v_room.mode=''team'' or v_count<=3 then 4 else 3 end,
       width=case when v_count=2 then 7 when v_count<=4 then 9 when v_count<=6 then 12 else 14 end,
       height=case when v_count=2 then 6 when v_count<=4 then 8 when v_count<=6 then 9 else 10 end,
       board=to_jsonb(array_fill(0,array[case when v_count=2 then 42 when v_count<=4 then 72 when v_count<=6 then 108 else 140 end])),';
 if strpos(d,marker)=0 then raise exception 'Unexpected match start definition'; end if;
 execute replace(d,marker,replacement);
end $migration$;

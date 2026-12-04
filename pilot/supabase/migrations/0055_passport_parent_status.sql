-- Reserved revision checkpoint: passports remain binary (incomplete/completed).
-- The former parent-signature draft was never deployed. Do not add a third state.
begin;
do $$
declare source text;signature text;
begin
 foreach signature in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
 source:=pg_get_functiondef(signature::regprocedure);
 if position($n$''schema_revision'',54$n$ in source)=0 then raise exception 'Unexpected export revision';end if;
 execute replace(source,$n$''schema_revision'',54$n$,$n$''schema_revision'',55$n$);
 end loop;
end;$$;
commit;

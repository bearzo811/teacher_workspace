-- Administrative reset acts on behalf of the classroom owner. Keep teacher-scoped
-- configuration references owned by that teacher; the separate developer event
-- is the authoritative record of the real administrator who executed the reset.
-- This avoids preventing an administrator's later account erasure because of
-- references from another teacher's retained class history. No JWT impersonation.
begin;
do $$
declare definition text;
begin
 definition:=pg_get_functiondef('public.execute_pilot_developer_reset(uuid,uuid,text,text)'::regprocedure);
 if position('using room.id,who,stamp' in definition)=0 or position('values(room.id,shop.version+1,false,who)' in definition)=0 or position('actor_id=who,updated_at=stamp' in definition)=0 then raise exception 'Unexpected reset attribution definition';end if;
 definition:=replace(definition,'using room.id,who,stamp','using room.id,room.owner_id,stamp');
 definition:=replace(definition,'values(room.id,shop.version+1,false,who)','values(room.id,shop.version+1,false,room.owner_id)');
 definition:=replace(definition,'actor_id=who,updated_at=stamp','actor_id=room.owner_id,updated_at=stamp');
 execute definition;
end $$;
notify pgrst,'reload schema';
commit;

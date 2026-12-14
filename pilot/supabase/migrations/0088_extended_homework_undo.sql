-- Keep the original same-device, same-day, revision and attendance guards.
-- Cancellation must use the student's effective deadline, just like submission.
begin;
do $$
declare definition text;needle text:='and a.due_day=today and pilot_private.is_school_day(t.id,today)';
begin
 definition:=pg_get_functiondef('public.undo_pilot_display_homework(text,uuid,uuid)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Unexpected homework undo definition';end if;
 execute replace(definition,needle,'and pilot_private.homework_due(a.class_id,a.id,target_student,a.due_day)=today and pilot_private.is_school_day(t.id,today)');
end $$;
commit;

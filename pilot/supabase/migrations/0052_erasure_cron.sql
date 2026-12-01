-- Install only after explicit authorization of the 30-day irreversible purge.
-- Does not create any deletion request or change any existing class/account.
begin;
create extension if not exists pg_cron;
select cron.schedule('pilot-expired-erasure','15 19 * * *',$job$select pilot_private.purge_expired_erasure();$job$);
commit;

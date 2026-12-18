drop policy if exists "Signed-in members can clear all entries" on public.entries;
revoke delete on public.entries from authenticated;

create extension if not exists pg_cron with schema pg_catalog;

delete from public.entries
where entry_date < (now() at time zone 'UTC')::date;

do $$
declare
  existing_job record;
begin
  for existing_job in
    select jobid
    from cron.job
    where jobname = 'daily-gratitude-entry-cleanup'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;

  perform cron.schedule(
    'daily-gratitude-entry-cleanup',
    '0 0 * * *',
    $job$
      delete from public.entries
      where entry_date < (now() at time zone 'UTC')::date;
    $job$
  );
end;
$$;

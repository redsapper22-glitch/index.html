drop policy if exists "Signed-in members can clear all entries" on public.entries;

create policy "Signed-in members can clear all entries"
  on public.entries for delete to authenticated
  using (true);

grant delete on public.entries to authenticated;

do $$
declare
  cleanup_job_id bigint;
begin
  if to_regclass('cron.job') is not null then
    execute
      'select jobid from cron.job where jobname = $1'
      into cleanup_job_id
      using 'daily-gratitude-entry-cleanup';

    if cleanup_job_id is not null then
      execute 'select cron.unschedule($1)' using cleanup_job_id;
    end if;
  end if;
end;
$$;

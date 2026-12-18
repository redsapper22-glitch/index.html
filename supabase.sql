create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create index entries_by_date on public.entries (entry_date, created_at);

create function public.create_gratitude_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Group member'
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created_gratitude_profile
  after insert on auth.users
  for each row execute procedure public.create_gratitude_profile();

alter table public.profiles enable row level security;
alter table public.entries enable row level security;

create policy "Signed-in members can read profiles"
  on public.profiles for select to authenticated
  using (true);

create policy "Members can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Signed-in members can read entries"
  on public.entries for select to authenticated
  using (true);

create policy "Members can add their own entries"
  on public.entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Members can edit their own entries"
  on public.entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, update on public.profiles to authenticated;
grant select, insert, update on public.entries to authenticated;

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

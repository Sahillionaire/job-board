-- One-person job board. Only emails in allowed_users can read or write anything.
create table public.allowed_users (email text primary key);

create table public.companies (
  id bigint generated always as identity primary key,
  name text not null,
  ats text not null check (ats in ('greenhouse', 'lever', 'lever-eu', 'ashby')),
  token text not null,
  active boolean not null default true,
  added_at timestamptz not null default now(),
  last_checked_at timestamptz,
  last_ok_at timestamptz,
  last_error text,
  total_jobs integer,
  empty_streak integer not null default 0,
  unique (ats, token)
);

create table public.jobs (
  id bigint generated always as identity primary key,
  company_id bigint not null references public.companies (id) on delete cascade,
  external_id text not null,
  title text not null,
  location text not null default '',
  department text,
  url text not null check (url like 'https://%'),
  description text not null default '',
  posted_at timestamptz,
  content_hash text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  changed_at timestamptz,
  closed_at timestamptz,
  unique (company_id, external_id)
);
create index jobs_open_idx on public.jobs (posted_at desc nulls last) where closed_at is null;

create function public.is_allowed_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.allowed_users
    where lower(email) = lower(auth.jwt() ->> 'email')
  )
$$;

alter table public.allowed_users enable row level security;
alter table public.companies enable row level security;
alter table public.jobs enable row level security;

create policy "owner manages companies" on public.companies for all to authenticated
  using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "owner manages jobs" on public.jobs for all to authenticated
  using (public.is_allowed_user()) with check (public.is_allowed_user());

revoke all on public.allowed_users, public.companies, public.jobs from anon, authenticated;
grant select, insert, update, delete on public.companies, public.jobs to authenticated;
grant all on public.allowed_users, public.companies, public.jobs to service_role;

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

create table if not exists public.links (
  id bigint generated always as identity primary key,
  name text not null,
  url text not null,
  description text,
  category text not null default '未分类',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;
alter table public.links enable row level security;

drop policy if exists "Users can read own role" on public.user_roles;
create policy "Users can read own role"
  on public.user_roles
  for select
  using (auth.uid() = user_id);

drop policy if exists "Anyone can read links" on public.links;
create policy "Anyone can read links"
  on public.links
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Only admin can insert links" on public.links;
create policy "Only admin can insert links"
  on public.links
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.user_roles
      where user_roles.user_id = auth.uid()
        and user_roles.role = 'admin'
    )
  );

-- Optional: grant admin role after target user exists in auth.users.
-- Method A (recommended): by email (returns 0 rows if user not found, no error)
-- insert into public.user_roles (user_id, role)
-- select id, 'admin' from auth.users where email = 'admin@your-company.com'
-- on conflict (user_id) do update set role = excluded.role;

-- Method B: by known user id (replace with real UUID from auth.users)
-- insert into public.user_roles (user_id, role)
-- values ('<REAL_AUTH_USER_UUID>', 'admin')
-- on conflict (user_id) do update set role = excluded.role;

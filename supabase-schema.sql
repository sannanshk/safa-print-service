-- SAFA PRINT SERVICE: run this in Supabase SQL Editor.
-- First create your own admin user through Supabase Authentication > Users > Add user.
-- Then replace admin@example.com below with that exact email and run the final INSERT.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text not null default '',
  role text not null check (role in ('admin','operator')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- SECURITY DEFINER avoids recursive RLS checks when an admin policy checks admin status.
create or replace function public.is_active_safa_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

revoke all on function public.is_active_safa_admin() from public;
grant execute on function public.is_active_safa_admin() to authenticated;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select to authenticated
using (auth.uid() = id);

drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles"
on public.profiles for select to authenticated
using (public.is_active_safa_admin());

drop policy if exists "Admins can update operator profiles" on public.profiles;
create policy "Admins can update operator profiles"
on public.profiles for update to authenticated
using (public.is_active_safa_admin() and role = 'operator')
with check (public.is_active_safa_admin() and role = 'operator');

-- Bootstrap the first admin after creating the Auth user:
insert into public.profiles (id,email,full_name,role,is_active)
select id,email,'SAFA Administrator','admin',true
from auth.users
where lower(email)=lower('admin@example.com')
on conflict (id) do update
set role='admin', is_active=true;

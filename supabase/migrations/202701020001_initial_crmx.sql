-- CRM-X tenant database bootstrap
-- Apply this migration to EACH customer's Supabase project.
-- The first authenticated user to call crm_claim_workspace_owner() becomes owner.

create table if not exists public.crm_workspace_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz not null default now()
);

create table if not exists public.crm_workspace_state (
  id text primary key default 'main' check (id = 'main'),
  data jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.crm_workspace_members enable row level security;
alter table public.crm_workspace_state enable row level security;

-- SECURITY DEFINER avoids recursive RLS evaluation when policies check membership.
create or replace function public.crm_is_workspace_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $
  select exists (
    select 1
    from public.crm_workspace_members
    where user_id = (select auth.uid())
  );
$;

revoke all on function public.crm_is_workspace_member() from public;
grant execute on function public.crm_is_workspace_member() to authenticated;

create policy "Members can read workspace membership"
  on public.crm_workspace_members for select
  to authenticated
  using ((select public.crm_is_workspace_member()));

create policy "Members can read workspace state"
  on public.crm_workspace_state for select
  to authenticated
  using ((select public.crm_is_workspace_member()));

create policy "Members can insert workspace state"
  on public.crm_workspace_state for insert
  to authenticated
  with check ((select public.crm_is_workspace_member()));

create policy "Members can update workspace state"
  on public.crm_workspace_state for update
  to authenticated
  using ((select public.crm_is_workspace_member()))
  with check ((select public.crm_is_workspace_member()));

create or replace function public.crm_claim_workspace_owner()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
begin
  perform pg_advisory_xact_lock(hashtext('crm-x-workspace-owner-claim'));

  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  if exists (select 1 from public.crm_workspace_members) then
    raise exception 'Workspace already has an owner. Ask an administrator for access.';
  end if;

  insert into public.crm_workspace_members(user_id, role)
  values (caller_id, 'owner')
  on conflict (user_id) do nothing;

  insert into public.crm_workspace_state(id, data)
  values ('main', jsonb_build_object(
    'brand', 'CRM-X',
    'theme', 'light',
    'accent', '#16a36a',
    'pipelines', '[]'::jsonb,
    'deals', '[]'::jsonb,
    'companies', '[]'::jsonb,
    'companyNotes', '[]'::jsonb,
    'dealNotes', '[]'::jsonb,
    'contacts', '[]'::jsonb,
    'contactTags', '[]'::jsonb,
    'products', '[]'::jsonb,
    'tasks', '[]'::jsonb,
    'users', '[]'::jsonb,
    'auditLog', '[]'::jsonb
  ))
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.crm_claim_workspace_owner() from public;
grant execute on function public.crm_claim_workspace_owner() to authenticated;

grant select on public.crm_workspace_members to authenticated;
grant select, insert, update on public.crm_workspace_state to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'crm_workspace_state'
  ) then
    alter publication supabase_realtime add table public.crm_workspace_state;
  end if;
end;
$$;

create table if not exists public.training_memos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.training_memos enable row level security;

revoke all privileges on table public.training_memos
  from public, anon, authenticated;

grant select on table public.training_memos to service_role;

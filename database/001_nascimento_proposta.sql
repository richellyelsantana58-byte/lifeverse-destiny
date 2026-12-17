-- PROPOSTA (Fase 4). NÃO aplicada em nenhum projeto.
create table public.families (
  id uuid primary key default gen_random_uuid(),
  surname text not null,
  social_class text not null check (social_class in ('miseravel','pobre','baixa','media','media_alta','rico','milionario','bilionario','nobreza')),
  created_at timestamptz not null default now()
);
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  -- UNIQUE: um único nascimento por conta, mesmo com requisições simultâneas
  user_id uuid unique references auth.users(id) on delete set null,
  family_id uuid not null references public.families(id),
  first_name text not null,
  father_name text,
  mother_name text,
  birthplace text not null,
  traits jsonb not null default '{}',
  born_at timestamptz not null default now(),
  died_at timestamptz
);
create table public.ledger (
  id bigint generated always as identity primary key,
  character_id uuid not null references public.characters(id),
  amount bigint not null check (amount <> 0),
  reason text not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create table public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','moderator','editor'))
);
create unique index only_one_owner on public.admin_roles (role) where role = 'owner';
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid, action text not null, detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.families enable row level security;
alter table public.characters enable row level security;
alter table public.ledger enable row level security;
alter table public.admin_roles enable row level security;
alter table public.audit_log enable row level security;

-- Sem políticas de escrita: o cliente não insere nem altera; só o servidor (chave secreta).
create policy own_character on public.characters for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_family on public.families for select to authenticated
  using (id in (select family_id from public.characters where user_id = (select auth.uid())));
create policy own_ledger on public.ledger for select to authenticated
  using (character_id in (select id from public.characters where user_id = (select auth.uid())));

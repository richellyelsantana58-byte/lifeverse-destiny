create schema if not exists private;
revoke all on schema private from anon, authenticated;

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  -- UNIQUE: um único nascimento por conta, mesmo com requisições simultâneas
  user_id uuid unique references auth.users(id) on delete set null,
  first_name text not null,
  surname text not null,
  father_name text,
  mother_name text,
  family_kind text not null,
  social_class text not null,
  initial_wealth bigint not null check (initial_wealth >= 0),
  birthplace text not null,
  traits jsonb not null,
  story text not null,
  born_at timestamptz not null default now(),
  died_at timestamptz
);
create table public.consents (
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);
-- Impede renascer excluindo a conta e cadastrando o mesmo e-mail (guarda só o hash).
create table private.birth_registry (email_hash text primary key, created_at timestamptz not null default now());

alter table public.characters enable row level security;
alter table public.consents enable row level security;
alter table private.birth_registry enable row level security;

revoke all on public.characters, public.consents from anon, authenticated;
grant select on public.characters, public.consents to authenticated;
create policy own_character on public.characters for select to authenticated using (user_id = (select auth.uid()));
create policy own_consent on public.consents for select to authenticated using (user_id = (select auth.uid()));

create function private.pick(options text[]) returns text language sql volatile set search_path = '' as
$$ select options[1 + floor(random() * array_length(options, 1))::int] $$;

create function public.be_born(terms_version text) returns public.characters
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  u record;
  c public.characters;
  roll double precision := random();
  kind text; klass text; wealth bigint; place text; origin text;
  fname text; sname text; father text; mother text; hash text;
begin
  if uid is null then raise exception 'NAO_AUTENTICADO'; end if;
  select email, email_confirmed_at into u from auth.users where id = uid;
  if u.email_confirmed_at is null then raise exception 'EMAIL_NAO_CONFIRMADO'; end if;
  if terms_version is distinct from '2026-12' then raise exception 'TERMOS_DESATUALIZADOS'; end if;

  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into c from public.characters where user_id = uid;
  if found then return c; end if;  -- repetir o pedido nunca sorteia de novo

  hash := encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex');
  insert into private.birth_registry(email_hash) values (hash) on conflict do nothing;
  if not found then raise exception 'NASCIMENTO_JA_USADO'; end if;

  -- probabilidades: humilde 30, média 28, comerciantes 14, guerreiros 12, desconhecida 9, rica 5, nobre 2
  if roll < 0.30 then kind := 'Família humilde'; klass := private.pick(array['miseravel','pobre','baixa']); wealth := 10 + floor(random()*290);
  elsif roll < 0.58 then kind := 'Família de classe média'; klass := private.pick(array['media','media','media_alta']); wealth := 1000 + floor(random()*9000);
  elsif roll < 0.72 then kind := 'Família de comerciantes'; klass := private.pick(array['media','media_alta','rico']); wealth := 3000 + floor(random()*27000);
  elsif roll < 0.84 then kind := 'Família de guerreiros'; klass := private.pick(array['baixa','media']); wealth := 500 + floor(random()*4500);
  elsif roll < 0.93 then kind := 'Família desconhecida'; klass := private.pick(array['miseravel','pobre']); wealth := floor(random()*50);
  elsif roll < 0.98 then kind := 'Família extremamente rica'; klass := private.pick(array['rico','milionario','milionario','bilionario']); wealth := 100000 + floor(random()*900000);
  else kind := 'Família nobre'; klass := 'nobreza'; wealth := 80000 + floor(random()*420000);
  end if;

  fname := private.pick(array['Ayla','Bento','Caio','Dalila','Elias','Flora','Gael','Helena','Iago','Jade','Kauê','Lara','Miguel','Nina','Otto','Pietra','Ravi','Sofia','Theo','Yara']);
  sname := private.pick(array['Aurora','Barros','Carvalho','Drummond','Estrela','Ferraz','Guerra','Lins','Monteiro','Nogueira','Paiva','Rocha','Sampaio','Valente','Vidal']);
  if kind <> 'Família desconhecida' then
    father := private.pick(array['André','Breno','Cícero','Davi','Heitor','Joaquim','Lucas','Raul','Samuel','Vítor']) || ' ' || sname;
    mother := private.pick(array['Alice','Beatriz','Cecília','Dandara','Isadora','Lívia','Marina','Olívia','Rosa','Vitória']) || ' ' || sname;
  end if;
  place := private.pick(array['Vila Aurora','Porto das Brumas','Alto da Serra','Bosque Antigo','Cidadela do Norte']);
  origin := case kind
    when 'Família desconhecida' then 'Um bebê apareceu em ' || place || '; ninguém sabe de onde veio, e a vila lhe deu um sobrenome.'
    when 'Família nobre' then 'Nasceu sob os sinos do castelo, numa linhagem antiga de ' || place || '.'
    when 'Família humilde' then 'Nasceu numa casa pequena de ' || place || ', onde nada sobrava além de esperança.'
    else 'Nasceu em ' || place || ', numa ' || lower(kind) || ' conhecida pelos vizinhos.' end;

  insert into public.characters(user_id, first_name, surname, father_name, mother_name, family_kind, social_class, initial_wealth, birthplace, story, traits)
  values (uid, fname, sname, father, mother, kind, klass, wealth, place, origin, jsonb_build_object(
    'olhos', private.pick(array['castanhos','pretos','verdes','azuis','âmbar']),
    'cabelo', private.pick(array['preto','castanho','loiro','ruivo','prateado']),
    'personalidade', private.pick(array['corajosa','curiosa','reservada','gentil','ambiciosa','leal']),
    'potencial_magico', 1 + floor(power(random(), 2) * 100)::int,
    'afinidade', private.pick(array['fogo','água','terra','ar','luz','sombra']),
    'modelo', private.pick(array['knight','mage','rogue','barbarian'])))
  returning * into c;
  insert into public.consents(user_id, version) values (uid, terms_version) on conflict do nothing;
  return c;
end $$;

-- Exclusão da conta: apaga login, e-mail e consentimentos; o personagem fica sem vínculo (história do mundo).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.be_born(text), public.delete_my_account() from public, anon;
grant execute on function public.be_born(text), public.delete_my_account() to authenticated;
revoke execute on function private.pick(text[]) from public;

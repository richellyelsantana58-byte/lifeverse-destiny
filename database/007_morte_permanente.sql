
-- Morte permanente, legado e renascimento. A nova roleta só existe após morrer ou pagando muito caro.
alter table public.characters add column if not exists died_cause text;
create table private.past_lives (id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null, name text not null, level int not null, char_class text, cause text not null, born_at timestamptz, died_at timestamptz not null default now());
create table private.rebirth_tokens (user_id uuid primary key references auth.users(id) on delete cascade, reason text not null, created_at timestamptz not null default now());
alter table private.past_lives enable row level security; alter table private.rebirth_tokens enable row level security;
create table public.settings (key text primary key, value jsonb not null);
alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated; grant select on public.settings to authenticated;
create policy settings_read on public.settings for select to authenticated using (true);
insert into public.settings values ('permadeath', 'true'), ('reroll_price', '1000000'), ('reroll_min_days', '30');

create function private.end_life(c public.characters, cause text, grant_token boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.past_lives(user_id, character_id, name, level, char_class, cause, born_at) values (c.user_id, c.id, c.first_name || ' ' || c.surname, c.level, c.char_class, cause, c.born_at);
  if grant_token then insert into private.rebirth_tokens(user_id, reason) values (c.user_id, cause) on conflict (user_id) do nothing; end if;
  update public.characters set died_at = now(), died_cause = cause, user_id = null where id = c.id;
end $$;

-- Morte em combate relatada pelo cliente. Só prejudica o próprio jogador; falhas técnicas nunca chamam esta função.
create function public.die() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); on_ boolean := coalesce((select (value)::text::boolean from public.settings where key = 'permadeath'), true);
begin
  if not on_ then raise exception 'MORTE_DESATIVADA'; end if;
  if now() - c.born_at < interval '30 seconds' then raise exception 'PROTECAO_DE_NASCIMENTO'; end if;
  perform private.end_life(c, 'combate', true);
  return jsonb_build_object('dead', true, 'name', c.first_name || ' ' || c.surname, 'level', c.level);
end $$;

-- Renascimento pago: preço altíssimo (moedas fictícias) e espera mínima desde o nascimento.
create function public.rebirth_by_payment() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); price bigint := coalesce((select (value)::text::bigint from public.settings where key = 'reroll_price'), 1000000);
  days int := coalesce((select (value)::text::int from public.settings where key = 'reroll_min_days'), 30); bal bigint;
begin
  if now() - c.born_at < make_interval(days => days) then raise exception 'RENASCER_EM_ESPERA'; end if;
  bal := (private.state(c.id) ->> 'balance')::bigint;
  if bal < price then raise exception 'SALDO_INSUFICIENTE'; end if;
  insert into public.ledger(character_id, amount, reason) values (c.id, -price, 'renascimento pago');
  perform private.end_life(c, 'renascimento pago', true);
  return jsonb_build_object('dead', true, 'name', c.first_name || ' ' || c.surname, 'level', c.level);
end $$;

create function public.my_past_lives() returns jsonb language sql security definer stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'level', level, 'class', char_class, 'cause', cause, 'born_at', born_at, 'died_at', died_at) order by died_at desc), '[]')
  from private.past_lives where user_id = auth.uid() $$;
create function public.can_be_reborn() returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from private.rebirth_tokens where user_id = auth.uid()) $$;

-- be_born: primeiro nascimento usa o registro por e-mail; renascimento exige um token (morte ou pagamento).
create or replace function public.be_born(terms_version text) returns public.characters language plpgsql security definer set search_path = '' as $$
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
  if found then return c; end if;

  if exists (select 1 from private.past_lives where user_id = uid) then
    delete from private.rebirth_tokens where user_id = uid;
    if not found then raise exception 'NASCIMENTO_JA_USADO'; end if;
  else
    hash := encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex');
    insert into private.birth_registry(email_hash) values (hash) on conflict do nothing;
    if not found then raise exception 'NASCIMENTO_JA_USADO'; end if;
  end if;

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

revoke execute on function public.die(), public.rebirth_by_payment(), public.my_past_lives(), public.can_be_reborn() from public, anon;
grant execute on function public.die(), public.rebirth_by_payment(), public.my_past_lives(), public.can_be_reborn() to authenticated;
revoke execute on function private.end_life(public.characters, text, boolean) from public, anon, authenticated;

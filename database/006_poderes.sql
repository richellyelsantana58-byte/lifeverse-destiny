create table public.power_ranks (code text primary key, name text not null, weight numeric not null check (weight >= 0), sort int not null, color text not null);
insert into public.power_ranks values ('D-','Básico',30,1,'#9aa3b2'),('D','Comum',24,2,'#c9d1dc'),('C','Incomum',18,3,'#6fdc8c'),('B','Raro',12,4,'#4aa8ff'),
 ('A','Épico',8,5,'#b36bff'),('S','Lendário',5,6,'#ffb938'),('SS','Mítico',2.5,7,'#ff5a5a'),('SSS','Divino',0.5,8,'#fff3a8');
create table public.series (id bigint generated always as identity primary key, name text unique not null, inspired_by text, licensed boolean not null default false, active boolean not null default true);
create table public.archetypes (id bigint generated always as identity primary key, series_id bigint not null references public.series(id) on delete cascade, name text not null, inspired_by text, unique (series_id, name));
create table public.powers (id bigint generated always as identity primary key, archetype_id bigint references public.archetypes(id) on delete set null, name text unique not null, description text not null,
  rank text not null references public.power_ranks(code), element text not null, color text not null, effect text not null default 'padrao', weight numeric not null default 1 check (weight >= 0),
  active boolean not null default true, event_id text, created_at timestamptz not null default now());
create table public.power_abilities (id bigint generated always as identity primary key, power_id bigint not null references public.powers(id) on delete cascade, name text not null,
  form text not null check (form in ('ability','transformation','evolution','ultimate')), kind text not null check (kind in ('melee','bolt','nova','volley','heal','buff')),
  unlock_mastery int not null check (unlock_mastery between 1 and 30), mult numeric not null, cost int not null, cooldown numeric not null, radius numeric not null default 0, range numeric not null default 0,
  duration numeric not null default 0, color text not null, anim text not null, description text);
create table public.character_powers (character_id uuid primary key references public.characters(id) on delete cascade, power_id bigint not null references public.powers(id) on delete restrict, mastery_xp int not null default 0, drawn_at timestamptz not null default now());
create table public.power_draws (id bigint generated always as identity primary key, user_id uuid, character_id uuid, rank text not null, power_id bigint not null, rank_roll numeric, created_at timestamptz not null default now());
create table public.audit_log (id bigint generated always as identity primary key, actor uuid, action text not null, detail jsonb not null default '{}', created_at timestamptz not null default now());
alter table public.power_ranks enable row level security; alter table public.series enable row level security; alter table public.archetypes enable row level security; alter table public.powers enable row level security;
alter table public.power_abilities enable row level security; alter table public.character_powers enable row level security; alter table public.power_draws enable row level security; alter table public.audit_log enable row level security;
revoke all on public.power_ranks, public.series, public.archetypes, public.powers, public.power_abilities, public.character_powers, public.power_draws, public.audit_log from anon, authenticated;
grant select on public.power_ranks, public.character_powers to authenticated;
create policy ranks_read on public.power_ranks for select to authenticated using (true);
create policy own_power on public.character_powers for select to authenticated using (character_id in (select id from public.characters where user_id = (select auth.uid())));

create function private.mastery(xp int) returns int language sql immutable set search_path = '' as $$ select least(30, 1 + xp / 60) $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = 'srichellyel@gmail.com' and u.email_confirmed_at is not null)
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$;
create function private.admin_only() returns void language plpgsql security definer set search_path = '' as $$
begin if not private.is_admin() then raise exception 'SEM_PERMISSAO'; end if; end $$;
create function private.audit(action text, detail jsonb) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log(actor, action, detail) values (auth.uid(), action, detail) $$;

create function public.my_power() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); cp public.character_powers; p public.powers; rk public.power_ranks; m int;
begin
  select * into cp from public.character_powers where character_id = c.id;
  if not found then return jsonb_build_object('power', null); end if;
  select * into p from public.powers where id = cp.power_id; select * into rk from public.power_ranks where code = p.rank; m := private.mastery(cp.mastery_xp);
  return jsonb_build_object('power', jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description, 'element', p.element, 'color', p.color, 'effect', p.effect),
    'rank', jsonb_build_object('code', rk.code, 'name', rk.name, 'color', rk.color), 'mastery', m, 'mastery_xp', cp.mastery_xp,
    'abilities', coalesce((select jsonb_agg(to_jsonb(a) - 'power_id' order by a.unlock_mastery) from public.power_abilities a where a.power_id = p.id), '[]'));
end $$;

create function public.draw_power() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); total numeric; roll numeric; acc numeric := 0; chosen text; r record; p public.powers;
begin
  perform pg_advisory_xact_lock(hashtext('draw' || c.id::text));
  if exists (select 1 from public.character_powers where character_id = c.id) then return public.my_power(); end if;
  select sum(weight) into total from public.power_ranks pr where weight > 0 and exists (select 1 from public.powers w where w.rank = pr.code and w.active and w.event_id is null and w.weight > 0);
  if total is null then raise exception 'CATALOGO_VAZIO'; end if;
  roll := random() * total;
  for r in select code, weight from public.power_ranks pr where weight > 0 and exists (select 1 from public.powers w where w.rank = pr.code and w.active and w.event_id is null and w.weight > 0) order by sort loop
    acc := acc + r.weight; chosen := r.code; exit when roll < acc;
  end loop;
  select * into p from public.powers where rank = chosen and active and event_id is null and weight > 0 order by -ln(1 - random()) / weight limit 1;
  insert into public.character_powers(character_id, power_id) values (c.id, p.id);
  insert into public.power_draws(user_id, character_id, rank, power_id, rank_roll) values (c.user_id, c.id, chosen, p.id, roll / total);
  return public.my_power();
end $$;

create or replace function public.report_kill(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.characters; xp_gain int; ess int; l int; x int; need int; q record; st jsonb; inv jsonb; mxp int;
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select * into c from public.characters where user_id = auth.uid() and died_at is null for update;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
  if kind not in ('slime','esqueleto','golem') then raise exception 'INIMIGO_INVALIDO'; end if;
  if c.last_kill_at is not null and now() - c.last_kill_at < interval '1.5 seconds' then raise exception 'ABATE_RAPIDO'; end if;
  xp_gain := case kind when 'slime' then 12 when 'esqueleto' then 25 else 80 end;
  ess := case kind when 'golem' then 3 else 1 end;
  mxp := case kind when 'slime' then 3 when 'esqueleto' then 6 else 20 end;
  st := c.quests;
  for q in select * from (values ('slimes5','slime',5,100), ('esqueletos3','esqueleto',3,150), ('golem1','golem',1,300)) as t(id, k, target, reward) loop
    if q.k = kind and coalesce((st -> q.id ->> 'done')::boolean, false) = false then
      st := jsonb_set(st, array[q.id], jsonb_build_object('n', coalesce((st -> q.id ->> 'n')::int, 0) + 1, 'done', coalesce((st -> q.id ->> 'n')::int, 0) + 1 >= q.target), true);
      if coalesce((st -> q.id ->> 'n')::int, 0) >= q.target then xp_gain := xp_gain + q.reward; end if;
    end if;
  end loop;
  l := c.level; x := c.xp + xp_gain;
  loop need := floor(100 * power(l, 1.5)); exit when l >= 50 or x < need; x := x - need; l := l + 1; end loop;
  if l >= 50 then l := 50; x := 0; end if;
  update public.characters set level = l, xp = x, quests = st, last_kill_at = now() where id = c.id returning * into c;
  update public.character_powers set mastery_xp = least(mastery_xp + mxp, 60 * 29) where character_id = c.id;
  insert into public.inventory(character_id, item, qty) values (c.id, 'Essência', ess)
    on conflict (character_id, item) do update set qty = public.inventory.qty + excluded.qty;
  select coalesce(jsonb_object_agg(item, qty), '{}') into inv from public.inventory where character_id = c.id;
  return jsonb_build_object('character', to_jsonb(c), 'inventory', inv);
end $$;

create function private.make_abilities(pid bigint, pname text, k text, col text, scale numeric, rk text) returns void language plpgsql set search_path = '' as $$
declare anim text := case k when 'melee' then '1H_Melee_Attack_Slice_Horizontal' when 'bolt' then 'Spellcast_Shoot' when 'nova' then '1H_Melee_Attack_Chop' when 'volley' then '1H_Ranged_Shoot' else 'Spellcast_Raise' end;
  rad numeric := case k when 'nova' then 5 when 'heal' then 6 when 'bolt' then (case when scale >= 1.35 then 3.5 else 0 end) else 0 end;
  rng numeric := case k when 'bolt' then 26 when 'volley' then 28 when 'melee' then 3.2 else 0 end;
begin
  insert into public.power_abilities(power_id, name, form, kind, unlock_mastery, mult, cost, cooldown, radius, range, duration, color, anim, description) values
   (pid, pname, 'ability', k, 1, round(1.0 * scale, 2), 15, 3, rad, rng, 0, col, anim, 'Forma básica do poder.'),
   (pid, pname || ' ampliado', 'evolution', k, 5, round(1.7 * scale, 2), 28, 5, rad + 1, rng, 0, col, anim, 'Evolução: mais dano e alcance.'),
   (pid, 'Forma desperta', 'transformation', 'buff', 10, round(1.4 + scale * 0.2, 2), 40, 30, 0, 0, 12, col, 'Spellcast_Raise', 'Transformação temporária: aumenta o dano por alguns segundos.'),
   (pid, 'Ápice de ' || pname, 'ultimate', k, 20, round(3.4 * scale, 2), 70, 40, rad + 2.5, rng + 4, 0, col, anim, 'Habilidade suprema.');
end $$;

do $seed$
declare row text; f text[]; s_id bigint; a_id bigint; pid bigint; sc numeric;
begin
  foreach row in array array[
   'Clã das Sombras|Ninja de Elite|Punho Veloz|Golpes rápidos e secos.|D-|físico|melee|#d9d9d9',
   'Clã das Sombras|Mensageiro|Faísca Curta|Uma pequena descarga elétrica.|D-|raio|bolt|#fff27a',
   'Guerreiros Estelares|Recruta|Passo Leve|Avanço ágil com cortes curtos.|D-|físico|melee|#bfe9ff',
   'Alquimistas do Círculo|Aprendiz|Brisa Curativa|Vento que fecha pequenas feridas.|D-|vento|heal|#b5ffd9',
   'Caçadores de Masmorra|Novato|Pedra Lançada|Arremessa pedras com força.|D-|terra|bolt|#c9a77a',
   'Clã das Sombras|Genin Errante|Chama Pequena|Uma bola de fogo discreta.|D|fogo|bolt|#ff9a4a',
   'Ordem Espiritual|Monge|Corrente de Vento|Rajadas que atingem vários alvos.|D|vento|volley|#c8f5ff',
   'Academia Heróica|Estudante|Escudo de Terra|Onda de terra ao redor.|D|terra|nova|#b58a52',
   'Piratas do Horizonte|Marujo|Lâmina d''Água|Corte fino feito de água.|D|água|melee|#5ab8ff',
   'Alquimistas do Círculo|Aprendiz|Raio Curto|Feixe elétrico de curto alcance.|D|raio|bolt|#fff27a',
   'Guerreiros Estelares|Soldado|Punho de Ferro|Golpe endurecido como metal.|C|metal|melee|#cfd6e6',
   'Piratas do Horizonte|Navegador|Fio Cortante|Fios afiados disparados em leque.|C|metal|volley|#e8eefc',
   'Ordem Espiritual|Exorcista|Eco Sônico|Onda sonora que empurra tudo.|C|som|nova|#e0b3ff',
   'Alquimistas do Círculo|Herbalista|Raiz Viva|Raízes que curam aliados.|C|natureza|heal|#7dffa0',
   'Clã das Sombras|Espião|Sombra Colada|A sombra prende e fere o alvo.|C|sombra|melee|#7a5cff',
   'Caçadores de Masmorra|Batedor|Olho Predador|Tiro certeiro guiado pela visão.|B|luz|bolt|#ffd35c',
   'Academia Heróica|Veterano|Lança Gravitacional|Projétil que explode em gravidade.|B|gravidade|bolt|#8a7bff',
   'Piratas do Horizonte|Capitão|Mar Furioso|Maré violenta ao redor.|B|água|nova|#2f9bff',
   'Clã das Sombras|Mestre do Fogo|Chicote de Fogo|Chicotes flamejantes em leque.|B|fogo|volley|#ff6a1a',
   'Ordem Espiritual|Selador|Marca Espiritual|Golpe que marca e rasga a alma.|B|espírito|melee|#9fe8ff',
   'Demônios e Exorcistas|Invocador|Dragão de Chamas|Um dragão de fogo explode no alvo.|A|fogo|bolt|#ff4a1a',
   'Guerreiros Estelares|Sábio|Forma Sábia|Energia natural em onda expansiva.|A|natureza|nova|#7dffb0',
   'Ordem Espiritual|Espadachim|Corte Dimensional|Um corte que ignora a distância.|A|espaço|melee|#b36bff',
   'Academia Heróica|Herói Elétrico|Tempestade Elétrica|Dezenas de raios em sequência.|A|raio|volley|#fff27a',
   'Alquimistas do Círculo|Fênix|Fênix Menor|Chamas que renovam a vida.|A|fogo|heal|#ffb36b',
   'Ordem Espiritual|Feiticeiro Supremo|Domínio Sem Limite|Um espaço onde nada o alcança.|S|espaço|nova|#7aa8ff',
   'Caçadores de Masmorra|Vidente|Olhos do Vazio|Raio concentrado do vazio.|S|vazio|bolt|#c58bff',
   'Caçadores de Masmorra|Monarca|Monarca Umbral|Sombras em lâminas gigantes.|S|sombra|melee|#5a3cff',
   'Guerreiros Estelares|Titã|Fúria do Titã|Pisada que racha o chão.|S|terra|nova|#ff8a3c',
   'Alquimistas do Círculo|Alquimista Mestre|Alquimia Absoluta|Transmuta tudo em lanças de cristal.|S|cristal|bolt|#9ff0ff',
   'Guerreiros Estelares|Lutador Supremo|Instinto Absoluto|Reflexos que antecipam qualquer golpe.|SS|espírito|melee|#e8f2ff',
   'Piratas do Horizonte|Rei do Mar|Forma Solar|Calor e luz de um sol nascente.|SS|luz|nova|#ffe27a',
   'Ordem Espiritual|Senhor do Tempo|Distorção Temporal|Dobra o tempo ao redor do alvo.|SS|tempo|bolt|#b0ffe8',
   'Demônios e Exorcistas|Soberano|Soberano Carmesim|Sangue em tempestade de lâminas.|SS|sangue|nova|#ff2a4a',
   'Academia Heróica|Mestre Espacial|Ruptura Espacial|Rasgos no espaço disparam lanças.|SS|espaço|volley|#9d7bff',
   'Guerreiros Estelares|Deus Destruidor|Fim das Estrelas|Apaga tudo ao redor numa explosão.|SSS|destruição|nova|#ff3b6b',
   'Ordem Espiritual|Origem|Origem do Cosmos|Cria matéria do nada e a lança.|SSS|cosmos|bolt|#fff3a8',
   'Caçadores de Masmorra|Ceifador|Ceifador do Tempo|Foice que corta o instante.|SSS|tempo|melee|#a0ffe0',
   'Demônios e Exorcistas|Avatar|Avatar Celestial|Luz divina que purifica a área.|SSS|luz|nova|#ffffff',
   'Alquimistas do Círculo|Vazio Primordial|Vazio Primordial|Esfera do nada que consome o alvo.|SSS|vazio|bolt|#8b5cff'] loop
    f := string_to_array(row, '|');
    insert into public.series(name, inspired_by) values (f[1], 'original (gênero de ação/fantasia)') on conflict (name) do nothing;
    select id into s_id from public.series where name = f[1];
    insert into public.archetypes(series_id, name) values (s_id, f[2]) on conflict (series_id, name) do nothing;
    select id into a_id from public.archetypes where series_id = s_id and name = f[2];
    insert into public.powers(archetype_id, name, description, rank, element, color) values (a_id, f[3], f[4], f[5], f[6], f[8]) returning id into pid;
    sc := case f[5] when 'D-' then 0.8 when 'D' then 0.9 when 'C' then 1 when 'B' then 1.15 when 'A' then 1.35 when 'S' then 1.6 when 'SS' then 1.9 else 2.4 end;
    perform private.make_abilities(pid, f[3], f[7], f[8], sc, f[5]);
  end loop;
end $seed$;

-- Painel administrativo: todas exigem e-mail confirmado do administrador principal e 2FA (aal2); tudo vai para audit_log.
create function public.admin_overview() returns jsonb language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  return jsonb_build_object(
    'ranks', (select jsonb_agg(to_jsonb(r) order by sort) from public.power_ranks r),
    'powers', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'rank', p.rank, 'element', p.element, 'active', p.active, 'weight', p.weight, 'event_id', p.event_id,
       'series', s.name, 'archetype', a.name, 'holders', (select count(*) from public.character_powers cp where cp.power_id = p.id)) order by p.rank, p.name), '[]')
       from public.powers p left join public.archetypes a on a.id = p.archetype_id left join public.series s on s.id = a.series_id),
    'draws', (select coalesce(jsonb_agg(d), '[]') from (select pd.created_at, pd.rank, p.name as power, round(pd.rank_roll, 4) as roll, c.first_name || ' ' || c.surname as character
       from public.power_draws pd join public.powers p on p.id = pd.power_id left join public.characters c on c.id = pd.character_id order by pd.id desc limit 40) d),
    'players', (select count(*) from public.characters));
end $$;
create function public.admin_set_rank_weight(code text, weight numeric) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  if weight < 0 or weight > 100 then raise exception 'PESO_INVALIDO'; end if;
  update public.power_ranks set weight = admin_set_rank_weight.weight where public.power_ranks.code = admin_set_rank_weight.code;
  if not found then raise exception 'RANK_INVALIDO'; end if;
  perform private.audit('rank_weight', jsonb_build_object('code', code, 'weight', weight)); end $$;
create function public.admin_set_power(id bigint, active boolean default null, rank text default null, weight numeric default null) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  update public.powers p set active = coalesce(admin_set_power.active, p.active), rank = coalesce(admin_set_power.rank, p.rank), weight = coalesce(admin_set_power.weight, p.weight) where p.id = admin_set_power.id;
  if not found then raise exception 'PODER_INVALIDO'; end if;
  perform private.audit('set_power', jsonb_build_object('id', id, 'active', active, 'rank', rank, 'weight', weight)); end $$;
create function public.admin_delete_power(id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  if exists (select 1 from public.character_powers where power_id = admin_delete_power.id) then raise exception 'PODER_EM_USO'; end if;
  delete from public.powers where powers.id = admin_delete_power.id;
  perform private.audit('delete_power', jsonb_build_object('id', id)); end $$;
create function public.admin_upsert_power(p jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare s_id bigint; a_id bigint; pid bigint; ab jsonb;
begin perform private.admin_only();
  if not exists (select 1 from public.power_ranks where code = p ->> 'rank') then raise exception 'RANK_INVALIDO'; end if;
  if coalesce(p ->> 'series', '') <> '' then
    insert into public.series(name) values (p ->> 'series') on conflict (name) do nothing; select id into s_id from public.series where name = p ->> 'series';
    insert into public.archetypes(series_id, name) values (s_id, coalesce(nullif(p ->> 'archetype', ''), 'Geral')) on conflict (series_id, name) do nothing;
    select id into a_id from public.archetypes where series_id = s_id and name = coalesce(nullif(p ->> 'archetype', ''), 'Geral');
  end if;
  if p ? 'id' then
    update public.powers set name = p ->> 'name', description = p ->> 'description', rank = p ->> 'rank', element = p ->> 'element', color = p ->> 'color',
      weight = coalesce((p ->> 'weight')::numeric, weight), active = coalesce((p ->> 'active')::boolean, active), event_id = nullif(p ->> 'event_id', ''), archetype_id = coalesce(a_id, archetype_id)
      where id = (p ->> 'id')::bigint returning id into pid;
    if pid is null then raise exception 'PODER_INVALIDO'; end if;
  else
    insert into public.powers(archetype_id, name, description, rank, element, color, weight, active, event_id) values (a_id, p ->> 'name', p ->> 'description', p ->> 'rank', p ->> 'element', p ->> 'color',
      coalesce((p ->> 'weight')::numeric, 1), coalesce((p ->> 'active')::boolean, true), nullif(p ->> 'event_id', '')) returning id into pid;
  end if;
  if p ? 'abilities' then
    delete from public.power_abilities where power_id = pid;
    for ab in select * from jsonb_array_elements(p -> 'abilities') loop
      insert into public.power_abilities(power_id, name, form, kind, unlock_mastery, mult, cost, cooldown, radius, range, duration, color, anim, description)
      values (pid, ab ->> 'name', ab ->> 'form', ab ->> 'kind', (ab ->> 'unlock_mastery')::int, (ab ->> 'mult')::numeric, (ab ->> 'cost')::int, (ab ->> 'cooldown')::numeric,
        coalesce((ab ->> 'radius')::numeric, 0), coalesce((ab ->> 'range')::numeric, 0), coalesce((ab ->> 'duration')::numeric, 0), coalesce(ab ->> 'color', p ->> 'color'), coalesce(ab ->> 'anim', 'Spellcast_Shoot'), ab ->> 'description');
    end loop;
  elsif not p ? 'id' then
    perform private.make_abilities(pid, p ->> 'name', coalesce(p ->> 'kind', 'bolt'), p ->> 'color', 1, p ->> 'rank');
  end if;
  perform private.audit('upsert_power', jsonb_build_object('id', pid, 'name', p ->> 'name'));
  return pid; end $$;

revoke execute on function public.my_power(), public.draw_power(), public.admin_overview(), public.admin_set_rank_weight(text, numeric), public.admin_set_power(bigint, boolean, text, numeric),
  public.admin_delete_power(bigint), public.admin_upsert_power(jsonb), public.report_kill(text) from public, anon;
grant execute on function public.my_power(), public.draw_power(), public.admin_overview(), public.admin_set_rank_weight(text, numeric), public.admin_set_power(bigint, boolean, text, numeric),
  public.admin_delete_power(bigint), public.admin_upsert_power(jsonb), public.report_kill(text) to authenticated;
revoke execute on function private.mastery(int), private.is_admin(), private.admin_only(), private.audit(text, jsonb), private.make_abilities(bigint, text, text, text, numeric, text) from public, anon, authenticated;

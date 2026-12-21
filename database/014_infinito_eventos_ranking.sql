-- Níveis infinitos, relógio do mundo, evento do meteoro, rankings e guildas.
alter table public.characters drop constraint if exists characters_level_check;
alter table public.characters add constraint characters_level_check check (level >= 1);
alter table public.characters alter column xp type bigint;
alter table public.characters add column if not exists bonus_points int not null default 0 check (bonus_points >= 0), add column if not exists events jsonb not null default '{}'::jsonb;

-- Relógio do mundo: um dia do jogo = 30 minutos reais, igual para todos os jogadores.
create function private.world_day() returns bigint language sql stable set search_path = '' as $$
  select floor(extract(epoch from (now() - timestamptz '2026-12-20 21:00:00+00')) / 1800)::bigint $$;
create function private.world_hour() returns numeric language sql stable set search_path = '' as $$
  select (((extract(epoch from (now() - timestamptz '2026-12-20 21:00:00+00')) / 1800) % 1) * 24 + 8)::numeric % 24 $$;

create function private.level_up(lvl int, xp bigint, gain bigint, out new_level int, out new_xp bigint) language plpgsql immutable set search_path = '' as $$
declare need bigint;
begin new_level := lvl; new_xp := xp + gain;
  loop need := floor(100 * power(new_level, 1.5)); exit when new_xp < need; new_xp := new_xp - need; new_level := new_level + 1; end loop;
end $$;

create or replace function public.train() returns public.characters language plpgsql security definer set search_path = '' as $$
declare c public.characters; r record;
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select * into c from public.characters where user_id = auth.uid() and died_at is null for update;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
  if c.last_trained_at is not null and now() - c.last_trained_at < interval '60 seconds' then raise exception 'TREINO_EM_ESPERA'; end if;
  select * into r from private.level_up(c.level, c.xp, (10 + floor(least(100, greatest(1, (c.traits ->> 'potencial_magico')::int)) / 10))::bigint);
  update public.characters set level = r.new_level, xp = r.new_xp, last_trained_at = now() where id = c.id returning * into c;
  return c;
end $$;

create or replace function public.report_kill(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters; xp_gain int; ess int; r record; q record; st jsonb; inv jsonb;
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select * into c from public.characters where user_id = auth.uid() and died_at is null for update;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
  if kind not in ('slime','esqueleto','golem') then raise exception 'INIMIGO_INVALIDO'; end if;
  if c.last_kill_at is not null and now() - c.last_kill_at < interval '1.5 seconds' then raise exception 'ABATE_RAPIDO'; end if;
  xp_gain := case kind when 'slime' then 12 when 'esqueleto' then 25 else 80 end;
  ess := case kind when 'golem' then 3 else 1 end;
  st := c.quests;
  for q in select * from (values ('slimes5','slime',5,100), ('esqueletos3','esqueleto',3,150), ('golem1','golem',1,300)) as t(id, k, target, reward) loop
    if q.k = kind and coalesce((st -> q.id ->> 'done')::boolean, false) = false then
      st := jsonb_set(st, array[q.id], jsonb_build_object('n', coalesce((st -> q.id ->> 'n')::int, 0) + 1, 'done', coalesce((st -> q.id ->> 'n')::int, 0) + 1 >= q.target));
      if coalesce((st -> q.id ->> 'n')::int, 0) >= q.target then xp_gain := xp_gain + q.reward; end if;
    end if;
  end loop;
  select * into r from private.level_up(c.level, c.xp, xp_gain);
  update public.characters set level = r.new_level, xp = r.new_xp, quests = st, last_kill_at = now(), kills = public.characters.kills || jsonb_build_object(kind, coalesce((public.characters.kills ->> kind)::int, 0) + 1) where id = c.id returning * into c;
  insert into public.inventory(character_id, item, qty) values (c.id, 'Essência', ess)
    on conflict (character_id, item) do update set qty = public.inventory.qty + excluded.qty;
  select coalesce(jsonb_object_agg(item, qty), '{}') into inv from public.inventory where character_id = c.id;
  return jsonb_build_object('character', to_jsonb(c), 'inventory', inv);
end $$;

-- Pontos de atributo: agora incluem os bônus de eventos e não há teto por atributo (só o acumulado de pontos).
create or replace function public.spend_stat(stat text, n int default 1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); spent bigint; cur int; total bigint;
begin
  if stat not in ('forca','defesa','vitalidade','regeneracao','energia','agilidade','precisao') then raise exception 'ATRIBUTO_INVALIDO'; end if;
  if n is null or n < 1 or n > 1000 then raise exception 'QUANTIDADE_INVALIDA'; end if;
  total := 5 + 3 * (c.level - 1)::bigint + c.bonus_points;
  select coalesce(sum(greatest(0, (value)::bigint)), 0) into spent from jsonb_each_text(c.stats);
  cur := coalesce((c.stats ->> stat)::int, 0);
  if spent + n > total then raise exception 'SEM_PONTOS'; end if;
  update public.characters set stats = public.characters.stats || jsonb_build_object(stat, cur + n) where id = c.id returning * into c;
  return c.stats;
end $$;

-- Chefe do meteoro: cai no dia 100, 200, 300... ao meio-dia do mundo; o chefe fica até o fim do dia seguinte.
create function private.meteor_event() returns text language sql stable set search_path = '' as $$
  select case when private.world_day() > 0 and private.world_day() % 100 = 0 and private.world_hour() >= 12 then 'meteor_' || private.world_day()
              when private.world_day() > 1 and private.world_day() % 100 = 1 then 'meteor_' || (private.world_day() - 1) end $$;

create function public.report_boss(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); ev text := private.meteor_event(); r record; gain bigint;
begin
  if kind <> 'colosso' then raise exception 'CHEFE_INVALIDO'; end if;
  if ev is null then raise exception 'EVENTO_INATIVO'; end if;
  if coalesce((c.events ->> ev)::boolean, false) then raise exception 'RECOMPENSA_JA_RECEBIDA'; end if;
  gain := 20000 + 400 * c.level::bigint;
  select * into r from private.level_up(c.level, c.xp, gain);
  update public.characters set level = r.new_level, xp = r.new_xp, bonus_points = public.characters.bonus_points + 15, events = public.characters.events || jsonb_build_object(ev, true) where id = c.id returning * into c;
  insert into public.ledger(character_id, amount, reason) values (c.id, 5000, 'chefe do meteoro');
  return jsonb_build_object('character', to_jsonb(c), 'event', ev, 'xp', gain, 'points', 15, 'coins', 5000);
end $$;
revoke execute on function public.report_boss(text) from public, anon; grant execute on function public.report_boss(text) to authenticated;

-- Guildas
create table public.guilds (id bigint generated always as identity primary key, name text not null unique check (char_length(name) between 3 and 24), tag text not null unique check (tag ~ '^[A-Z0-9]{2,4}$'), leader uuid not null references public.characters(id) on delete cascade, created_at timestamptz not null default now());
create table public.guild_members (character_id uuid primary key references public.characters(id) on delete cascade, guild_id bigint not null references public.guilds(id) on delete cascade, joined_at timestamptz not null default now());
alter table public.guilds enable row level security; alter table public.guild_members enable row level security;
revoke all on public.guilds, public.guild_members from anon, authenticated;

create function public.create_guild(gname text, gtag text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); g public.guilds; bal bigint;
begin
  if exists (select 1 from public.guild_members where character_id = c.id) then raise exception 'JA_EM_GUILDA'; end if;
  bal := (private.state(c.id) ->> 'balance')::bigint; if bal < 2000 then raise exception 'SALDO_INSUFICIENTE'; end if;
  begin insert into public.guilds(name, tag, leader) values (trim(gname), upper(trim(gtag)), c.id) returning * into g;
  exception when unique_violation then raise exception 'NOME_OU_SIGLA_EM_USO'; when check_violation then raise exception 'NOME_OU_SIGLA_INVALIDO'; end;
  insert into public.ledger(character_id, amount, reason) values (c.id, -2000, 'fundar guilda');
  insert into public.guild_members(character_id, guild_id) values (c.id, g.id);
  return jsonb_build_object('id', g.id, 'name', g.name, 'tag', g.tag);
end $$;
create function public.join_guild(gid bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); g public.guilds; n int;
begin
  if exists (select 1 from public.guild_members where character_id = c.id) then raise exception 'JA_EM_GUILDA'; end if;
  select * into g from public.guilds where id = gid; if not found then raise exception 'GUILDA_INEXISTENTE'; end if;
  select count(*) into n from public.guild_members where guild_id = gid; if n >= 30 then raise exception 'GUILDA_CHEIA'; end if;
  insert into public.guild_members(character_id, guild_id) values (c.id, gid);
  return jsonb_build_object('id', g.id, 'name', g.name, 'tag', g.tag);
end $$;
create function public.leave_guild() returns void language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); g public.guilds; nxt uuid;
begin
  select gu.* into g from public.guilds gu join public.guild_members m on m.guild_id = gu.id where m.character_id = c.id;
  if not found then return; end if;
  delete from public.guild_members where character_id = c.id;
  if g.leader = c.id then
    select character_id into nxt from public.guild_members where guild_id = g.id order by joined_at limit 1;
    if nxt is null then delete from public.guilds where id = g.id; else update public.guilds set leader = nxt where id = g.id; end if;
  end if;
end $$;
create function public.guilds_overview() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me();
begin
  return jsonb_build_object(
    'mine', (select jsonb_build_object('id', g.id, 'name', g.name, 'tag', g.tag, 'leader', g.leader = c.id,
        'members', (select coalesce(jsonb_agg(jsonb_build_object('name', ch.first_name, 'level', ch.level, 'class', ch.char_class) order by ch.level desc), '[]') from public.guild_members m2 join public.characters ch on ch.id = m2.character_id where m2.guild_id = g.id))
      from public.guilds g join public.guild_members m on m.guild_id = g.id where m.character_id = c.id),
    'list', (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('id', g.id, 'name', g.name, 'tag', g.tag, 'members', count(m.character_id), 'power', coalesce(sum(ch.level), 0)) x
        from public.guilds g left join public.guild_members m on m.guild_id = g.id left join public.characters ch on ch.id = m.character_id group by g.id order by coalesce(sum(ch.level), 0) desc limit 30) t));
end $$;
revoke execute on function public.create_guild(text, text), public.join_guild(bigint), public.leave_guild(), public.guilds_overview() from public, anon;
grant execute on function public.create_guild(text, text), public.join_guild(bigint), public.leave_guild(), public.guilds_overview() to authenticated;

-- Rankings (placas). Só nome do personagem, classe, valor e sigla da guilda: nada de e-mail ou conta.
create function public.leaderboard(board text, lim int default 10) returns jsonb language plpgsql security definer set search_path = '' as $$
declare res jsonb; l int := least(greatest(coalesce(lim, 10), 1), 50); cls text;
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  if board like 'classe:%' then cls := substr(board, 8); if cls not in ('guerreiro','mago','arqueiro','curandeiro','guardiao','assassino') then raise exception 'PLACA_INVALIDA'; end if; board := 'classe'; end if;
  if board not in ('nivel','forca','defesa','vitalidade','regeneracao','energia','agilidade','precisao','abates','classe') then raise exception 'PLACA_INVALIDA'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('rank', rn, 'name', nm, 'class', cc, 'level', lv, 'value', v, 'guild', tg) order by rn), '[]') into res from (
    select row_number() over (order by v desc, lv desc, nm) rn, * from (
      select ch.first_name nm, ch.char_class cc, ch.level lv, gu.tag tg,
        case board when 'nivel' then ch.level::numeric when 'classe' then ch.level::numeric when 'abates' then coalesce((select sum(value::numeric) from jsonb_each_text(ch.kills)), 0)
          else coalesce((ch.stats ->> board)::numeric, 0) end v
      from public.characters ch left join public.guild_members gm on gm.character_id = ch.id left join public.guilds gu on gu.id = gm.guild_id
      where ch.died_at is null and (cls is null or ch.char_class = cls)) s where v > 0 order by v desc, lv desc, nm limit l) r;
  return res;
end $$;
revoke execute on function public.leaderboard(text, int) from public, anon; grant execute on function public.leaderboard(text, int) to authenticated;

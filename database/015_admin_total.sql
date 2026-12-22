-- Painel de administrador completo. Toda função exige private.admin_only() (e-mail do administrador confirmado + 2FA aal2) e grava em audit_log.
alter table public.characters add column if not exists banned boolean not null default false, add column if not exists ban_reason text;

create or replace function private.me() returns public.characters language plpgsql security definer set search_path = '' as $$
declare c public.characters; begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select * into c from public.characters where user_id = auth.uid() and died_at is null for update;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
  if c.banned then raise exception 'CONTA_SUSPENSA'; end if; return c; end $$;

create function private.setting_num(k text, d numeric) returns numeric language sql stable set search_path = '' as $$
  select coalesce((select (value #>> '{}')::numeric from public.settings where key = k), d) $$;

-- multiplicador global de XP (configurável no painel)
create or replace function private.level_up(lvl int, xp bigint, gain bigint, out new_level int, out new_xp bigint) language plpgsql stable set search_path = '' as $$
declare need bigint; g bigint := round(gain * greatest(0, least(100, private.setting_num('xp_mult', 1))));
begin new_level := lvl; new_xp := xp + g;
  loop need := floor(100 * power(new_level, 1.5)); exit when new_xp < need; new_xp := new_xp - need; new_level := new_level + 1; end loop;
end $$;

create or replace function private.meteor_event() returns text language sql stable set search_path = '' as $$
  select coalesce(
    (select s.value ->> 'event' from public.settings s where s.key = 'meteor_force' and (s.value ->> 'until')::timestamptz > now()),
    case when private.world_day() > 0 and private.world_day() % 100 = 0 and private.world_hour() >= 12 then 'meteor_' || private.world_day()
         when private.world_day() > 1 and private.world_day() % 100 = 1 then 'meteor_' || (private.world_day() - 1) end) $$;

create function public.world_info() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('xp_mult', private.setting_num('xp_mult', 1), 'announcement', coalesce((select value #>> '{}' from public.settings where key = 'announcement'), ''),
    'meteor_force', (select s.value from public.settings s where s.key = 'meteor_force' and (s.value ->> 'until')::timestamptz > now()), 'day', private.world_day(), 'hour', private.world_hour()) $$;
revoke execute on function public.world_info() from public, anon; grant execute on function public.world_info() to authenticated;

-- private.audit(text, jsonb) já existe (006_poderes).

create function public.admin_dashboard() returns jsonb language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  return jsonb_build_object(
    'players', (select count(*) from public.characters), 'alive', (select count(*) from public.characters where died_at is null), 'dead', (select count(*) from public.characters where died_at is not null),
    'banned', (select count(*) from public.characters where banned), 'max_level', (select coalesce(max(level), 0) from public.characters where died_at is null), 'avg_level', (select coalesce(round(avg(level), 1), 0) from public.characters where died_at is null),
    'coins', (select coalesce(sum(amount), 0) from public.ledger), 'guilds', (select count(*) from public.guilds), 'powers', (select count(*) from public.powers where active),
    'new_24h', (select count(*) from public.characters where born_at > now() - interval '24 hours'),
    'by_class', (select coalesce(jsonb_object_agg(coalesce(char_class, 'sem classe'), n), '{}') from (select char_class, count(*) n from public.characters where died_at is null group by 1) t),
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}') from public.settings),
    'world', public.world_info());
end $$;

create function public.admin_players(q text default '', lim int default 30, off int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  return (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('id', c.id, 'name', c.first_name || ' ' || c.surname, 'class', c.char_class, 'level', c.level, 'xp', c.xp, 'alive', c.died_at is null, 'banned', c.banned,
      'bonus_points', c.bonus_points, 'born_at', c.born_at, 'has_account', c.user_id is not null, 'balance', (private.state(c.id) ->> 'balance')::bigint) x
    from public.characters c where coalesce(q, '') = '' or (c.first_name || ' ' || c.surname) ilike '%' || q || '%' or c.id::text = q
    order by c.level desc, c.born_at desc limit least(greatest(lim, 1), 100) offset greatest(off, 0)) t);
end $$;

create function public.admin_player(cid uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters;
begin perform private.admin_only(); select * into c from public.characters where id = cid; if not found then raise exception 'JOGADOR_INEXISTENTE'; end if;
  return jsonb_build_object('character', to_jsonb(c) - 'user_id', 'state', private.state(cid),
    'power', (select jsonb_build_object('id', p.id, 'name', p.name, 'rank', p.rank) from public.character_powers cp join public.powers p on p.id = cp.power_id where cp.character_id = cid limit 1),
    'guild', (select jsonb_build_object('id', g.id, 'name', g.name, 'tag', g.tag) from public.guild_members m join public.guilds g on g.id = m.guild_id where m.character_id = cid),
    'ledger', (select coalesce(jsonb_agg(l), '[]') from (select amount, reason, created_at from public.ledger where character_id = cid order by id desc limit 15) l));
end $$;

-- edita um jogador: level, xp, bonus_points, banned, ban_reason, reset_stats, revive, kill, class
create function public.admin_set_player(cid uuid, patch jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only(); if not exists (select 1 from public.characters where id = cid) then raise exception 'JOGADOR_INEXISTENTE'; end if;
  if patch ? 'level' then if (patch ->> 'level')::int < 1 or (patch ->> 'level')::int > 1000000 then raise exception 'NIVEL_INVALIDO'; end if; update public.characters set level = (patch ->> 'level')::int, xp = 0 where id = cid; end if;
  if patch ? 'xp' then if (patch ->> 'xp')::bigint < 0 then raise exception 'XP_INVALIDO'; end if; update public.characters set xp = (patch ->> 'xp')::bigint where id = cid; end if;
  if patch ? 'bonus_points' then if (patch ->> 'bonus_points')::int < 0 then raise exception 'PONTOS_INVALIDOS'; end if; update public.characters set bonus_points = (patch ->> 'bonus_points')::int where id = cid; end if;
  if patch ? 'banned' then update public.characters set banned = (patch ->> 'banned')::boolean, ban_reason = case when (patch ->> 'banned')::boolean then left(coalesce(patch ->> 'ban_reason', ''), 200) end where id = cid; end if;
  if coalesce((patch ->> 'reset_stats')::boolean, false) then update public.characters set stats = '{}'::jsonb where id = cid; end if;
  if coalesce((patch ->> 'revive')::boolean, false) then update public.characters set died_at = null, died_cause = null where id = cid; end if;
  if coalesce((patch ->> 'kill')::boolean, false) then update public.characters set died_at = now(), died_cause = 'decisão do administrador' where id = cid; end if;
  if patch ? 'class' then if (patch ->> 'class') not in ('guerreiro','mago','arqueiro','curandeiro','guardiao','assassino') then raise exception 'CLASSE_INVALIDA'; end if; update public.characters set char_class = patch ->> 'class' where id = cid; end if;
  perform private.audit('admin_set_player', jsonb_build_object('character', cid, 'patch', patch));
end $$;

create function public.admin_give_coins(cid uuid, amount bigint, reason text default 'administrador') returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only(); if amount = 0 or abs(amount) > 1000000000000 then raise exception 'VALOR_INVALIDO'; end if;
  if not exists (select 1 from public.characters where id = cid) then raise exception 'JOGADOR_INEXISTENTE'; end if;
  insert into public.ledger(character_id, amount, reason) values (cid, amount, left('admin: ' || coalesce(reason, ''), 120));
  perform private.audit('admin_give_coins', jsonb_build_object('character', cid, 'amount', amount, 'reason', reason));
end $$;

create function public.admin_give_item(cid uuid, item text, qty int) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin perform private.admin_only(); if char_length(trim($2)) not between 1 and 40 or $3 = 0 or abs($3) > 1000000 then raise exception 'ITEM_INVALIDO'; end if;
  if not exists (select 1 from public.characters where id = $1) then raise exception 'JOGADOR_INEXISTENTE'; end if;
  insert into public.inventory as inv(character_id, item, qty) values ($1, trim($2), greatest($3, 0)) on conflict (character_id, item) do update set qty = greatest(0, inv.qty + $3);
  perform private.audit('admin_give_item', jsonb_build_object('character', $1, 'item', $2, 'qty', $3));
end $$;

create function public.admin_give_power(cid uuid, pid bigint) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only(); if not exists (select 1 from public.powers where id = pid) then raise exception 'PODER_INEXISTENTE'; end if;
  if not exists (select 1 from public.characters where id = cid) then raise exception 'JOGADOR_INEXISTENTE'; end if;
  delete from public.character_powers where character_id = cid; insert into public.character_powers(character_id, power_id) values (cid, pid);
  perform private.audit('admin_give_power', jsonb_build_object('character', cid, 'power', pid));
end $$;

create function public.admin_set_setting(k text, v jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  if k not in ('permadeath','reroll_price','reroll_min_days','xp_mult','announcement') then raise exception 'CONFIGURACAO_INVALIDA'; end if;
  if k = 'permadeath' and jsonb_typeof(v) <> 'boolean' then raise exception 'VALOR_INVALIDO'; end if;
  if k in ('reroll_price','reroll_min_days','xp_mult') and (jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric < 0) then raise exception 'VALOR_INVALIDO'; end if;
  if k = 'xp_mult' and (v #>> '{}')::numeric > 100 then raise exception 'VALOR_INVALIDO'; end if;
  if k = 'announcement' and (jsonb_typeof(v) <> 'string' or char_length(v #>> '{}') > 200) then raise exception 'TEXTO_LONGO'; end if;
  insert into public.settings(key, value) values (k, v) on conflict (key) do update set value = excluded.value;
  perform private.audit('admin_set_setting', jsonb_build_object('key', k, 'value', v));
end $$;

-- força o evento do meteoro agora (minutos) ou cancela (minutos = 0)
create function public.admin_force_meteor(minutes int) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  if minutes <= 0 then delete from public.settings where key = 'meteor_force';
  else insert into public.settings(key, value) values ('meteor_force', jsonb_build_object('event', 'admin_' || extract(epoch from now())::bigint, 'until', now() + make_interval(mins => least(minutes, 240))))
    on conflict (key) do update set value = excluded.value; end if;
  perform private.audit('admin_force_meteor', jsonb_build_object('minutes', minutes));
end $$;

create function public.admin_guilds() returns jsonb language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  return (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('id', g.id, 'name', g.name, 'tag', g.tag, 'members', (select count(*) from public.guild_members m where m.guild_id = g.id), 'created_at', g.created_at) x from public.guilds g order by g.id) t);
end $$;
create function public.admin_delete_guild(gid bigint) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only(); delete from public.guilds where id = gid; perform private.audit('admin_delete_guild', jsonb_build_object('guild', gid)); end $$;

create function public.admin_audit(lim int default 50) returns jsonb language plpgsql security definer set search_path = '' as $$
begin perform private.admin_only();
  return (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('at', created_at, 'action', action, 'detail', detail) x from public.audit_log order by id desc limit least(greatest(lim, 1), 200)) t);
end $$;

revoke execute on function public.admin_dashboard(), public.admin_players(text, int, int), public.admin_player(uuid), public.admin_set_player(uuid, jsonb), public.admin_give_coins(uuid, bigint, text), public.admin_give_item(uuid, text, int),
  public.admin_give_power(uuid, bigint), public.admin_set_setting(text, jsonb), public.admin_force_meteor(int), public.admin_guilds(), public.admin_delete_guild(bigint), public.admin_audit(int) from public, anon;
grant execute on function public.admin_dashboard(), public.admin_players(text, int, int), public.admin_player(uuid), public.admin_set_player(uuid, jsonb), public.admin_give_coins(uuid, bigint, text), public.admin_give_item(uuid, text, int),
  public.admin_give_power(uuid, bigint), public.admin_set_setting(text, jsonb), public.admin_force_meteor(int), public.admin_guilds(), public.admin_delete_guild(bigint), public.admin_audit(int) to authenticated;
revoke execute on function private.setting_num(text, numeric) from public, anon, authenticated;

-- banido não altera o próprio personagem por nenhuma função (treino, abate, aparência…). Excluir a conta continua permitido.
create function private.block_banned() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.banned and auth.uid() = old.user_id and new.user_id is not distinct from old.user_id and not private.is_admin() then raise exception 'CONTA_SUSPENSA'; end if;
  return new;
end $$;
create trigger characters_block_banned before update on public.characters for each row execute function private.block_banned();

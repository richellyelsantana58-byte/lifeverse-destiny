-- Artes aprendidas com mestres: por moedas ou por provação (abates). Substitui o requisito de nível.
alter table public.characters add column if not exists arts_learned text[] not null default '{}', add column if not exists kills jsonb not null default '{}'::jsonb;

create or replace function public.report_kill(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.characters; xp_gain int; ess int; l int; x int; need int; q record; st jsonb; inv jsonb;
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
  l := c.level; x := c.xp + xp_gain;
  loop need := floor(100 * power(l, 1.5)); exit when l >= 50 or x < need; x := x - need; l := l + 1; end loop;
  if l >= 50 then l := 50; x := 0; end if;
  update public.characters set level = l, xp = x, quests = st, last_kill_at = now(), kills = public.characters.kills || jsonb_build_object(kind, coalesce((public.characters.kills ->> kind)::int, 0) + 1) where id = c.id returning * into c;
  insert into public.inventory(character_id, item, qty) values (c.id, 'Essência', ess)
    on conflict (character_id, item) do update set qty = public.inventory.qty + excluded.qty;
  select coalesce(jsonb_object_agg(item, qty), '{}') into inv from public.inventory where character_id = c.id;
  return jsonb_build_object('character', to_jsonb(c), 'inventory', inv);
end $$;

create function private.art_price(art text) returns int language sql immutable set search_path = '' as $$
  select case art when 'percepcao' then 800 when 'aura' then 2500 when 'soberania' then 9000 end $$;

create function public.learn_art(art text, method text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); p int := private.art_price(art); k text; n int; have int; bal bigint;
begin
  if p is null then raise exception 'ARTE_INVALIDA'; end if;
  if art = any (c.arts_learned) then raise exception 'JA_APRENDEU'; end if;
  if method = 'buy' then
    bal := (private.state(c.id) ->> 'balance')::bigint;
    if bal < p then raise exception 'SALDO_INSUFICIENTE'; end if;
    insert into public.ledger(character_id, amount, reason) values (c.id, -p, 'aula: ' || art);
  elsif method = 'trial' then
    k := case art when 'percepcao' then 'slime' when 'aura' then 'esqueleto' else 'golem' end;
    n := case art when 'percepcao' then 10 when 'aura' then 8 else 3 end;
    have := coalesce((c.kills ->> k)::int, 0);
    if have < n then raise exception 'PROVACAO_INCOMPLETA'; end if;
  else raise exception 'METODO_INVALIDO'; end if;
  update public.characters set arts_learned = array_append(public.characters.arts_learned, art) where id = c.id returning * into c;
  return jsonb_build_object('arts_learned', to_jsonb(c.arts_learned), 'wallet', private.state(c.id));
end $$;
revoke execute on function public.learn_art(text, text) from public, anon; grant execute on function public.learn_art(text, text) to authenticated;

create or replace function public.train_haki(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); new_xp bigint; lvl int; last timestamptz;
begin
  if kind not in ('percepcao','aura','soberania') then raise exception 'ARTE_INVALIDA'; end if;
  if not (kind = any (c.arts_learned)) then raise exception 'ARTE_NAO_APRENDIDA'; end if;
  last := (c.haki_last ->> kind)::timestamptz;
  if last is not null and now() - last < interval '8 seconds' then raise exception 'TREINO_EM_ESPERA'; end if;
  new_xp := coalesce((c.haki ->> kind)::bigint, 0); lvl := private.art_level(new_xp);
  new_xp := new_xp + 10 + lvl / 4;
  update public.characters set haki = public.characters.haki || jsonb_build_object(kind, new_xp), haki_last = public.characters.haki_last || jsonb_build_object(kind, now()) where id = c.id returning * into c;
  return c.haki;
end $$;

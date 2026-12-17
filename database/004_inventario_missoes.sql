create table public.inventory (
  character_id uuid not null references public.characters(id) on delete cascade,
  item text not null, qty int not null check (qty >= 0), primary key (character_id, item)
);
alter table public.inventory enable row level security;
revoke all on public.inventory from anon, authenticated; grant select on public.inventory to authenticated;
create policy own_inventory on public.inventory for select to authenticated
  using (character_id in (select id from public.characters where user_id = (select auth.uid())));
alter table public.characters add column quests jsonb not null default '{}', add column last_kill_at timestamptz;

-- Abate informado pelo cliente. Enquanto o combate não é validado pelo servidor (Fase 7), há limite de ritmo e valores fixos.
create function public.report_kill(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  update public.characters set level = l, xp = x, quests = st, last_kill_at = now() where id = c.id returning * into c;
  insert into public.inventory(character_id, item, qty) values (c.id, 'Essência', ess)
    on conflict (character_id, item) do update set qty = public.inventory.qty + excluded.qty;
  select coalesce(jsonb_object_agg(item, qty), '{}') into inv from public.inventory where character_id = c.id;
  return jsonb_build_object('character', to_jsonb(c), 'inventory', inv);
end $$;
revoke execute on function public.report_kill(text) from public, anon; grant execute on function public.report_kill(text) to authenticated;

create table public.ledger (
  id bigint generated always as identity primary key,
  character_id uuid not null references public.characters(id) on delete cascade,
  amount bigint not null check (amount <> 0), reason text not null, created_at timestamptz not null default now()
);
alter table public.ledger enable row level security;
revoke all on public.ledger from anon, authenticated; grant select on public.ledger to authenticated;
create policy own_ledger on public.ledger for select to authenticated
  using (character_id in (select id from public.characters where user_id = (select auth.uid())));
alter table public.characters add column equipment jsonb not null default '{}', add column job text, add column last_salary_at timestamptz;

create function private.price(item text) returns int language sql immutable set search_path = '' as $$
  select case item when 'Arma de ferro' then 200 when 'Arma de aço' then 1500 when 'Arma rúnica' then 12000
    when 'Couro reforçado' then 150 when 'Cota de malha' then 1200 when 'Armadura rúnica' then 10000 end $$;
create function private.slot(item text) returns text language sql immutable set search_path = '' as $$
  select case when item like 'Arma%' then 'weapon' when item in ('Couro reforçado','Cota de malha','Armadura rúnica') then 'armor' end $$;
create function private.state(cid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'balance', (select c.initial_wealth + coalesce((select sum(amount) from public.ledger where character_id = c.id), 0) from public.characters c where c.id = cid),
    'inventory', coalesce((select jsonb_object_agg(item, qty) from public.inventory where character_id = cid and qty > 0), '{}'),
    'equipment', (select equipment from public.characters where id = cid), 'job', (select job from public.characters where id = cid),
    'last_salary_at', (select last_salary_at from public.characters where id = cid)) $$;
create function private.me() returns public.characters language plpgsql security definer set search_path = '' as $$
declare c public.characters; begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select * into c from public.characters where user_id = auth.uid() and died_at is null for update;
  if not found then raise exception 'SEM_PERSONAGEM'; end if; return c; end $$;

create function public.wallet() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); begin return private.state(c.id); end $$;

create function public.buy_item(item text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); p int := private.price(item); bal bigint;
begin
  if p is null then raise exception 'ITEM_INVALIDO'; end if;
  if exists (select 1 from public.inventory where character_id = c.id and public.inventory.item = buy_item.item and qty > 0) then raise exception 'JA_POSSUI'; end if;
  bal := (private.state(c.id) ->> 'balance')::bigint;
  if bal < p then raise exception 'SALDO_INSUFICIENTE'; end if;
  insert into public.ledger(character_id, amount, reason) values (c.id, -p, 'compra: ' || item);
  insert into public.inventory(character_id, item, qty) values (c.id, item, 1);
  update public.characters set equipment = equipment || jsonb_build_object(private.slot(item), item) where id = c.id;
  return private.state(c.id);
end $$;

create function public.equip_item(item text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); begin
  if private.slot(item) is null or not exists (select 1 from public.inventory where character_id = c.id and public.inventory.item = equip_item.item and qty > 0) then raise exception 'ITEM_INVALIDO'; end if;
  update public.characters set equipment = equipment || jsonb_build_object(private.slot(item), item) where id = c.id;
  return private.state(c.id);
end $$;

create function public.sell_essence(n int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); have int; begin
  if n is null or n < 1 or n > 1000 then raise exception 'QUANTIDADE_INVALIDA'; end if;
  select qty into have from public.inventory where character_id = c.id and item = 'Essência' for update;
  if coalesce(have, 0) < n then raise exception 'ESSENCIA_INSUFICIENTE'; end if;
  update public.inventory set qty = qty - n where character_id = c.id and item = 'Essência';
  insert into public.ledger(character_id, amount, reason) values (c.id, n * 8, 'venda de essência x' || n);
  return private.state(c.id);
end $$;

create function public.take_job(job text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); need int := case job when 'entregador' then 1 when 'guarda' then 3 when 'ferreiro' then 6 end; begin
  if need is null then raise exception 'EMPREGO_INVALIDO'; end if;
  if c.level < need then raise exception 'NIVEL_INSUFICIENTE'; end if;
  update public.characters set job = take_job.job where id = c.id;
  return private.state(c.id);
end $$;

create function public.claim_salary() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); gross int; tax int; begin
  if c.job is null then raise exception 'SEM_EMPREGO'; end if;
  if c.last_salary_at is not null and now() - c.last_salary_at < interval '300 seconds' then raise exception 'SALARIO_EM_ESPERA'; end if;
  gross := case c.job when 'entregador' then 40 when 'guarda' then 90 else 160 end;
  tax := floor(gross * 0.1);
  insert into public.ledger(character_id, amount, reason) values (c.id, gross, 'salário: ' || c.job), (c.id, -tax, 'imposto sobre salário');
  update public.characters set last_salary_at = now() where id = c.id;
  return private.state(c.id);
end $$;

revoke execute on function public.wallet(), public.buy_item(text), public.equip_item(text), public.sell_essence(int), public.take_job(text), public.claim_salary() from public, anon;
grant execute on function public.wallet(), public.buy_item(text), public.equip_item(text), public.sell_essence(int), public.take_job(text), public.claim_salary() to authenticated;
revoke execute on function private.price(text), private.slot(text), private.state(uuid), private.me() from public, anon, authenticated;

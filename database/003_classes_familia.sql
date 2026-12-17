alter table public.characters
  add column char_class text, add column level int not null default 1 check (level between 1 and 50),
  add column xp int not null default 0 check (xp >= 0), add column last_trained_at timestamptz,
  add column siblings jsonb not null default '[]';

-- Classe e irmãos são definidos no servidor, no momento do nascimento.
create function private.set_class_family() returns trigger language plpgsql set search_path = '' as $$
declare n int := floor(random() * 4)::int; names text[] := array['Ana','Bruno','Clara','Davi','Eva','Fábio','Gina','Hugo','Ísis','João'];
begin
  new.char_class := case new.traits ->> 'afinidade'
    when 'fogo' then 'mago' when 'água' then 'curandeiro' when 'terra' then 'guardiao'
    when 'ar' then 'arqueiro' when 'luz' then 'guerreiro' else 'assassino' end;
  if new.father_name is null then n := 0; end if;
  new.siblings := coalesce((select jsonb_agg(jsonb_build_object('nome', names[1 + floor(random() * 10)::int] || ' ' || new.surname, 'idade_relativa', case when random() < 0.5 then 'mais velho' else 'mais novo' end)) from generate_series(1, n)), '[]');
  return new;
end $$;
create trigger characters_class_family before insert on public.characters for each row execute function private.set_class_family();

-- Personagens já existentes
update public.characters set char_class = case traits ->> 'afinidade'
  when 'fogo' then 'mago' when 'água' then 'curandeiro' when 'terra' then 'guardiao'
  when 'ar' then 'arqueiro' when 'luz' then 'guerreiro' else 'assassino' end where char_class is null;

-- Treino: o servidor controla o intervalo e o ganho; o cliente não envia quantidade.
create function public.train() returns public.characters language plpgsql security definer set search_path = '' as $$
declare c public.characters; gain int; x int; l int; need int;
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  select * into c from public.characters where user_id = auth.uid() and died_at is null for update;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
  if c.last_trained_at is not null and now() - c.last_trained_at < interval '60 seconds' then raise exception 'TREINO_EM_ESPERA'; end if;
  gain := 10 + floor(least(100, greatest(1, (c.traits ->> 'potencial_magico')::int)) / 10);
  l := c.level; x := c.xp + gain;
  loop
    need := floor(100 * power(l, 1.5));
    exit when l >= 50 or x < need;
    x := x - need; l := l + 1;
  end loop;
  if l >= 50 then l := 50; x := 0; end if;
  update public.characters set level = l, xp = x, last_trained_at = now() where id = c.id returning * into c;
  return c;
end $$;
revoke execute on function public.train() from public, anon;
grant execute on function public.train() to authenticated;

-- Pontos de atributo: 5 iniciais + 3 por nível; limite de 50 por atributo. Só o servidor grava.
alter table public.characters add column if not exists stats jsonb not null default '{}'::jsonb;

create function public.spend_stat(stat text, n int default 1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); spent int; cur int; total int;
begin
  if stat not in ('forca','defesa','vitalidade','regeneracao','energia','agilidade','precisao') then raise exception 'ATRIBUTO_INVALIDO'; end if;
  if n is null or n < 1 or n > 50 then raise exception 'QUANTIDADE_INVALIDA'; end if;
  total := 5 + 3 * (c.level - 1);
  select coalesce(sum(greatest(0, (value)::int)), 0) into spent from jsonb_each_text(c.stats);
  cur := coalesce((c.stats ->> stat)::int, 0);
  if spent + n > total then raise exception 'SEM_PONTOS'; end if;
  if cur + n > 50 then raise exception 'LIMITE_DO_ATRIBUTO'; end if;
  update public.characters set stats = public.characters.stats || jsonb_build_object(stat, cur + n) where id = c.id returning * into c;
  return c.stats;
end $$;

-- Redistribuir é gratuito por enquanto (decisão de design em aberto: poderia custar moedas).
create function public.reset_stats() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me();
begin update public.characters set stats = '{}'::jsonb where id = c.id; return '{}'::jsonb; end $$;

revoke execute on function public.spend_stat(text, int) from public, anon; grant execute on function public.spend_stat(text, int) to authenticated;
revoke execute on function public.reset_stats() from public, anon; grant execute on function public.reset_stats() to authenticated;

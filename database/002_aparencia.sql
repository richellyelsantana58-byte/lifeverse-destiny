alter table public.characters add column appearance jsonb;

-- Única escrita permitida ao jogador: a própria aparência, só com valores conhecidos.
create function public.set_appearance(look jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  sets text[] := array['knight','mage','rogue','barbarian'];
  allowed jsonb := jsonb_build_object(
    'head', sets, 'body', sets, 'arms', sets, 'legs', sets, 'cape', sets || array['none'],
    'hair', array['natural','espetado','longo','rabo','coque','moicano','black','franja','heroi'],
    'outfit', array['none','academia','sobretudo','capuz','haori','ninja'],
    'hairColor', array['preto','castanho','loiro','ruivo','prateado','azul','rosa','verde'],
    'hat', array['none','knight','mage','barbarian','coroa','chifres','aureola'],
    'color', array['original','rubi','oceano','floresta','ouro','roxo','rosa','sombra'],
    'accessory', array['none','oculos','mochila','asas','cachecol','katana','aura','venda'],
    'size', array['baixo','medio','alto']);
  k text; clean jsonb := '{}';
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  for k in select jsonb_object_keys(allowed) loop
    if jsonb_typeof(look -> k) is distinct from 'string' or not (allowed -> k) ? (look ->> k) then
      raise exception 'APARENCIA_INVALIDA';
    end if;
    clean := clean || jsonb_build_object(k, look ->> k);
  end loop;
  update public.characters set appearance = clean where user_id = auth.uid() and died_at is null;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
end $$;
revoke execute on function public.set_appearance(jsonb) from public, anon;
grant execute on function public.set_appearance(jsonb) to authenticated;

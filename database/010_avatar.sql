-- Aparência: novo campo opcional "avatar" (personagens anime VRM). Sem ele, vale o padrão estilizado.
create or replace function public.set_appearance(look jsonb) returns void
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
  avatars text[] := array['padrao','shino','shibu','fumiriya','darkness'];
begin
  if auth.uid() is null then raise exception 'NAO_AUTENTICADO'; end if;
  for k in select jsonb_object_keys(allowed) loop
    if jsonb_typeof(look -> k) is distinct from 'string' or not (allowed -> k) ? (look ->> k) then
      raise exception 'APARENCIA_INVALIDA';
    end if;
    clean := clean || jsonb_build_object(k, look ->> k);
  end loop;
  if look ? 'avatar' then
    if jsonb_typeof(look -> 'avatar') is distinct from 'string' or not ((look ->> 'avatar') = any (avatars)) then
      raise exception 'APARENCIA_INVALIDA';
    end if;
    clean := clean || jsonb_build_object('avatar', look ->> 'avatar');
  end if;
  update public.characters set appearance = clean where user_id = auth.uid() and died_at is null;
  if not found then raise exception 'SEM_PERSONAGEM'; end if;
end $$;
revoke execute on function public.set_appearance(jsonb) from public, anon;
grant execute on function public.set_appearance(jsonb) to authenticated;

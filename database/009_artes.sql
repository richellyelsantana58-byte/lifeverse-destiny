-- Artes de combate de maestria infinita (Percepção, Aura, Soberania). O XP só sobe pelo servidor.
alter table public.characters add column if not exists haki jsonb not null default '{}', add column if not exists haki_last jsonb not null default '{}';

create function private.art_level(xp numeric) returns int language sql immutable set search_path = '' as $$
  select greatest(1, 1 + floor(power(greatest(xp, 0) * 2.55 / 40, 1 / 2.55)))::int $$;

create function public.train_haki(kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.characters := private.me(); need int; new_xp bigint; lvl int; last timestamptz;
begin
  need := case kind when 'percepcao' then 3 when 'aura' then 5 when 'soberania' then 12 else null end;
  if need is null then raise exception 'ARTE_INVALIDA'; end if;
  if c.level < need then raise exception 'NIVEL_INSUFICIENTE'; end if;
  last := (c.haki_last ->> kind)::timestamptz;
  if last is not null and now() - last < interval '8 seconds' then raise exception 'TREINO_EM_ESPERA'; end if;
  new_xp := coalesce((c.haki ->> kind)::bigint, 0); lvl := private.art_level(new_xp);
  new_xp := new_xp + 10 + lvl / 4;
  update public.characters set haki = public.characters.haki || jsonb_build_object(kind, new_xp), haki_last = public.characters.haki_last || jsonb_build_object(kind, now()) where id = c.id returning * into c;
  return c.haki;
end $$;
revoke execute on function public.train_haki(text) from public, anon; grant execute on function public.train_haki(text) to authenticated;
revoke execute on function private.art_level(numeric) from public, anon, authenticated;

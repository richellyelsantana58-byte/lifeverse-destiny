-- Novos tipos de ataque com efeitos próprios; as habilidades supremas passam a usá-los (não apaga nada).
alter table public.power_abilities drop constraint if exists power_abilities_kind_check;
alter table public.power_abilities add constraint power_abilities_kind_check check (kind in ('melee','bolt','nova','volley','heal','buff','beam','storm','wave'));
update public.power_abilities set kind = case kind when 'bolt' then 'beam' when 'nova' then 'storm' when 'melee' then 'wave' else kind end
 where form = 'ultimate' and kind in ('bolt','nova','melee');

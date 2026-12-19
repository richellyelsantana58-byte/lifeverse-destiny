create index if not exists past_lives_user_idx on private.past_lives(user_id);
create index if not exists character_powers_power_idx on public.character_powers(power_id);
create index if not exists ledger_character_idx on public.ledger(character_id);
create index if not exists power_abilities_power_idx on public.power_abilities(power_id);
create index if not exists powers_archetype_idx on public.powers(archetype_id);
create index if not exists powers_rank_idx on public.powers(rank);

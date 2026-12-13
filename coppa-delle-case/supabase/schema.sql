-- Coppa delle Case: schema iniziale Supabase
-- Esegui tutto questo file nell'SQL Editor del tuo progetto Supabase.

create table if not exists public.houses (
  id text primary key,
  name text not null,
  emblem text not null,
  color text not null,
  points integer not null default 0 check (points >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.score_events (
  id bigint generated always as identity primary key,
  house_id text not null references public.houses(id),
  house_name text not null,
  delta integer not null check (delta <> 0),
  reason text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

insert into public.houses (id, name, emblem, color, points) values
 ('grifondoro','Grifondoro','🦁','#b83a38',0),
 ('serpeverde','Serpeverde','🐍','#28734d',0),
 ('corvonero','Corvonero','🦅','#345d9c',0),
 ('tassorosso','Tassorosso','🦡','#c49a32',0)
on conflict (id) do nothing;

alter table public.houses enable row level security;
alter table public.score_events enable row level security;

drop policy if exists "Public can read houses" on public.houses;
create policy "Public can read houses" on public.houses
  for select to anon, authenticated using (true);

drop policy if exists "Public can read score events" on public.score_events;
create policy "Public can read score events" on public.score_events
  for select to anon, authenticated using (true);

-- Le scritture dirette da browser sono vietate. Le modifiche passano
-- esclusivamente dalle funzioni sottostanti, che richiedono un utente autenticato.
revoke insert, update, delete on public.houses from anon, authenticated;
revoke insert, update, delete on public.score_events from anon, authenticated;

create or replace function public.record_score(
  p_house_id text,
  p_delta integer,
  p_reason text default ''
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if auth.uid() is null then
    raise exception 'Accesso organizzatore richiesto.';
  end if;
  if p_delta = 0 or abs(p_delta) > 100000 then
    raise exception 'Valore punti non valido.';
  end if;

  update public.houses
     set points = points + p_delta, updated_at = now()
   where id = p_house_id
     and points + p_delta >= 0
   returning name into v_name;

  if v_name is null then
    raise exception 'Casa non trovata oppure punteggio insufficiente.';
  end if;

  insert into public.score_events(house_id, house_name, delta, reason, created_by)
  values (p_house_id, v_name, p_delta, coalesce(nullif(trim(p_reason), ''), 'Punteggio aggiornato'), auth.uid());
end;
$$;

create or replace function public.reset_competition()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Accesso organizzatore richiesto.';
  end if;
  delete from public.score_events;
  update public.houses set points = 0, updated_at = now();
end;
$$;

revoke all on function public.record_score(text, integer, text) from public;
revoke all on function public.reset_competition() from public;
grant execute on function public.record_score(text, integer, text) to authenticated;
grant execute on function public.reset_competition() to authenticated;

-- Abilita Realtime per entrambe le tabelle (ignora se già presenti).
do $$
begin
  alter publication supabase_realtime add table public.houses;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.score_events;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

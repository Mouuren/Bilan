-- ============================================================
-- schema.sql : tables du Bilan de vie mensuel. À lancer dans Supabase → SQL Editor. Peut être relancé sans risque.
-- Prérequis : socle/sql/commun.sql et socle/sql/maj-1.1.sql déjà lancés (c'est fait pour le Journal).
-- Tout ce qui est créé ici commence par bilan_ (plus un déclencheur sur commun_rappels, limité à l'appli « bilan »).
--
-- Le scellé est garanti par la base, pas seulement par l'appli :
--   - un mois scellé (ou sauté) ne peut plus être modifié, ni rouvert ;
--   - ses réponses ne sont plus renvoyées à l'appli jusqu'à l'ouverture du récap de son année
--     (le 8 janvier suivant, ou dès que décembre est scellé) ;
--   - chaque nuit, les brouillons dont le délai est passé (le 7 du mois suivant) sont scellés tout seuls.
-- ============================================================

-- ===== Paramètres : premier mois, récaps déjà ouverts =====
create table if not exists bilan_parametres (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  valeurs jsonb not null default '{}'::jsonb,
  maj_le timestamptz default now()
);

-- ===== Questions fixes, posées chaque mois =====
-- type : note (0 à 10), texte, court (un mot), ouinon, chiffre, choix (options = liste de libellés)
create table if not exists bilan_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ordre int not null default 0,
  texte text not null check (length(texte) between 1 and 300),
  type text not null default 'texte' check (type in ('note', 'texte', 'court', 'ouinon', 'chiffre', 'choix')),
  icone text,
  options jsonb not null default '[]'::jsonb,
  masquee boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- ===== Banque : MES questions surprises (les 60 de départ sont dans appli/pages/banque-questions.js) =====
create table if not exists bilan_banque (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  texte text not null check (length(texte) between 1 and 300),
  theme text not null default 'À moi',
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- ===== Mois : un par bilan. Visible même scellé (état, questions tirées), jamais les réponses =====
-- tirees : id des 2 questions surprises du mois ; echanges : « Autre question » déjà utilisé pour chacune
create table if not exists bilan_mois (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mois text not null check (mois ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  etat text not null default 'brouillon' check (etat in ('brouillon', 'scelle', 'saute')),
  tirees jsonb not null default '[]'::jsonb,
  echanges jsonb not null default '[false, false]'::jsonb,
  scelle_le timestamptz,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (user_id, mois)
);

-- ===== Réponses : une ligne par mois et par question, avec une copie de la question =====
create table if not exists bilan_reponses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mois text not null,
  question_id text not null,
  question jsonb not null default '{}'::jsonb,   -- { texte, type, icone, options, surprise, theme, ordre }
  valeur jsonb,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (user_id, mois, question_id)
);
create index if not exists bilan_reponses_mois on bilan_reponses (user_id, mois);

-- ============================================================
-- Calendrier (heure de Paris)
-- ============================================================

-- Aujourd'hui à Paris. Le réglage bilan.aujourdhui ne sert qu'aux tests.
create or replace function bilan_aujourdhui() returns date
language sql stable set search_path = public as $$
  select coalesce(nullif(current_setting('bilan.aujourdhui', true), '')::date, (now() at time zone 'Europe/Paris')::date);
$$;

-- Dernier jour d'un mois 'AAAA-MM'
create or replace function bilan_dernier_jour(p_mois text) returns date
language sql immutable as $$
  select ((p_mois || '-01')::date + interval '1 month' - interval '1 day')::date;
$$;

-- Dernier jour pour remplir un mois : le 7 du mois suivant
create or replace function bilan_limite(p_mois text) returns date
language sql immutable as $$
  select ((p_mois || '-01')::date + interval '1 month' + interval '6 days')::date;
$$;

-- Le mois dont le bilan est ouvert aujourd'hui (du dernier jour du mois au 7 du suivant), sinon null
create or replace function bilan_mois_ouvert() returns text
language sql stable set search_path = public as $$
  select case
    when d = bilan_dernier_jour(to_char(d, 'YYYY-MM')) then to_char(d, 'YYYY-MM')
    when extract(day from d) <= 7 then to_char(d - interval '1 month', 'YYYY-MM')
  end
  from (select bilan_aujourdhui() as d) x;
$$;

-- Le récap d'une année est ouvert le 8 janvier suivant, ou dès que décembre est scellé
create or replace function bilan_recap_ouvert(p_user uuid, p_annee int) returns boolean
language sql stable security definer set search_path = public as $$
  select bilan_aujourdhui() >= make_date(p_annee + 1, 1, 8)
      or exists (select 1 from bilan_mois where user_id = p_user and mois = p_annee || '-12' and etat <> 'brouillon');
$$;

-- Les réponses d'un mois sont lisibles tant qu'il est en brouillon, puis seulement après le récap
create or replace function bilan_lisible(p_mois text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bilan_mois where user_id = auth.uid() and mois = p_mois and etat = 'brouillon')
      or bilan_recap_ouvert(auth.uid(), left(p_mois, 4)::int);
$$;

-- Les réponses d'un mois ne s'écrivent que pendant sa période, et tant qu'il est en brouillon
create or replace function bilan_modifiable(p_mois text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_mois = bilan_mois_ouvert()
     and exists (select 1 from bilan_mois where user_id = auth.uid() and mois = p_mois and etat = 'brouillon');
$$;

-- ============================================================
-- Sécurité
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['bilan_parametres', 'bilan_questions', 'bilan_banque', 'bilan_mois', 'bilan_reponses'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "mes_lignes" on %I', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
  foreach t in array array['bilan_parametres', 'bilan_questions', 'bilan_banque'] loop
    execute format('create policy "mes_lignes" on %I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- Mois : on voit les siens ; on ne crée que le mois ouvert ; on ne modifie qu'un brouillon ; jamais de suppression
drop policy if exists "mois_voir" on bilan_mois;
drop policy if exists "mois_creer" on bilan_mois;
drop policy if exists "mois_modifier" on bilan_mois;
create policy "mois_voir" on bilan_mois for select to authenticated using (auth.uid() = user_id);
create policy "mois_creer" on bilan_mois for insert to authenticated
  with check (auth.uid() = user_id and etat = 'brouillon' and mois = bilan_mois_ouvert());
create policy "mois_modifier" on bilan_mois for update to authenticated
  using (auth.uid() = user_id and etat = 'brouillon') with check (auth.uid() = user_id);
revoke delete on bilan_mois from authenticated;

-- Réponses : lisibles selon bilan_lisible, modifiables selon bilan_modifiable
drop policy if exists "reponses_voir" on bilan_reponses;
drop policy if exists "reponses_creer" on bilan_reponses;
drop policy if exists "reponses_modifier" on bilan_reponses;
drop policy if exists "reponses_supprimer" on bilan_reponses;
create policy "reponses_voir" on bilan_reponses for select to authenticated using (auth.uid() = user_id and bilan_lisible(mois));
create policy "reponses_creer" on bilan_reponses for insert to authenticated with check (auth.uid() = user_id and bilan_modifiable(mois));
create policy "reponses_modifier" on bilan_reponses for update to authenticated
  using (auth.uid() = user_id and bilan_modifiable(mois)) with check (auth.uid() = user_id and bilan_modifiable(mois));
create policy "reponses_supprimer" on bilan_reponses for delete to authenticated using (auth.uid() = user_id and bilan_modifiable(mois));

-- Un mois ne change jamais de nom, et un mois scellé ne redevient jamais brouillon
create or replace function bilan_mois_garde() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.mois <> old.mois then raise exception 'Un bilan ne change pas de mois'; end if;
  if old.etat <> 'brouillon' then raise exception 'Ce mois est scellé'; end if;
  if new.etat <> 'brouillon' and new.scelle_le is null then new.scelle_le := now(); end if;
  return new;
end $$;
drop trigger if exists bilan_mois_garde on bilan_mois;
create trigger bilan_mois_garde before update on bilan_mois for each row execute function bilan_mois_garde();

-- ============================================================
-- Rappels : dates calculées par la base (dernier jour du mois, le 3, le 6, le 8 janvier)
-- Le déclencheur s'applique à chaque enregistrement d'un rappel de l'appli « bilan » dans commun_rappels :
-- il fixe la date d'envoi (du = au) et écrit le titre et le texte de la notification, avec le nom du mois.
-- ============================================================

-- Le prochain mois à remplir (le premier non scellé dont le délai n'est pas passé)
create or replace function bilan_prochain_mois(p_user uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  d date := bilan_aujourdhui();
  debut text := coalesce((select valeurs->>'debut' from bilan_parametres where user_id = p_user), '2027-01');
  m text;
begin
  m := greatest(to_char(d - interval '1 month', 'YYYY-MM'), debut);
  loop
    if bilan_limite(m) >= d and not exists (select 1 from bilan_mois where user_id = p_user and mois = m and etat <> 'brouillon') then
      return m;
    end if;
    m := to_char((m || '-01')::date + interval '1 month', 'YYYY-MM');
  end loop;
end $$;

create or replace function bilan_rappels_dates() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m text;
  jour date;
  noms text[] := array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  nom text;
  d date := bilan_aujourdhui();
begin
  if new.appli <> 'bilan' then return new; end if;
  m := bilan_prochain_mois(new.user_id);
  nom := noms[split_part(m, '-', 2)::int];
  nom := case when left(nom, 1) in ('a', 'o') then 'd''' || nom else 'de ' || nom end;
  if new.rappel = 'ouverture' then
    jour := bilan_dernier_jour(m);
    new.titre := 'Ton bilan ' || nom || ' est ouvert';
    new.texte := 'Dix minutes pour faire le point sur ton mois.';
  elsif new.rappel = 'relance-3' then
    jour := (m || '-01')::date + interval '1 month' + interval '2 days';
    new.titre := 'Plus que 4 jours pour ton bilan ' || nom;
    new.texte := 'Tes réponses t''attendent, tu as jusqu''au 7.';
  elsif new.rappel = 'relance-6' then
    jour := (m || '-01')::date + interval '1 month' + interval '5 days';
    new.titre := 'Dernier jour demain pour ton bilan ' || nom;
    new.texte := 'Demain soir, il sera scellé tel quel.';
  elsif new.rappel = 'recap' then
    jour := make_date(extract(year from d)::int + case when extract(month from d) = 1 and extract(day from d) <= 8 then 0 else 1 end, 1, 8);
    new.titre := 'Ton année t''attend';
    new.texte := 'Tes enveloppes sont prêtes à être ouvertes.';
    -- Pas de récap à annoncer si l'année n'a aucun bilan (avant le premier mois, par exemple)
    if not exists (select 1 from bilan_mois where user_id = new.user_id and left(mois, 4) = (extract(year from jour)::int - 1)::text) then
      jour := date '2000-01-01';
    end if;
  else
    return new;
  end if;
  new.du := jour;
  new.au := jour;
  return new;
end $$;
drop trigger if exists bilan_rappels_dates on commun_rappels;
create trigger bilan_rappels_dates before insert or update on commun_rappels
  for each row when (new.appli = 'bilan') execute function bilan_rappels_dates();

-- ============================================================
-- Sceller un mois (bouton « Sceller le mois », demande une connexion)
-- ============================================================
create or replace function bilan_sceller(p_mois text) returns text
language plpgsql security invoker set search_path = public as $$
declare e text;
begin
  update bilan_mois set etat = 'scelle', scelle_le = now(), maj_le = now()
  where user_id = auth.uid() and mois = p_mois and etat = 'brouillon'
  returning etat into e;
  if e is null then
    select etat into e from bilan_mois where user_id = auth.uid() and mois = p_mois;
  end if;
  update commun_rappels set maj_le = now() where user_id = auth.uid() and appli = 'bilan';   -- recalcule les dates
  return coalesce(e, 'absent');
end $$;
revoke execute on function bilan_sceller(text) from public, anon;
grant execute on function bilan_sceller(text) to authenticated;

-- ============================================================
-- Chaque nuit : scellé automatique des brouillons en retard, puis dates des rappels
-- ============================================================
create or replace function bilan_nuit() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update bilan_mois m set
    etat = case when exists (
      select 1 from bilan_reponses r where r.user_id = m.user_id and r.mois = m.mois
        and r.valeur is not null and r.valeur not in ('null'::jsonb, '""'::jsonb)
    ) then 'scelle' else 'saute' end,
    scelle_le = now(), maj_le = now()
  where etat = 'brouillon' and bilan_limite(mois) < bilan_aujourdhui();
  get diagnostics n = row_count;
  update commun_rappels set maj_le = now() where appli = 'bilan';
  return n;
end $$;
revoke execute on function bilan_nuit() from public, anon, authenticated;

-- 00:30 à Paris en hiver (23:30 UTC), 01:30 en été
select cron.schedule('bilan-nuit', '30 23 * * *', 'select bilan_nuit()');

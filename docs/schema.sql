-- ============================================================================
-- FinControl 2.0 — Migration inicial (schema novo do zero)  [PROPOSTA — Fase 3]
-- Alvo: Supabase (PostgreSQL). Aplicar SOMENTE após aprovação das Fases 0–4.
-- Convenções: id uuid, user_id -> auth.users, RLS user_id = auth.uid(),
-- dinheiro numeric(14,2), competência 'YYYY-MM' em text. Detalhes: docs/ARQUITETURA.md
-- ============================================================================

create extension if not exists pgcrypto;   -- gen_random_uuid()

-- ------------------------------ Enums ---------------------------------------
create type account_type    as enum ('checking','savings','cash','investment');
create type category_kind   as enum ('expense','income');
create type txn_type         as enum ('expense','income');
create type txn_status       as enum ('pending','cleared');
create type invoice_status   as enum ('open','closed','paid');
create type recur_frequency  as enum ('daily','weekly','biweekly','monthly','yearly','custom');

-- --------------------------- Helpers/Triggers -------------------------------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Cria o profile automaticamente no signup
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  );
  return new;
end $$;

-- ------------------------------ Tabelas -------------------------------------
create table profiles (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references auth.users(id) on delete cascade,
  name           text,
  avatar_url     text,
  monthly_income numeric(14,2),
  prefs          jsonb not null default '{}'::jsonb,          -- tema, efeitos de vidro, moeda
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table accounts (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references auth.users(id) on delete cascade,
  name                    text not null,
  bank                    text,
  type                    account_type not null default 'checking',
  initial_balance         numeric(14,2) not null default 0,
  color                   text,
  icon                    text,
  include_in_consolidated boolean not null default true,
  archived                boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create table cards (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  brand        text,
  bank         text,
  limit_amount numeric(14,2) not null default 0,
  closing_day  int not null check (closing_day between 1 and 31),
  due_day      int not null check (due_day between 1 and 31),
  color        text,
  last4        text,
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  kind       category_kind not null,
  color      text,
  icon       text,
  parent_id  uuid references categories(id) on delete set null,   -- subcategoria
  archived   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table budgets (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  category_id  uuid not null references categories(id) on delete cascade,
  month_ref    text not null check (month_ref ~ '^[0-9]{4}-[0-9]{2}$'),
  limit_amount numeric(14,2) not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, category_id, month_ref)
);

create table card_invoices (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  card_id              uuid not null references cards(id) on delete cascade,
  competence_month     text not null check (competence_month ~ '^[0-9]{4}-[0-9]{2}$'),
  closing_date         date,
  due_date             date,
  status               invoice_status not null default 'open',
  paid_amount          numeric(14,2) check (paid_amount >= 0),
  paid_date            date,
  paid_from_account_id uuid references accounts(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (user_id, card_id, competence_month)
);

create table recurrence_rules (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        txn_type not null,
  description text not null,
  amount      numeric(14,2) not null default 0 check (amount >= 0),
  category_id uuid references categories(id) on delete set null,
  account_id  uuid references accounts(id) on delete set null,
  card_id     uuid references cards(id) on delete set null,
  frequency   recur_frequency not null,
  interval_n  int not null default 1 check (interval_n >= 1),
  anchor_day  int,                                   -- dia do mês/semana, conforme frequency
  start_date  date not null,
  end_date    date,
  active       boolean not null default true,
  auto_confirm boolean not null default false,                   -- materializa já pago/recebido
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (not (account_id is not null and card_id is not null))   -- só um meio de pagamento
);

create table transactions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  type                 txn_type not null,
  description          text not null default '',
  amount               numeric(14,2) not null default 0 check (amount >= 0),   -- previsto
  paid_amount          numeric(14,2) check (paid_amount >= 0),                  -- realizado
  category_id          uuid references categories(id) on delete set null,
  account_id           uuid references accounts(id) on delete set null,        -- caixa
  card_id              uuid references cards(id) on delete set null,           -- cartão
  invoice_id           uuid references card_invoices(id) on delete set null,
  competence_month     text not null check (competence_month ~ '^[0-9]{4}-[0-9]{2}$'),
  cash_date            date,                                                    -- caixa (null=pendente)
  event_date           date,                                                    -- data do fato (compra/lançamento)
  due_date             date,
  status               txn_status not null default 'pending',
  installment_group_id uuid,
  installment_current  int,
  installment_total    int,
  recurrence_rule_id   uuid references recurrence_rules(id) on delete set null,
  import_hash          text,                                                    -- anti-duplicação de import
  notes                text,
  archived             boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (not (card_id is not null and account_id is not null)),                -- cartão XOR conta
  check (installment_current is null or installment_total is null
         or installment_current <= installment_total)
);

create table transfers (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  from_account_id uuid not null references accounts(id) on delete cascade,
  to_account_id   uuid not null references accounts(id) on delete cascade,
  amount          numeric(14,2) not null check (amount > 0),
  date            date not null,
  description     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);

create table goals (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  name              text not null,
  target_amount     numeric(14,2) not null default 0 check (target_amount >= 0),
  target_date       date,
  linked_account_id uuid references accounts(id) on delete set null,
  archived          boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table goal_contributions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  goal_id     uuid not null references goals(id) on delete cascade,
  amount      numeric(14,2) not null check (amount > 0),
  date        date not null,
  transfer_id uuid references transfers(id) on delete set null,   -- preenchido se moveu $ real
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ------------------------------ Índices -------------------------------------
create index on accounts            (user_id, archived);
create index on cards               (user_id, archived);
create index on categories          (user_id, kind, archived);
create index on card_invoices       (user_id, card_id, competence_month);
create index on card_invoices       (user_id, status);
create index on transactions        (user_id, competence_month);
create index on transactions        (user_id, account_id, cash_date);
create index on transactions        (user_id, card_id, invoice_id);
create index on transactions        (user_id, status, due_date);
create unique index on transactions (recurrence_rule_id, competence_month)
  where recurrence_rule_id is not null;                            -- materialização idempotente
create unique index on transactions (user_id, import_hash);        -- anti-duplicação de import
-- índice "cheio" (não parcial): o upsert/ON CONFLICT via API não reconhece índice
-- parcial como alvo; NULL já é sempre distinto no Postgres, então lançamentos
-- normais (import_hash nulo) não são afetados.
create index on transfers           (user_id, from_account_id);
create index on transfers           (user_id, to_account_id);
create index on goal_contributions  (user_id, goal_id);

-- --------------------- updated_at em todas as tabelas -----------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','accounts','cards','categories','budgets','card_invoices',
    'recurrence_rules','transactions','transfers','goals','goal_contributions'
  ] loop
    execute format(
      'create trigger trg_%1$s_updated before update on %1$s
       for each row execute function set_updated_at()', t);
  end loop;
end $$;

-- ------------------------------ RLS -----------------------------------------
-- Cada usuário só acessa as próprias linhas (isolamento por RLS).
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','accounts','cards','categories','budgets','card_invoices',
    'recurrence_rules','transactions','transfers','goals','goal_contributions'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for select using (user_id = auth.uid())',      t||'_sel', t);
    execute format('create policy %I on %I for insert with check (user_id = auth.uid())',  t||'_ins', t);
    execute format('create policy %I on %I for update using (user_id = auth.uid())
                    with check (user_id = auth.uid())',                                    t||'_upd', t);
    execute format('create policy %I on %I for delete using (user_id = auth.uid())',       t||'_del', t);
  end loop;
end $$;

-- ---------------------- Trigger de novo usuário -----------------------------
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Fim da migration 0001. Views derivadas (account_ledger, account_balance,
-- card_available_limit, budget_usage) ficam em 0002_views.sql — ver ARQUITETURA §5.11.

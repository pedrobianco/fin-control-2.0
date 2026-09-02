-- Migration 0005 — importação de planilhas: hash anti-duplicação em transactions.
-- Rodar no SQL Editor do Supabase. (Já incluída no docs/schema.sql para instalações novas.)

alter table transactions add column if not exists import_hash text;

create unique index if not exists transactions_user_import_hash_uq
  on transactions (user_id, import_hash) where import_hash is not null;

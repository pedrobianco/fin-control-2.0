-- Migration 0006 — corrige o índice anti-duplicação de import.
-- O índice da migration 0005 era PARCIAL (where import_hash is not null), e o
-- upsert/ON CONFLICT da API do Supabase não reconhece índice parcial como alvo
-- ("there is no unique or exclusion constraint matching the ON CONFLICT
-- specification"). A correção é um índice único "cheio" — o Postgres já trata
-- NULL como sempre distinto, então lançamentos normais (sem import_hash) continuam
-- sem nenhuma restrição; só duas linhas com o MESMO import_hash colidem.

drop index if exists transactions_user_import_hash_uq;
create unique index if not exists transactions_user_import_hash_uq
  on transactions (user_id, import_hash);

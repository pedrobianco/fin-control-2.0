-- Migration 0003 — recorrência: auto-confirmar (materializa já pago/recebido).
-- Rodar no SQL Editor do Supabase. (Já incluída no docs/schema.sql para instalações novas.)

alter table recurrence_rules add column if not exists auto_confirm boolean not null default false;

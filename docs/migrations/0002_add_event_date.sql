-- Migration 0002 — adiciona event_date (data do fato) em transactions.
-- Rodar no SQL Editor do Supabase antes de testar o M4.
-- (Já incluída no docs/schema.sql para instalações novas.)

alter table transactions add column if not exists event_date date;

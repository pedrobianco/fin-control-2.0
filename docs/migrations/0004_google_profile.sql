-- Migration 0004 — perfil: foto do Google (avatar) + nome com fallback para OAuth.
-- Rodar no SQL Editor do Supabase. (Já incluída no docs/schema.sql para instalações novas.)

alter table profiles add column if not exists avatar_url text;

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

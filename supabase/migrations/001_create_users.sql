create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  name text not null,
  role text not null check (role in ('admin','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

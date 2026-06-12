create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  token_number integer not null,
  order_date date not null default current_date,
  total_paise integer not null check (total_paise >= 0),
  payment_mode text not null check (payment_mode in ('cash','upi','card')),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  item_id uuid references public.items(id),
  variant_id uuid references public.variants(id),
  item_name text not null,
  variant_label text not null,
  price_paise integer not null,
  quantity integer not null default 1 check (quantity > 0)
);

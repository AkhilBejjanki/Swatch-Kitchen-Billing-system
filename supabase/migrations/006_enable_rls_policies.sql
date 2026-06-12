alter table public.users enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.token_sequence enable row level security;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid()
$$;

create policy users_read_self_or_admin on public.users
for select using (id = auth.uid() or public.current_user_role() = 'admin');

create policy menu_read_authenticated_categories on public.categories
for select using (auth.role() = 'authenticated');
create policy menu_read_authenticated_items on public.items
for select using (auth.role() = 'authenticated');
create policy menu_read_authenticated_variants on public.variants
for select using (auth.role() = 'authenticated');

create policy menu_admin_write_categories on public.categories
for all using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy menu_admin_write_items on public.items
for all using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy menu_admin_write_variants on public.variants
for all using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');

create policy orders_insert_authenticated on public.orders
for insert with check (auth.role() = 'authenticated');
create policy orders_select_authenticated on public.orders
for select using (auth.role() = 'authenticated');
create policy order_items_insert_authenticated on public.order_items
for insert with check (auth.role() = 'authenticated');
create policy order_items_select_authenticated on public.order_items
for select using (auth.role() = 'authenticated');

create policy token_sequence_service_only on public.token_sequence
for all using (false) with check (false);

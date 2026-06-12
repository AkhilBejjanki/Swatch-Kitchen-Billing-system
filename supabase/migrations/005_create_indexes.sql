create index if not exists orders_order_date_idx on public.orders(order_date);
create unique index if not exists orders_token_number_order_date_uidx on public.orders(token_number, order_date);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists items_category_id_idx on public.items(category_id);
create index if not exists items_is_available_idx on public.items(is_available);

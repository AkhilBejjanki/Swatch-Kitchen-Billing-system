create table if not exists public.token_sequence (
  id integer primary key default 1,
  current_date date not null,
  last_token integer not null default 0,
  constraint token_sequence_single_row check (id = 1)
);

insert into public.token_sequence (id, current_date, last_token)
values (1, current_date, 0)
on conflict (id) do nothing;

create or replace function public.create_order_with_token(
  p_created_by uuid,
  p_total_paise integer,
  p_payment_mode text,
  p_items jsonb
)
returns table(order_id uuid, token_number integer, created_at timestamptz)
language plpgsql
security definer
as $$
declare
  v_today date := current_date;
  v_token integer;
  v_order_id uuid;
  v_created_at timestamptz;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  perform 1 from public.token_sequence where id = 1 for update;

  update public.token_sequence
  set
    current_date = v_today,
    last_token = case when current_date = v_today then last_token + 1 else 1 end
  where id = 1
  returning last_token into v_token;

  insert into public.orders (token_number, order_date, total_paise, payment_mode, created_by)
  values (v_token, v_today, p_total_paise, p_payment_mode, p_created_by)
  returning id, orders.created_at into v_order_id, v_created_at;

  insert into public.order_items (
    order_id,
    item_id,
    variant_id,
    item_name,
    variant_label,
    price_paise,
    quantity
  )
  select
    v_order_id,
    item_id,
    variant_id,
    item_name,
    variant_label,
    price_paise,
    quantity
  from jsonb_to_recordset(p_items) as item_rows(
    item_id uuid,
    variant_id uuid,
    item_name text,
    variant_label text,
    price_paise integer,
    quantity integer
  );

  return query select v_order_id, v_token, v_created_at;
end;
$$;

create or replace function public.reset_token_sequence()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.token_sequence
  set current_date = CURRENT_DATE,
      last_token = 0
  where id = 1;
end;
$$;

insert into public.categories (name, display_order)
values
  ('Meals', 1),
  ('Snacks', 2),
  ('Drinks', 3)
on conflict do nothing;

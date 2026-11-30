-- Fremmednøkkel order_items.product_id trenger egen indeks (advisor 0001)
create index if not exists order_items_product_id_idx on public.order_items (product_id);

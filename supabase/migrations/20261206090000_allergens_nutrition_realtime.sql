-- Allergener (de 14 i matinformasjonsforskriften) og næringsinnhold på produkter og tilvalg.
-- allergens = null betyr «ikke registrert», tom liste betyr «ingen allergener».
alter table public.products
  add column if not exists allergens text[],
  add column if not exists may_contain text[] not null default '{}',
  add column if not exists nutrition jsonb,
  add column if not exists portion_g integer check (portion_g is null or portion_g between 1 and 5000),
  add column if not exists allergens_checked_at timestamptz;

alter table public.products
  add constraint products_allergens_valid check (
    allergens is null or allergens <@ array['gluten','skalldyr','egg','fisk','peanotter','soya','melk','notter','selleri','sennep','sesam','sulfitt','lupin','blotdyr']::text[]
  ),
  add constraint products_may_contain_valid check (
    may_contain <@ array['gluten','skalldyr','egg','fisk','peanotter','soya','melk','notter','selleri','sennep','sesam','sulfitt','lupin','blotdyr']::text[]
  ),
  add constraint products_nutrition_object check (nutrition is null or jsonb_typeof(nutrition) = 'object');

alter table public.product_options
  add column if not exists allergens text[] not null default '{}';
alter table public.product_options
  add constraint product_options_allergens_valid check (
    allergens <@ array['gluten','skalldyr','egg','fisk','peanotter','soya','melk','notter','selleri','sennep','sesam','sulfitt','lupin','blotdyr']::text[]
  );

-- Sanntid for internkontroll-oversikten (RLS gjelder også for sanntidshendelser)
alter publication supabase_realtime add table public.ik_deviations;
alter publication supabase_realtime add table public.ik_temperature_logs;

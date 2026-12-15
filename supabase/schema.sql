-- ============================================================
--  Belahma | بلحمة — مخطط قاعدة البيانات (Supabase / Postgres)
--  الاستخدام: Supabase → SQL Editor → New query → الصق الكل → Run
--  الملف آمن للتشغيل أكتر من مرة (idempotent).
-- ============================================================
--
--  ⚠️ مستوى الأمان في النسخة دي: ديمو.
--  الـ anon key ظاهر في كود الصفحة، فمعاه أي حد يقدر يقرأ المنيو (طبيعي)
--  وكمان يكتب طلبات. الكتابة على المنيو والإعدادات والفلوس مفعّلة للـanon
--  في المرحلة دي عشان الأدمن يشتغل من غير سيرفر، ولازم تتقفل قبل النشر
--  الحقيقي: Supabase Auth للأدمن + سياسات على role، أو Edge Function،
--  والباسوردات تتخزن hash (متعمول هنا بـcrypt) وتتحقق من السيرفر.
-- ============================================================

create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";

-- ─────────────────────────────────────────────── 1) الهوية والإعدادات
create table if not exists public.settings (
  id              smallint primary key default 1 check (id = 1),
  name_ar         text not null default 'بلحمة',
  name_en         text not null default 'Belahma',
  tagline_ar      text not null default 'من عالم الفحم',
  tagline_en      text not null default 'From the World of Charcoal',
  description_ar  text default '',
  description_en  text default '',
  logo_url        text,
  favicon_url     text,
  location_ar     text default '',
  location_en     text default '',
  maps_url        text,
  phone           text,
  whatsapp        text,
  social          jsonb not null default '{}'::jsonb,        -- {facebook,instagram,tiktok}
  hours           jsonb not null default '{"open":"12:00","close":"02:00"}'::jsonb,
  weekly_hours    jsonb not null default '{}'::jsonb,        -- {"0":{...},"1":{...}} لو الدوام مختلف كل يوم
  holidays        jsonb not null default '[]'::jsonb,        -- [{date,reason}]
  temp_closed     boolean not null default false,
  currency        text not null default 'ج.م',
  delivery_fee    numeric(10,2) not null default 15,
  brand_color     text not null default '#ff4d1a',
  menu_url        text,
  website_url     text,
  domain          text,
  admin_pin_hash  text,                                      -- crypt('2008', gen_salt('bf'))
  staff_pin_hash  text,                                      -- crypt('2000', gen_salt('bf'))
  updated_at      timestamptz not null default now()
);

-- ─────────────────────────────────────────────── 2) المنيو
create table if not exists public.categories (
  id              text primary key,                          -- grill, kofta, liver ...
  slug            text,
  name_ar         text not null,
  name_en         text not null,
  emoji           text default '🍽️',
  image_url       text,
  color_primary   text not null default '#ff4d1a',
  color_secondary text not null default '#ffb020',
  glow_color      text,
  gradient        jsonb not null default '{}'::jsonb,        -- إعدادات إضافية للجرادينت
  animation       text not null default 'rise',              -- flicker | pulse | sway | rise | spark
  visible         boolean not null default true,
  position        int not null default 0,
  created_at      timestamptz not null default now()
);

create table if not exists public.items (
  id             text primary key,
  category_id    text not null references public.categories(id) on delete cascade,
  name_ar        text not null,
  name_en        text not null,
  description_ar text default '',
  description_en text default '',
  price          numeric(10,2) not null default 0,
  old_price      numeric(10,2),
  image_url      text,
  emoji          text default '🍽️',
  badge          text not null default '' check (badge in ('','new','best','special','offer')),
  discount_pct   int not null default 0,
  available      boolean not null default true,
  popular        boolean not null default false,
  is_new         boolean not null default false,
  prep_time      int,
  calories       int,
  tags           text[] not null default '{}',
  position       int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.item_sizes (
  id          bigserial primary key,
  item_id     text not null references public.items(id) on delete cascade,
  name_ar     text not null,
  name_en     text not null,
  price_delta numeric(10,2) not null default 0,
  position    int not null default 0
);

create table if not exists public.item_extras (
  id        bigserial primary key,
  item_id   text not null references public.items(id) on delete cascade,
  name_ar   text not null,
  name_en   text not null,
  price     numeric(10,2) not null default 0,
  position  int not null default 0
);

-- ─────────────────────────────────────────────── 3) الطلبات
create sequence if not exists public.order_code_seq start with 101;

create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  code          text not null default ('#' || nextval('public.order_code_seq')),
  table_number  text,
  customer_name text,
  customer_phone text,
  note          text not null default '',
  subtotal      numeric(10,2) not null default 0,
  delivery_fee  numeric(10,2) not null default 0,
  total         numeric(10,2) not null default 0,
  currency      text not null default 'ج.م',
  status        text not null default 'new'
                check (status in ('new','accepted','preparing','ready','completed','cancelled')),
  lang          text not null default 'ar',
  channel       text not null default 'qr',                   -- qr | link | phone
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.order_items (
  id           bigserial primary key,
  order_id     uuid not null references public.orders(id) on delete cascade,
  item_id      text,                                          -- بدون FK: الأصناف ممكن تتغير والفاتورة تفضل
  name_ar      text not null,
  name_en      text not null,
  unit_price   numeric(10,2) not null default 0,
  qty          int not null default 1 check (qty > 0),
  size_name_ar text,
  size_name_en text,
  extras       jsonb not null default '[]'::jsonb,
  note         text not null default ''
);

-- ─────────────────────────────────────────────── 4) المطبخ والمخزون
create table if not exists public.resource_requests (
  id          uuid primary key default gen_random_uuid(),
  staff_name  text not null default '',
  items       jsonb not null default '[]'::jsonb,             -- [{name,qty,unit,note}]
  note        text not null default '',
  status      text not null default 'pending'
              check (status in ('pending','approved','rejected','completed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.inventory (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  category          text default 'general',                   -- meat | bread | vegetables | charcoal | packaging | sauces
  qty               numeric(12,2) not null default 0,
  unit              text default 'كجم',
  purchase_price    numeric(10,2) not null default 0,
  current_value     numeric(10,2) not null default 0,
  low_stock_at      numeric(12,2) not null default 0,
  purchased_on      date,
  maintenance_status text default '',
  notes             text default '',
  updated_at        timestamptz not null default now()
);

create table if not exists public.equipment (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  qty               int not null default 1,
  purchase_price    numeric(10,2) not null default 0,
  current_value     numeric(10,2) not null default 0,
  purchased_on      date,
  maintenance_status text default 'ok',                       -- ok | needs_service | broken
  notes             text default '',
  created_at        timestamptz not null default now()
);

-- ─────────────────────────────────────────────── 5) الفلوس والشركاء
create table if not exists public.expenses (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  category    text default 'general',                          -- supplies | salaries | rent | utilities | other
  amount      numeric(12,2) not null default 0,
  spent_on    date not null default current_date,
  note        text default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.revenue_entries (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  amount      numeric(12,2) not null default 0,
  method      text default 'cash',                             -- cash | card | wallet
  received_on date not null default current_date,
  note        text default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.partners (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  ownership_pct numeric(5,2) not null default 0,
  capital       numeric(12,2) not null default 0,
  notes         text default '',
  created_at    timestamptz not null default now()
);

-- ─────────────────────────────────────────────── 6) المستخدمين والصلاحيات
create table if not exists public.staff (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text,
  pin_hash    text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.admins (
  id            uuid primary key default gen_random_uuid(),
  email         text unique,
  name          text,
  password_hash text,                                          -- للنشر: استخدم auth.users بدل ده
  user_id       uuid references auth.users(id) on delete set null,
  role          text not null default 'admin' check (role in ('owner','admin','manager')),
  created_at    timestamptz not null default now()
);

create table if not exists public.customers (
  id         uuid primary key default gen_random_uuid(),
  phone      text unique,
  name       text,
  orders     int not null default 0,
  total_spent numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────── 7) الـQR والسجل
create table if not exists public.qr_codes (
  id            uuid primary key default gen_random_uuid(),
  table_number  text not null,
  target_url    text not null,
  color         text default '#000000',
  bg_color      text default '#ffffff',
  logo_url      text,
  created_at    timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id         bigserial primary key,
  actor      text default 'anon',
  action     text not null,
  entity     text,
  entity_id  text,
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────── 8) فهارس
create index if not exists items_cat_idx      on public.items (category_id, position);
create index if not exists items_avail_idx    on public.items (available);
create index if not exists sizes_item_idx     on public.item_sizes (item_id);
create index if not exists extras_item_idx    on public.item_extras (item_id);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx  on public.orders (status);
create index if not exists oitems_order_idx   on public.order_items (order_id);
create index if not exists req_status_idx     on public.resource_requests (status, created_at desc);
create index if not exists expenses_date_idx  on public.expenses (spent_on desc);
create index if not exists revenue_date_idx   on public.revenue_entries (received_on desc);

-- ─────────────────────────────────────────────── 9) updated_at تلقائي
create or replace function public.touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

do $$
declare t text;
begin
  foreach t in array array['settings','items','orders','resource_requests','inventory']
  loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ─────────────────────────────────────────────── 10) الباسوردات (hash)
-- الباسوردات مش بتتخزن نص صريح. الدالة دي هي اللي بتتحقق.
create or replace function public.check_pin(kind text, pin text)
returns boolean language plpgsql security definer as $$
declare h text;
begin
  if kind = 'admin' then select admin_pin_hash into h from public.settings where id = 1;
  elsif kind = 'staff' then select staff_pin_hash into h from public.settings where id = 1;
  else return false; end if;
  if h is null then return false; end if;
  return h = crypt(pin, h);
end $$;

create or replace function public.set_pin(kind text, pin text)
returns void language plpgsql security definer as $$
begin
  if kind = 'admin' then update public.settings set admin_pin_hash = crypt(pin, gen_salt('bf')) where id = 1;
  elsif kind = 'staff' then update public.settings set staff_pin_hash = crypt(pin, gen_salt('bf')) where id = 1;
  end if;
end $$;

-- ─────────────────────────────────────────────── 11) RLS
alter table public.settings           enable row level security;
alter table public.categories         enable row level security;
alter table public.items              enable row level security;
alter table public.item_sizes         enable row level security;
alter table public.item_extras        enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.resource_requests  enable row level security;
alter table public.inventory          enable row level security;
alter table public.equipment          enable row level security;
alter table public.expenses           enable row level security;
alter table public.revenue_entries    enable row level security;
alter table public.partners           enable row level security;
alter table public.staff              enable row level security;
alter table public.admins             enable row level security;
alter table public.customers          enable row level security;
alter table public.qr_codes           enable row level security;
alter table public.audit_logs         enable row level security;

-- قراءة عامة للمنيو (الزبون)
drop policy if exists settings_read   on public.settings;
drop policy if exists categories_read on public.categories;
drop policy if exists items_read      on public.items;
drop policy if exists sizes_read      on public.item_sizes;
drop policy if exists extras_read     on public.item_extras;
create policy settings_read   on public.settings   for select using (true);
create policy categories_read on public.categories for select using (true);
create policy items_read      on public.items      for select using (true);
create policy sizes_read      on public.item_sizes for select using (true);
create policy extras_read     on public.item_extras for select using (true);

-- الزبون يكتب طلب ويقرأ طلبه (staff بيقرأ الكل في المرحلة دي)
drop policy if exists orders_insert on public.orders;
drop policy if exists orders_read   on public.orders;
drop policy if exists orders_update on public.orders;
drop policy if exists oitems_insert on public.order_items;
drop policy if exists oitems_read   on public.order_items;
create policy orders_insert on public.orders      for insert with check (true);
create policy orders_read   on public.orders      for select using (true);
create policy orders_update on public.orders      for update using (true) with check (true);
create policy oitems_insert on public.order_items for insert with check (true);
create policy oitems_read   on public.order_items for select using (true);

-- كتابة الأدمن/الستاف: مفتوحة للـanon في الديمو (⚠️ تتقفل قبل النشر)
do $$
declare t text;
begin
  foreach t in array array['settings','categories','items','item_sizes','item_extras',
                           'resource_requests','inventory','equipment','expenses',
                           'revenue_entries','partners','qr_codes','audit_logs']
  loop
    execute format('drop policy if exists %I_write on public.%I', t, t);
    execute format('create policy %I_write on public.%I for all using (true) with check (true)', t, t);
  end loop;
end $$;

-- staff/admins/customers: مقفولة للقراءة العامة (تتقرأ بالسيرفر بس)
drop policy if exists staff_read on public.staff;
drop policy if exists admins_read on public.admins;
create policy staff_read  on public.staff  for select using (false);
create policy admins_read on public.admins for select using (false);

-- ─────────────────────────────────────────────── 12) الصلاحيات
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.settings, public.categories, public.items, public.item_sizes, public.item_extras,
  public.orders, public.order_items, public.resource_requests, public.inventory,
  public.equipment, public.expenses, public.revenue_entries, public.partners,
  public.qr_codes, public.audit_logs
  to anon, authenticated;
grant usage, select on sequence public.order_code_seq to anon, authenticated;
grant usage, select on sequence public.order_items_id_seq to anon, authenticated;
grant usage, select on sequence public.audit_logs_id_seq to anon, authenticated;
grant usage, select on sequence public.item_sizes_id_seq to anon, authenticated;
grant usage, select on sequence public.item_extras_id_seq to anon, authenticated;

-- ─────────────────────────────────────────────── 13) Realtime
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.resource_requests;
exception when others then null;
end $$;

-- ─────────────────────────────────────────────── 14) Storage للصور
-- bucket عام للصور: الأصناف واللوجو.
insert into storage.buckets (id, name, public)
values ('belahma', 'belahma', true)
on conflict (id) do nothing;

drop policy if exists belahma_read  on storage.objects;
drop policy if exists belahma_write on storage.objects;
create policy belahma_read  on storage.objects for select using (bucket_id = 'belahma');
create policy belahma_write on storage.objects for all    using (bucket_id = 'belahma') with check (bucket_id = 'belahma');

-- رابط الصورة بعد الرفع:
--   https://<project-ref>.supabase.co/storage/v1/object/public/belahma/<file>
-- وارفعه من: Storage → belahma → Upload، أو من لوحة الإدارة (المرحلة الثالثة).

-- ─────────────────────────────────────────────── 14b) منع تكرار الأحجام والإضافات
-- (لو الملف اتشغّل أكتر من مرة، الصفوف القديمة بتتشال والقيد بيمنع التكرار)
delete from public.item_sizes a using public.item_sizes b
  where a.item_id = b.item_id and a.name_ar = b.name_ar and a.id > b.id;
delete from public.item_extras a using public.item_extras b
  where a.item_id = b.item_id and a.name_ar = b.name_ar and a.id > b.id;

do $$
begin
  alter table public.item_sizes  add constraint item_sizes_uniq  unique (item_id, name_ar);
exception when duplicate_table or duplicate_object then null;
end $$;
do $$
begin
  alter table public.item_extras add constraint item_extras_uniq unique (item_id, name_ar);
exception when duplicate_table or duplicate_object then null;
end $$;

-- ─────────────────────────────────────────────── 15) بيانات المنيو (seed)
insert into public.settings (id, name_ar, name_en, tagline_ar, tagline_en, description_ar, description_en,
  location_ar, location_en, maps_url, phone, whatsapp, hours, currency, delivery_fee, brand_color,
  admin_pin_hash, staff_pin_hash)
values (1, 'بلحمة', 'Belahma', 'من عالم الفحم', 'From the World of Charcoal',
  'أكل شارع مصري على الفحم، من الكبدة والكفتة للسندوتشات والكريب.', 'Egyptian street food over live charcoal, from liver and kofta to sandwiches and crepes.',
  '٤٥ شارع الجيش، العتبة، القاهرة', '45 El Geish St, Ataba, Cairo', 'https://maps.google.com/?q=Ataba+Cairo', '0100 000 0000', '201000000000',
  '{"open":"12:00","close":"02:00"}'::jsonb, 'ج.م', 15, '#ff4d1a',
  crypt('2008', gen_salt('bf')), crypt('2000', gen_salt('bf')))
on conflict (id) do nothing;

insert into public.categories (id, slug, name_ar, name_en, emoji, color_primary, color_secondary, glow_color, animation, position, visible) values
  ('grill', 'grill', 'مشاوي الفحم', 'Charcoal Grill', '🔥', '#ff4d1a', '#ffb020', '#ff6a00', 'flicker', 0, true),
  ('kofta', 'kofta', 'كفتة', 'Kofta', '🥩', '#c1121f', '#6b0f1a', '#ff2d2d', 'pulse', 1, true),
  ('liver', 'liver', 'كبدة وممبار', 'Liver & Membar', '🍳', '#d99a2b', '#7a4a12', '#ffb347', 'sway', 2, true),
  ('sandwiches', 'sandwiches', 'سندوتشات', 'Sandwiches', '🥙', '#ff8c1a', '#ffd166', '#ffab2e', 'rise', 3, true),
  ('crepes', 'crepes', 'كريب وفطير', 'Crepes & Feteer', '🥞', '#f5c26b', '#fff1d0', '#ffdf9e', 'sway', 4, true),
  ('sides', 'sides', 'مقبلات وإضافات', 'Sides', '🥗', '#8bc34a', '#3d5c22', '#a4d65e', 'rise', 5, true),
  ('drinks', 'drinks', 'مشروبات', 'Drinks', '🥤', '#35c4b5', '#0d4a4a', '#3fe0cf', 'pulse', 6, true),
  ('desserts', 'desserts', 'حلويات', 'Desserts', '🍮', '#b5651d', '#3b1f0b', '#e08a3c', 'flicker', 7, true),
  ('offers', 'offers', 'عروض', 'Offers', '⚡', '#ffd700', '#8a6a00', '#fff176', 'spark', 8, true)
on conflict (id) do nothing;

insert into public.items (id, category_id, name_ar, name_en, description_ar, description_en, price, old_price, emoji, badge, discount_pct, available, prep_time, position) values
  ('g1', 'grill', 'مشاوي مشكل بلحمة', 'Belahma Mixed Grill', 'كباب وكفتة وشيش طاووق وريش، مع أرز بالشعرية وسلطة وطحينة', 'Kebab, kofta, shish tawook and ribs with rice, salad and tahini', 480, 540, '🍢', 'best', 11, true, 25, 0),
  ('g2', 'grill', 'كباب بلدي', 'Baladi Kebab', 'لحم بلدي مفروم على الفحم، ٣ أسياخ مع عيش بلدي', 'Charcoal-grilled baladi beef kebab, 3 skewers with baladi bread', 340, null, '🥩', '', 0, true, 20, 1),
  ('g3', 'grill', 'شيش طاووق', 'Shish Tawook', 'دجاج متبل بالزبادي والليمون، سيخين مع بطاطس', 'Yogurt-lemon chicken skewers, two sticks with fries', 220, null, '🍗', 'new', 0, true, 18, 2),
  ('g4', 'grill', 'ريش ضاني', 'Lamb Ribs', 'ريش مشوية على الفحم، مع أرز وسلطة', 'Charcoal lamb ribs with rice and salad', 390, null, '🍖', '', 0, true, 25, 3),
  ('g5', 'grill', 'فرخة مشوية نص', 'Half Charcoal Chicken', 'نص فرخة متبلة على الفحم مع تومية وعيش', 'Half chicken over charcoal with garlic sauce and bread', 260, null, '🍗', '', 0, true, 22, 4),
  ('g6', 'grill', 'حمام محشي فريك', 'Stuffed Pigeon', 'حمام بلدي محشي فريك، كمية محدودة كل يوم', 'Baladi pigeon stuffed with freekeh, limited daily', 320, null, '🕊️', '', 0, false, 30, 5),
  ('k1', 'kofta', 'كفتة مشوية', 'Grilled Kofta', 'لحم مفروم بالبقدونس والبصل، ٣ أسياخ على الفحم', 'Minced beef with parsley and onion, 3 charcoal skewers', 300, null, '🥩', 'best', 0, true, 20, 0),
  ('k2', 'kofta', 'كفتة بالجبنة', 'Cheese-Stuffed Kofta', 'كفتة محشية جبنة رومي بتسيح على الفحم', 'Kofta stuffed with romi cheese, melting over charcoal', 330, null, '🧀', 'special', 0, true, 22, 1),
  ('k3', 'kofta', 'كفتة طاجن بالطماطم', 'Kofta Tagine', 'كفتة في طاجن فخار بالطماطم والفلفل', 'Kofta baked in clay with tomato and pepper', 280, null, '🍲', '', 0, true, 25, 2),
  ('k4', 'kofta', 'كفتة داوود باشا', 'Dawood Basha', 'كرات كفتة صغيرة في صلصة طماطم بالبصل', 'Small kofta balls in onion-tomato sauce', 290, null, '🍛', '', 0, true, 25, 3),
  ('l1', 'liver', 'كبدة إسكندراني', 'Alexandrian Liver', 'كبدة بتوابل إسكندرانية وفلفل حار وليمون', 'Liver with Alexandrian spices, chili and lemon', 190, null, '🍳', 'best', 0, true, 12, 0),
  ('l2', 'liver', 'كبدة سادة', 'Plain Liver', 'كبدة بلدي على الفحم بزيت السمسم', 'Baladi liver over charcoal with sesame oil', 175, null, '🥘', '', 0, true, 12, 1),
  ('l3', 'liver', 'ممبار مقلي', 'Fried Membar', 'ممبار محشي أرز، مقلي ومقرمش من بره', 'Rice-stuffed sausage casing, crisp outside', 210, null, '🌭', '', 0, true, 15, 2),
  ('l4', 'liver', 'سجق بلدي', 'Baladi Sausage', 'سجق بلدي بالطماطم والفلفل الألوان', 'Baladi sausage with tomato and peppers', 185, null, '🥓', 'new', 0, true, 15, 3),
  ('s1', 'sandwiches', 'سندوتش كبدة', 'Liver Sandwich', 'كبدة إسكندراني في عيش فينو مع طحينة', 'Alexandrian liver in a soft roll with tahini', 95, null, '🥙', 'best', 0, true, 8, 0),
  ('s2', 'sandwiches', 'سندوتش كفتة', 'Kofta Sandwich', 'كفتة مشوية مع طحينة وسلطة وبيض', 'Grilled kofta with tahini, salad and egg', 110, null, '🌯', '', 0, true, 8, 1),
  ('s3', 'sandwiches', 'سندوتش سجق', 'Sausage Sandwich', 'سجق بلدي بالشطة والليمون', 'Baladi sausage with chili and lemon', 90, null, '🌭', '', 0, true, 8, 2),
  ('s4', 'sandwiches', 'سندوتش شيش', 'Shish Sandwich', 'شيش طاووق مع تومية ومخلل', 'Shish tawook with garlic sauce and pickles', 120, null, '🥙', '', 0, true, 10, 3),
  ('s5', 'sandwiches', 'سندوتش حواوشي', 'Hawawshi', 'لحم مفروم متبل جوه عيش بلدي على الفحم', 'Spiced minced beef baked inside baladi bread over charcoal', 105, null, '🫓', '', 0, true, 12, 4),
  ('c1', 'crepes', 'كريب كفتة', 'Kofta Crepe', 'كريب محشي كفتة وجبنة موزاريلا وصوص', 'Crepe filled with kofta, mozzarella and sauce', 150, null, '🥞', '', 0, true, 15, 0),
  ('c2', 'crepes', 'كريب فراخ باربكيو', 'BBQ Chicken Crepe', 'فراخ باربكيو مع فلفل ألوان وجبنة', 'BBQ chicken with peppers and cheese', 145, null, '🥞', 'new', 0, true, 15, 1),
  ('c3', 'crepes', 'فطير مشلتت باللحمة', 'Feteer Meshaltet', 'فطير بلدي باللحمة المفرومة أو بالجبنة', 'Layered baladi feteer with minced meat or cheese', 180, null, '🫓', '', 0, true, 25, 2),
  ('d1', 'sides', 'طحينة', 'Tahini', 'طحينة بلدي بالليمون', 'Baladi tahini with lemon', 30, null, '🥣', '', 0, true, null, 0),
  ('d2', 'sides', 'سلطة بلدي', 'Baladi Salad', 'طماطم وخيار وبصل وبقدونس', 'Tomato, cucumber, onion and parsley', 35, null, '🥗', '', 0, true, null, 1),
  ('d3', 'sides', 'أرز بالشعرية', 'Rice with Vermicelli', 'أرز مصري بالشعرية', 'Egyptian rice with vermicelli', 40, null, '🍚', '', 0, true, null, 2),
  ('d4', 'sides', 'بطاطس مقلية', 'Fries', 'بطاطس مقرمشة بالتوابل', 'Crispy spiced fries', 45, null, '🍟', '', 0, true, null, 3),
  ('r1', 'drinks', 'شاي بالنعناع', 'Mint Tea', 'براد شاي مصري بنعناع طازج', 'Egyptian tea pot with fresh mint', 30, null, '🍵', '', 0, true, null, 0),
  ('r2', 'drinks', 'عصير قصب', 'Sugarcane Juice', 'قصب طازج معصور في الطلب', 'Fresh sugarcane pressed to order', 35, null, '🥤', 'best', 0, true, null, 1),
  ('r3', 'drinks', 'ليمون بالنعناع', 'Lemon & Mint', 'ليمون طازج ومثلج بالنعناع', 'Fresh iced lemon with mint', 40, null, '🍋', '', 0, true, null, 2),
  ('r4', 'drinks', 'مياه معدنية', 'Water', 'زجاجة ٦٠٠ مل', '600 ml bottle', 15, null, '💧', '', 0, true, null, 3),
  ('w1', 'desserts', 'أم علي', 'Om Ali', 'باللبن والمكسرات، تتحرق في الفرن', 'Milk and nuts, baked until golden', 85, null, '🍮', 'best', 0, true, null, 0),
  ('w2', 'desserts', 'رز بلبن', 'Rice Pudding', 'رز بلبن بارد بالقرفة', 'Chilled rice pudding with cinnamon', 60, null, '🍚', '', 0, true, null, 1),
  ('w3', 'desserts', 'كريب نوتيلا', 'Nutella Crepe', 'كريب بالنوتيلا والبندق', 'Crepe with Nutella and hazelnut', 95, null, '🍫', '', 0, true, null, 2),
  ('o1', 'offers', 'عرض العيلة', 'Family Feast', 'مشاوي مشكل كبير + ٤ سندوتشات + ٢ سلطة + ٤ مشروبات', 'Large mixed grill + 4 sandwiches + 2 salads + 4 drinks', 850, 1050, '👨‍👩‍👧‍👦', 'special', 19, true, null, 0),
  ('o2', 'offers', 'عرض الفحم المزدوج', 'Double Charcoal Combo', 'كباب + كفتة + ٢ أرز + ٢ طحينة', 'Kebab + kofta + 2 rice + 2 tahini', 590, 680, '🔥', '', 13, true, null, 1)
on conflict (id) do nothing;

insert into public.item_sizes (item_id, name_ar, name_en, price_delta, position) values
  ('g2', '٣ أسياخ', '3 skewers', 0, 0),
  ('g2', '٥ أسياخ', '5 skewers', 120, 1),
  ('k1', '٣ أسياخ', '3 skewers', 0, 0),
  ('k1', '٥ أسياخ', '5 skewers', 130, 1),
  ('c1', 'عادي', 'Regular', 0, 0),
  ('c1', 'كبير', 'Large', 40, 1),
  ('o1', '٤ أفراد', '4 people', 0, 0),
  ('o1', '٦ أفراد', '6 people', 250, 1)
on conflict (item_id, name_ar) do nothing;

insert into public.item_extras (item_id, name_ar, name_en, price, position) values
  ('g1', 'طحينة زيادة', 'Extra tahini', 15, 0),
  ('g1', 'أرز زيادة', 'Extra rice', 25, 1),
  ('g1', 'جبنة مشوية', 'Grilled cheese', 30, 2),
  ('g2', 'طحينة زيادة', 'Extra tahini', 15, 0),
  ('g2', 'عيش بلدي زيادة', 'Extra baladi bread', 10, 1),
  ('s1', 'جبنة', 'Cheese', 15, 0),
  ('s1', 'بيض', 'Egg', 12, 1),
  ('s1', 'شطة', 'Chili', 0, 2),
  ('c1', 'موزاريلا زيادة', 'Extra mozzarella', 25, 0),
  ('c1', 'صوص باربكيو', 'BBQ sauce', 10, 1),
  ('k1', 'جبنة رومي', 'Romi cheese', 30, 0),
  ('k1', 'شطة', 'Chili', 0, 1)
on conflict (item_id, name_ar) do nothing;

-- ─────────────────────────────────────────────── 16) تأكيد
select (select count(*) from public.categories) as categories,
       (select count(*) from public.items)      as items,
       (select count(*) from public.item_sizes) as sizes,
       (select count(*) from public.item_extras) as extras,
       (select count(*) from public.orders)     as orders;

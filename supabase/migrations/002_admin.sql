-- ============================================================
--  بلحمة — ترقية صغيرة للوحة الإدارة (شغّلها مرة واحدة)
--  Supabase → SQL Editor → New query → Run
-- ============================================================

-- لون خاص لكل صنف (اختياري). لو مش موجود، المنيو بيحسب اللون من القسم.
alter table public.items add column if not exists hue int;

-- فهرس أسرع لتقارير الإدارة
create index if not exists orders_created_status_idx on public.orders (created_at desc, status);

-- تأكيد
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'items' and column_name = 'hue';

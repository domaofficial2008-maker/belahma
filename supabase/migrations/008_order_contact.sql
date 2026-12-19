-- =====================================================================
-- 008_order_contact.sql — مفيش طلب من غير اسم الزبون ورقم تليفونه
-- شغّله في Supabase → SQL Editor → Run (آمن إنه يتشغّل أكتر من مرة)
-- =====================================================================
create extension if not exists pgcrypto;

-- 1) الأعمدة (موجودة في المخطط الأصلي، بس نتأكد إنها على القاعدة الحقيقية)
alter table public.orders add column if not exists customer_name  text;
alter table public.orders add column if not exists customer_phone text;

create index if not exists orders_phone_idx on public.orders (customer_phone);

-- 2) تنظيف رقم التليفون المصري: أرقام عربية/هندية، مسافات، شرطات، +20، 0020
create or replace function public.normalize_eg_phone(p text)
returns text language plpgsql immutable as $$
declare d text;
begin
  if p is null then return null; end if;
  d := translate(p, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  d := regexp_replace(d, '[^0-9]', '', 'g');
  if left(d, 4) = '0020' then d := substr(d, 5); end if;
  if length(d) = 12 and left(d, 2) = '20' then d := substr(d, 3); end if;
  if length(d) = 10 and left(d, 1) = '1' then d := '0' || d; end if;
  if d ~ '^01[0125][0-9]{8}$' then return d; end if;
  return null;
end $$;

-- 3) حارس على مستوى القاعدة: أي إدخال طلب من غير اسم ورقم يترفض
create or replace function public.orders_require_contact()
returns trigger language plpgsql as $$
begin
  new.customer_name  := btrim(coalesce(new.customer_name, ''));
  new.customer_phone := public.normalize_eg_phone(new.customer_phone);
  if length(new.customer_name) < 2 or new.customer_name !~ '[^0-9[:punct:][:space:]]' then
    raise exception 'اسم الزبون مطلوب';
  end if;
  if new.customer_phone is null then
    raise exception 'رقم تليفون الزبون مطلوب';
  end if;
  return new;
end $$;

drop trigger if exists orders_contact_guard on public.orders;
create trigger orders_contact_guard
  before insert or update of customer_name, customer_phone on public.orders
  for each row execute function public.orders_require_contact();

-- 4) place_order: بياخد الاسم والرقم وبيتحقق منهم قبل ما يسجّل
drop function if exists public.place_order(text, text, text, jsonb);

create or replace function public.place_order(
  p_table text, p_name text, p_phone text, p_note text, p_lang text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  it jsonb; e jsonb; v_item public.items; v_qty int; v_total numeric := 0;
  v_order public.orders; v_lines jsonb := '[]'::jsonb; v_currency text := 'ج.م';
  v_unit numeric; v_size numeric; v_extra numeric; v_extra_sum numeric; v_fee numeric := 0;
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := public.normalize_eg_phone(p_phone);
begin
  -- الاسم والرقم أول حاجة: الطلب مابيتسجّلش من غيرهم
  if length(v_name) < 2 or v_name !~ '[^0-9[:punct:][:space:]]' then
    return jsonb_build_object('ok', false, 'error', 'اكتب اسم الزبون');
  end if;
  if length(v_name) > 60 then
    return jsonb_build_object('ok', false, 'error', 'الاسم طويل');
  end if;
  if v_phone is null then
    return jsonb_build_object('ok', false, 'error', 'رقم تليفون مصري صحيح مطلوب');
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'error', 'الطلب فاضي');
  end if;
  if jsonb_array_length(p_items) > 40 then
    return jsonb_build_object('ok', false, 'error', 'عدد الأصناف كبير');
  end if;
  if p_table is not null and (length(p_table) > 8 or p_table !~ '^[0-9]+$') then
    return jsonb_build_object('ok', false, 'error', 'رقم الترابيزة غلط');
  end if;
  if p_note is not null and length(p_note) > 300 then
    return jsonb_build_object('ok', false, 'error', 'الملاحظات طويلة');
  end if;

  select currency into v_currency from public.settings where id = 1;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((it->>'qty')::int, 0);
    if v_qty < 1 or v_qty > 50 then
      return jsonb_build_object('ok', false, 'error', 'كمية غير صحيحة');
    end if;
    select * into v_item from public.items where id = (it->>'item_id');
    if v_item.id is null then
      return jsonb_build_object('ok', false, 'error', 'صنف غير موجود');
    end if;
    if v_item.available is not true then
      return jsonb_build_object('ok', false, 'error', 'صنف مش متاح: ' || v_item.name_ar);
    end if;
    -- السعر بيتحسب على السيرفر: سعر الصنف + فرق الحجم + أسعار الإضافات من القاعدة
    v_size := 0;
    if coalesce(it->>'size_ar','') <> '' then
      select coalesce(price_delta,0) into v_size from public.item_sizes
        where item_id = v_item.id and name_ar = (it->>'size_ar') limit 1;
      v_size := coalesce(v_size, 0);
    end if;
    v_extra_sum := 0;
    if it ? 'extras' and jsonb_typeof(it->'extras') = 'array' then
      for e in select * from jsonb_array_elements(it->'extras') loop
        select coalesce(price,0) into v_extra from public.item_extras
          where item_id = v_item.id and name_ar = (e->>'name_ar') limit 1;
        v_extra_sum := v_extra_sum + coalesce(v_extra, 0);
      end loop;
    end if;
    v_unit := v_item.price + v_size + v_extra_sum;
    v_total := v_total + (v_unit * v_qty);
    v_lines := v_lines || jsonb_build_object(
      'item_id', v_item.id, 'name_ar', v_item.name_ar, 'name_en', v_item.name_en,
      'unit_price', v_unit, 'qty', v_qty,
      'size_name_ar', nullif(it->>'size_ar',''), 'size_name_en', nullif(it->>'size_en',''),
      'extras', coalesce(it->'extras','[]'::jsonb), 'note', coalesce(it->>'note',''));
  end loop;

  if p_table is null then
    select coalesce(delivery_fee,0) into v_fee from public.settings where id = 1;
    v_fee := coalesce(v_fee, 0);
  end if;

  insert into public.orders (table_number, customer_name, customer_phone, note, subtotal, delivery_fee, total, currency, status, lang, channel)
  values (p_table, v_name, v_phone, coalesce(p_note,''), v_total, v_fee, v_total + v_fee, coalesce(v_currency,'ج.م'), 'new',
          case when p_lang = 'en' then 'en' else 'ar' end, case when p_table is null then 'link' else 'qr' end)
  returning * into v_order;

  insert into public.order_items (order_id, item_id, name_ar, name_en, unit_price, qty, size_name_ar, size_name_en, extras, note)
  select v_order.id, (l->>'item_id'), (l->>'name_ar'), (l->>'name_en'), (l->>'unit_price')::numeric,
         (l->>'qty')::int, l->>'size_name_ar', l->>'size_name_en', coalesce(l->'extras','[]'::jsonb), coalesce(l->>'note','')
  from jsonb_array_elements(v_lines) l;

  return jsonb_build_object('ok', true, 'id', v_order.id, 'code', v_order.code, 'total', v_order.total,
                            'customer_name', v_order.customer_name, 'customer_phone', v_order.customer_phone);
exception when others then
  return jsonb_build_object('ok', false, 'error', 'مش قادر أسجّل الطلب');
end $$;

grant execute on function public.place_order(text, text, text, text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';

-- =====================================================================
-- 004_lockdown.sql — تأمين القاعدة: مفيش كتابة مباشرة بالمفتاح العام
-- شغّله في Supabase → SQL Editor → Run (آمن إنه يتشغّل أكتر من مرة)
-- مهم: شغّله بعد ما ترفع ملفات الموقع الجديدة، وإلا اللوحة مش هتقدر تكتب.
-- =====================================================================
create extension if not exists pgcrypto;

-- ─────────────────────────── 1) تقوية الباسورد: قفل بعد ٥ محاولات
alter table public.settings add column if not exists pin_fails        int not null default 0;
alter table public.settings add column if not exists pin_locked_until timestamptz;

create or replace function public.check_pin(kind text, pin text)
returns boolean language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare h text; f int; lu timestamptz;
begin
  select case when kind = 'admin' then admin_pin_hash else staff_pin_hash end,
         coalesce(pin_fails, 0), pin_locked_until
    into h, f, lu
  from public.settings where id = 1;

  if h is null then return false; end if;
  if lu is not null and lu > now() then return false; end if;

  if h = crypt(pin, h) then
    update public.settings set pin_fails = 0, pin_locked_until = null where id = 1;
    return true;
  end if;

  f := f + 1;
  update public.settings
     set pin_fails = f,
         pin_locked_until = case when f >= 5 then now() + interval '15 minutes' else pin_locked_until end
   where id = 1;
  return false;
end $$;

-- حالة القفل (بدون أي سر) عشان اللوحة تقول للمستخدم
create or replace function public.pin_lock_info()
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare f int; lu timestamptz;
begin
  select coalesce(pin_fails,0), pin_locked_until into f, lu from public.settings where id = 1;
  return jsonb_build_object('fails', f,
    'locked_seconds', case when lu is not null and lu > now() then extract(epoch from (lu - now()))::int else 0 end);
end $$;

-- تغيير الباسورد بقى محتاج الباسورد الحالي (الدالة القديمة كانت مفتوحة!)
drop function if exists public.set_pin(text, text);
create or replace function public.set_pin(p_current text, p_kind text, p_new text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.check_pin('admin', p_current) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة الحالي غلط');
  end if;
  if p_new is null or length(p_new) < 4 then
    return jsonb_build_object('ok', false, 'error', 'الباسورد الجديد ٤ أرقام على الأقل');
  end if;
  if p_kind = 'admin' then
    update public.settings set admin_pin_hash = crypt(p_new, gen_salt('bf')), pin_fails = 0, pin_locked_until = null where id = 1;
  else
    update public.settings set staff_pin_hash = crypt(p_new, gen_salt('bf')) where id = 1;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ─────────────────────────── 2) جلسات الطباخين (توكن بدل ما نصدق أي حد)
create table if not exists public.staff_sessions (
  token      uuid primary key default gen_random_uuid(),
  staff_id   uuid not null references public.staff(id) on delete cascade,
  shift_id   uuid references public.staff_shifts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '12 hours'
);
alter table public.staff_sessions enable row level security;
revoke all on public.staff_sessions from anon, authenticated;

create or replace function public._staff_session(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare r record;
begin
  select s.id as staff_id, s.name, s.role, ses.shift_id
    into r
  from public.staff_sessions ses
  join public.staff s on s.id = ses.staff_id
  join public.staff_shifts sh on sh.id = ses.shift_id and sh.ended_at is null
  where ses.token = p_token and ses.expires_at > now() and s.active is true
  limit 1;
  if r.staff_id is null then return null; end if;
  return jsonb_build_object('staff_id', r.staff_id, 'name', r.name, 'role', r.role, 'shift_id', r.shift_id);
end $$;

-- ─────────────────────────── 3) دخول الطباخ: بيرجع توكن جلسة
create or replace function public.staff_login(p_username text, p_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.staff; sh public.staff_shifts; tok uuid;
begin
  select * into s from public.staff where lower(username) = lower(btrim(p_username)) limit 1;
  if s.id is null or s.password_hash is null then
    return jsonb_build_object('ok', false, 'error', 'الاسم أو الباسورد غلط');
  end if;
  if s.active is not true then
    return jsonb_build_object('ok', false, 'error', 'الحساب موقوف — كلم المدير');
  end if;
  if s.password_hash <> crypt(p_password, s.password_hash) then
    return jsonb_build_object('ok', false, 'error', 'الاسم أو الباسورد غلط');
  end if;

  update public.staff_shifts set ended_at = started_at + interval '14 hours'
    where staff_id = s.id and ended_at is null and started_at < now() - interval '14 hours';

  select * into sh from public.staff_shifts
    where staff_id = s.id and ended_at is null order by started_at desc limit 1;
  if sh.id is null then
    insert into public.staff_shifts (staff_id) values (s.id) returning * into sh;
  end if;

  insert into public.staff_sessions (staff_id, shift_id) values (s.id, sh.id) returning token into tok;
  update public.staff set last_login_at = now() where id = s.id;

  return jsonb_build_object('ok', true, 'staff_id', s.id, 'name', s.name, 'role', s.role,
    'shift_id', sh.id, 'started_at', sh.started_at, 'token', tok);
end $$;

-- الخروج: بالتوكن (بيقفل الوردية ويمسح الجلسة)
drop function if exists public.staff_logout(uuid);
create or replace function public.staff_logout(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare ses public.staff_sessions;
begin
  select * into ses from public.staff_sessions where token = p_token;
  if ses.token is null then return jsonb_build_object('ok', true); end if;
  update public.staff_shifts set ended_at = now() where id = ses.shift_id and ended_at is null;
  delete from public.staff_sessions where token = p_token;
  return jsonb_build_object('ok', true);
end $$;

-- ─────────────────────────── 4) شاشة المطبخ: قراءة وتحديث بالتوكن
create or replace function public.staff_orders(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare sess jsonb;
begin
  sess := public._staff_session(p_token);
  if sess is null then return jsonb_build_object('ok', false, 'error', 'الجلسة خلصت — اعمل دخول تاني'); end if;
  return jsonb_build_object('ok', true, 'orders', coalesce((
    select jsonb_agg(to_jsonb(o) || jsonb_build_object('order_items', coalesce((
        select jsonb_agg(to_jsonb(oi) order by oi.id) from public.order_items oi where oi.order_id = o.id), '[]'::jsonb))
      order by o.created_at desc)
    from (select * from public.orders order by created_at desc limit 100) o
  ), '[]'::jsonb));
end $$;

create or replace function public.staff_set_order_status(p_token uuid, p_order_id uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if public._staff_session(p_token) is null then
    return jsonb_build_object('ok', false, 'error', 'الجلسة خلصت — اعمل دخول تاني');
  end if;
  if p_status not in ('new','accepted','preparing','ready','completed','cancelled') then
    return jsonb_build_object('ok', false, 'error', 'حالة غير معروفة');
  end if;
  update public.orders set status = p_status, updated_at = now() where id = p_order_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.staff_requests(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if public._staff_session(p_token) is null then return jsonb_build_object('ok', false, 'error', 'الجلسة خلصت'); end if;
  return jsonb_build_object('ok', true, 'requests', coalesce((
    select jsonb_agg(to_jsonb(r) order by r.created_at desc)
    from (select * from public.resource_requests order by created_at desc limit 40) r), '[]'::jsonb));
end $$;

create or replace function public.staff_create_request(p_token uuid, p_items jsonb, p_note text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare sess jsonb; r public.resource_requests;
begin
  sess := public._staff_session(p_token);
  if sess is null then return jsonb_build_object('ok', false, 'error', 'الجلسة خلصت'); end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'error', 'اختار حاجة من المستلزمات');
  end if;
  insert into public.resource_requests (staff_name, items, note, status)
  values (coalesce(sess->>'name',''), p_items, coalesce(p_note,''), 'pending')
  returning * into r;
  return jsonb_build_object('ok', true, 'request', to_jsonb(r));
end $$;

-- ─────────────────────────── 5) طلب الزبون: مسار واحد ضيق ومتحقق منه
create or replace function public.place_order(p_table text, p_note text, p_lang text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  it jsonb; e jsonb; v_item public.items; v_qty int; v_total numeric := 0;
  v_order public.orders; v_lines jsonb := '[]'::jsonb; v_currency text := 'ج.م';
  v_unit numeric; v_size numeric; v_extra numeric; v_extra_sum numeric; v_fee numeric := 0;
begin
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
      select coalesce(price,0) into v_size from public.item_sizes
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

  insert into public.orders (table_number, note, subtotal, delivery_fee, total, currency, status, lang, channel)
  values (p_table, coalesce(p_note,''), v_total, v_fee, v_total + v_fee, coalesce(v_currency,'ج.م'), 'new',
          case when p_lang = 'en' then 'en' else 'ar' end, case when p_table is null then 'link' else 'qr' end)
  returning * into v_order;

  insert into public.order_items (order_id, item_id, name_ar, name_en, unit_price, qty, size_name_ar, size_name_en, extras, note)
  select v_order.id, (l->>'item_id'), (l->>'name_ar'), (l->>'name_en'), (l->>'unit_price')::numeric,
         (l->>'qty')::int, l->>'size_name_ar', l->>'size_name_en', coalesce(l->'extras','[]'::jsonb), coalesce(l->>'note','')
  from jsonb_array_elements(v_lines) l;

  return jsonb_build_object('ok', true, 'id', v_order.id, 'code', v_order.code, 'total', v_order.total);
exception when others then
  return jsonb_build_object('ok', false, 'error', 'مش قادر أسجّل الطلب');
end $$;

-- ─────────────────────────── 6) كتابة الأدمن: دالة واحدة محمية بالباسورد
create or replace function public.admin_write(p_pin text, p_table text, p_op text, p_id text, p_row jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  allowed text[] := array['categories','items','item_sizes','item_extras','settings','qr_codes',
                          'expenses','revenue_entries','partners','inventory','equipment',
                          'resource_requests','orders'];
  cols text; vals text; sets text; res jsonb;
begin
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  if not (p_table = any(allowed)) then
    return jsonb_build_object('ok', false, 'error', 'جدول غير مسموح');
  end if;

  if p_op = 'delete' then
    if p_table in ('item_sizes','item_extras') then
      -- دول بيتحذفوا بمعرّف الصنف (id بتاعهم bigserial)
      execute format('delete from public.%I where item_id = $1', p_table) using p_id;
    elsif p_table in ('categories','items') then
      execute format('delete from public.%I where id = $1', p_table) using p_id;
    elsif p_table = 'settings' then
      return jsonb_build_object('ok', false, 'error', 'الإعدادات مش بتتحذف');
    else
      execute format('delete from public.%I where id = $1::uuid', p_table) using p_id;
    end if;
    return jsonb_build_object('ok', true);
  end if;

  if p_row is null or jsonb_typeof(p_row) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'بيانات ناقصة');
  end if;

  select string_agg(quote_ident(k), ', '), string_agg(format('r.%I', k), ', ')
    into cols, vals from jsonb_object_keys(p_row) k;

  if p_op = 'insert' then
    execute format('insert into public.%I as t (%s) select %s from jsonb_populate_record(null::public.%I, $1) r returning to_jsonb(t.*)',
                   p_table, cols, vals, p_table) using p_row into res;
  elsif p_op = 'update' then
    select string_agg(format('%I = r.%I', k, k), ', ') into sets from jsonb_object_keys(p_row) k;
    execute format('update public.%I as t set %s from (select * from jsonb_populate_record(null::public.%I, $1)) r where t.id = r.id returning to_jsonb(t.*)',
                   p_table, sets, p_table) using p_row into res;
  else
    return jsonb_build_object('ok', false, 'error', 'عملية غير معروفة');
  end if;

  if res is null then return jsonb_build_object('ok', false, 'error', 'مفيش صف اتغيّر'); end if;
  return jsonb_build_object('ok', true, 'row', res);
exception when others then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end $$;

-- ─────────────────────────── 7) قراءة الأدمن للجداول المقفولة
create or replace function public.admin_read(p_pin text, p_what text, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare d date := coalesce((p_args->>'from')::date, current_date - 30); res jsonb;
begin
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;

  if p_what = 'expenses' then
    select coalesce(jsonb_agg(to_jsonb(e) order by e.spent_on desc, e.created_at desc), '[]'::jsonb)
      into res from public.expenses e where e.spent_on >= d;
  elsif p_what = 'revenue' then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.received_on desc, r.created_at desc), '[]'::jsonb)
      into res from public.revenue_entries r where r.received_on >= d;
  elsif p_what = 'partners' then
    select coalesce(jsonb_agg(to_jsonb(p) order by p.ownership_pct desc), '[]'::jsonb) into res from public.partners p;
  elsif p_what = 'inventory' then
    select coalesce(jsonb_agg(to_jsonb(i) order by i.name), '[]'::jsonb) into res from public.inventory i;
  elsif p_what = 'equipment' then
    select coalesce(jsonb_agg(to_jsonb(e) order by e.name), '[]'::jsonb) into res from public.equipment e;
  elsif p_what = 'qr' then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.table_number), '[]'::jsonb) into res from public.qr_codes q;
  elsif p_what = 'requests' then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
      into res from (select * from public.resource_requests order by created_at desc limit 60) r;
  elsif p_what = 'orders' then
    select coalesce(jsonb_agg(to_jsonb(o) || jsonb_build_object('order_items', coalesce((
        select jsonb_agg(to_jsonb(oi) order by oi.id) from public.order_items oi where oi.order_id = o.id), '[]'::jsonb))
      order by o.created_at desc), '[]'::jsonb)
      into res from (select * from public.orders where created_at >= d::timestamptz order by created_at desc limit 500) o;
  else
    return jsonb_build_object('ok', false, 'error', 'قراءة غير معروفة');
  end if;

  return jsonb_build_object('ok', true, 'rows', res);
end $$;

-- ─────────────────────────── 8) سحب صلاحيات الكتابة المباشرة من anon
revoke insert, update, delete, truncate on
  public.settings, public.categories, public.items, public.item_sizes, public.item_extras,
  public.orders, public.order_items, public.resource_requests, public.inventory,
  public.equipment, public.expenses, public.revenue_entries, public.partners,
  public.qr_codes, public.audit_logs
  from anon, authenticated;

-- قراءة عامة: المنيو بس
revoke select on
  public.orders, public.order_items, public.resource_requests, public.expenses,
  public.revenue_entries, public.partners, public.inventory, public.equipment,
  public.qr_codes, public.audit_logs, public.staff, public.staff_shifts, public.staff_sessions
  from anon, authenticated;

grant select on public.settings, public.categories, public.items, public.item_sizes, public.item_extras
  to anon, authenticated;

-- شيل سياسات الكتابة المفتوحة، وسيب قراءة المنيو بس
do $$
declare t text;
begin
  foreach t in array array['settings','categories','items','item_sizes','item_extras','orders','order_items',
                           'resource_requests','inventory','equipment','expenses','revenue_entries',
                           'partners','qr_codes','audit_logs']
  loop
    execute format('drop policy if exists %I_write on public.%I', t, t);
  end loop;
  -- أوامر الشراء/التحديث القديمة على الطلبات
  execute 'drop policy if exists orders_insert on public.orders';
  execute 'drop policy if exists orders_update on public.orders';
  execute 'drop policy if exists orders_read   on public.orders';
  execute 'drop policy if exists oitems_insert on public.order_items';
  execute 'drop policy if exists oitems_read   on public.order_items';
end $$;

-- ─────────────────────────── 9) صلاحيات النداء
revoke all on function public.set_pin(text, text) from anon, authenticated;
grant execute on function public.check_pin(text, text)                                 to anon, authenticated;
grant execute on function public.pin_lock_info()                                       to anon, authenticated;
grant execute on function public.set_pin(text, text, text)                             to anon, authenticated;
grant execute on function public.staff_login(text, text)                               to anon, authenticated;
grant execute on function public.staff_logout(uuid)                                    to anon, authenticated;
grant execute on function public.staff_orders(uuid)                                    to anon, authenticated;
grant execute on function public.staff_set_order_status(uuid, uuid, text)              to anon, authenticated;
grant execute on function public.staff_requests(uuid)                                  to anon, authenticated;
grant execute on function public.staff_create_request(uuid, jsonb, text)               to anon, authenticated;
grant execute on function public.place_order(text, text, text, jsonb)                  to anon, authenticated;
grant execute on function public.admin_write(text, text, text, text, jsonb)            to anon, authenticated;
grant execute on function public.admin_read(text, text, jsonb)                         to anon, authenticated;
grant execute on function public.staff_admin_list(text)                                to anon, authenticated;
grant execute on function public.staff_admin_save(text, uuid, text, text, text, boolean) to anon, authenticated;
grant execute on function public.staff_admin_delete(text, uuid)                        to anon, authenticated;
grant execute on function public.staff_admin_close(text, uuid)                         to anon, authenticated;
grant execute on function public.staff_admin_shifts(text, int)                         to anon, authenticated;

notify pgrst, 'reload schema';

-- =====================================================================
-- 005_admin_otp.sql — بوابة الإيميل للأدمن: كل دوال الإدارة بقت محتاجة
-- جلسة سوبابيز موثّقة بإيميل موجود في admin_emails (مش بس الباسورد).
-- شغّله بعد 004. آمن إنه يتشغّل أكتر من مرة.
-- =====================================================================
create extension if not exists pgcrypto;

-- ─────────────────────────── 1) قايمة الإيميلات المسموح لها
create table if not exists public.admin_emails (
  email      text primary key,
  note       text default '',
  created_at timestamptz not null default now()
);
alter table public.admin_emails enable row level security;
revoke all on public.admin_emails from anon, authenticated;

insert into public.admin_emails (email, note)
values ('doma.official2008@gmail.com', 'آدم — صاحب المطعم')
on conflict (email) do nothing;

-- ─────────────────────────── 2) قراءة إيميل الجلسة من التوكن
-- بيرجع الإيميل لو الطلب جاي بتوكن سوبابيز موثّق، وإلا فاضي
create or replace function public.jwt_email()
returns text language sql stable as $$
  select lower(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email', ''))
$$;

create or replace function public.is_admin_session()
returns boolean language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select exists (
    select 1 from public.admin_emails a
    where lower(a.email) = public.jwt_email()
  )
$$;

-- ─────────────────────────── 3) الحارس على كل دوال الإدارة
create or replace function public._require_admin(p_pin text)
returns void language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_admin_session() then
    raise exception 'ADMIN_SESSION_REQUIRED' using errcode = '42501',
      hint = 'لازم تدخل بإيميل الإدارة أول';
  end if;
  if not public.check_pin('admin', p_pin) then
    raise exception 'BAD_ADMIN_PIN' using errcode = '28P01';
  end if;
end $$;

-- admin_write / admin_read: نفس التوقيع، بس بيمرّوا على الحارس
create or replace function public.admin_write(p_pin text, p_table text, p_op text, p_id text, p_row jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  allowed text[] := array['categories','items','item_sizes','item_extras','settings','qr_codes',
                          'expenses','revenue_entries','partners','inventory','equipment',
                          'resource_requests','orders'];
  cols text; vals text; sets text; res jsonb;
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  if not (p_table = any(allowed)) then
    return jsonb_build_object('ok', false, 'error', 'جدول غير مسموح');
  end if;

  if p_op = 'delete' then
    if p_table in ('item_sizes','item_extras') then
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

create or replace function public.admin_read(p_pin text, p_what text, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare d date := coalesce((p_args->>'from')::date, current_date - 30); res jsonb;
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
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

-- ─────────────────────────── 4) دوال الطباخين/الورديات بقت للأدمن الموثّق
create or replace function public.staff_admin_list(p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  return jsonb_build_object('ok', true, 'staff', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'name', s.name, 'username', s.username, 'role', s.role,
      'active', s.active, 'phone', s.phone, 'last_login_at', s.last_login_at,
      'shift_id', o.id, 'shift_started_at', o.started_at
    ) order by s.created_at)
    from public.staff s
    left join lateral (
      select id, started_at from public.staff_shifts
        where staff_id = s.id and ended_at is null order by started_at desc limit 1
    ) o on true
  ), '[]'::jsonb));
end $$;

create or replace function public.staff_admin_save(
  p_pin text, p_id uuid, p_name text, p_username text, p_password text, p_active boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.staff; uid uuid;
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  if coalesce(btrim(p_name), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'اكتب اسم الطباخ');
  end if;
  if coalesce(btrim(p_username), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'اكتب اسم المستخدم');
  end if;
  if p_password is not null and length(p_password) > 0 and length(p_password) < 4 then
    return jsonb_build_object('ok', false, 'error', 'الباسورد ٤ حروف على الأقل');
  end if;

  if p_id is null then
    if p_password is null or length(p_password) = 0 then
      return jsonb_build_object('ok', false, 'error', 'اكتب باسورد للطباخ الجديد');
    end if;
    insert into public.staff (name, username, password_hash, active, role)
    values (btrim(p_name), lower(btrim(p_username)), crypt(p_password, gen_salt('bf')), coalesce(p_active, true), 'cook')
    returning id into uid;
  else
    update public.staff set
      name = btrim(p_name),
      username = lower(btrim(p_username)),
      active = coalesce(p_active, true),
      password_hash = case when p_password is null or length(p_password) = 0 then password_hash
                           else crypt(p_password, gen_salt('bf')) end
    where id = p_id returning id into uid;
    if uid is null then return jsonb_build_object('ok', false, 'error', 'الطباخ مش موجود'); end if;
  end if;

  select * into s from public.staff where id = uid;
  return jsonb_build_object('ok', true, 'staff', jsonb_build_object(
    'id', s.id, 'name', s.name, 'username', s.username, 'active', s.active, 'role', s.role));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'اسم المستخدم ده متاخد — اختار غيره');
end $$;

create or replace function public.staff_admin_delete(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  delete from public.staff where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.staff_admin_close(p_pin text, p_shift_id uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  update public.staff_shifts set ended_at = now() where id = p_shift_id and ended_at is null;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.staff_admin_shifts(p_pin text, p_days int default 14)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  return jsonb_build_object('ok', true, 'shifts', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', sh.id, 'staff_id', sh.staff_id, 'name', s.name,
      'started_at', sh.started_at, 'ended_at', sh.ended_at,
      'minutes', round(extract(epoch from (coalesce(sh.ended_at, now()) - sh.started_at)) / 60)
    ) order by sh.started_at desc)
    from public.staff_shifts sh join public.staff s on s.id = sh.staff_id
    where sh.started_at >= now() - (greatest(coalesce(p_days, 14), 1) || ' days')::interval
  ), '[]'::jsonb));
end $$;

-- ─────────────────────────── 5) تغيير الباسورد كمان محتاج جلسة
create or replace function public.set_pin(p_current text, p_kind text, p_new text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_admin_session() then
    return jsonb_build_object('ok', false, 'error', 'لازم تدخل بإيميل الإدارة الأول');
  end if;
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

-- ─────────────────────────── 6) صلاحيات النداء (المحتوى محمي بالجلسة + الباسورد)
grant execute on function public.jwt_email()                                     to anon, authenticated;
grant execute on function public.is_admin_session()                              to anon, authenticated;
grant execute on function public.admin_write(text, text, text, text, jsonb)      to anon, authenticated;
grant execute on function public.admin_read(text, text, jsonb)                   to anon, authenticated;
grant execute on function public.set_pin(text, text, text)                       to anon, authenticated;
grant execute on function public.staff_admin_list(text)                          to anon, authenticated;
grant execute on function public.staff_admin_save(text, uuid, text, text, text, boolean) to anon, authenticated;
grant execute on function public.staff_admin_delete(text, uuid)                  to anon, authenticated;
grant execute on function public.staff_admin_close(text, uuid)                   to anon, authenticated;
grant execute on function public.staff_admin_shifts(text, int)                   to anon, authenticated;

notify pgrst, 'reload schema';

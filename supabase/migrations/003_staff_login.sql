-- =====================================================================
-- 003_staff_login.sql — دخول الطباخين باسم مستخدم وباسورد + ورديات
-- شغّله مرة واحدة في Supabase → SQL Editor → New query → Run
-- آمن إنه يتشغّل أكتر من مرة.
-- =====================================================================
create extension if not exists pgcrypto;

-- 1) أعمدة الدخول على جدول staff
alter table public.staff add column if not exists username      text;
alter table public.staff add column if not exists password_hash text;
alter table public.staff add column if not exists role          text not null default 'cook';
alter table public.staff add column if not exists last_login_at timestamptz;
create unique index if not exists staff_username_key on public.staff (lower(username));

-- 2) جدول الورديات (كل دخول = وردية، والخروج بيقفلها)
create table if not exists public.staff_shifts (
  id         uuid primary key default gen_random_uuid(),
  staff_id   uuid not null references public.staff(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists staff_shifts_staff_idx on public.staff_shifts (staff_id, started_at desc);
alter table public.staff_shifts enable row level security;
revoke all on public.staff_shifts from anon, authenticated;

-- 3) تسجيل دخول الطباخ: بيتحقق من الباسورد المشفّر ويفتح وردية
create or replace function public.staff_login(p_username text, p_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.staff; sh public.staff_shifts;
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

  -- وردية اتنسي فيها الخروج من أكتر من ١٤ ساعة بتتقفل تلقائيًا
  update public.staff_shifts set ended_at = started_at + interval '14 hours'
    where staff_id = s.id and ended_at is null and started_at < now() - interval '14 hours';

  select * into sh from public.staff_shifts
    where staff_id = s.id and ended_at is null order by started_at desc limit 1;
  if sh.id is null then
    insert into public.staff_shifts (staff_id) values (s.id) returning * into sh;
  end if;
  update public.staff set last_login_at = now() where id = s.id;

  return jsonb_build_object('ok', true, 'staff_id', s.id, 'name', s.name, 'role', s.role,
    'shift_id', sh.id, 'started_at', sh.started_at);
end $$;

-- 4) خروج الطباخ: بيقفل الوردية
create or replace function public.staff_logout(p_shift_id uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  update public.staff_shifts set ended_at = now() where id = p_shift_id and ended_at is null;
  return jsonb_build_object('ok', true);
end $$;

-- 5) قايمة الطباخين + مين في الشغل دلوقتي (بباسورد الإدارة)
create or replace function public.staff_admin_list(p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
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

-- 6) إضافة أو تعديل طباخ (الباسورد بيتخزن مشفّر bcrypt، ومش بيترجع أبدًا)
create or replace function public.staff_admin_save(
  p_pin text, p_id uuid, p_name text, p_username text, p_password text, p_active boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.staff; uid uuid;
begin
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

-- 7) حذف طباخ (بيمسح وردياته معاه)
create or replace function public.staff_admin_delete(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  delete from public.staff where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- 7ب) المدير يقفل وردية نسيها الطباخ (بباسورد الإدارة)
create or replace function public.staff_admin_close(p_pin text, p_shift_id uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.check_pin('admin', p_pin) then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة غلط');
  end if;
  update public.staff_shifts set ended_at = now() where id = p_shift_id and ended_at is null;
  return jsonb_build_object('ok', true);
end $$;

-- 8) سجل الورديات (بباسورد الإدارة)
create or replace function public.staff_admin_shifts(p_pin text, p_days int default 14)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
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

-- 9) صلاحيات النداء للواجهة (الدوال نفسها محمية بالباسورد/التشفير)
grant execute on function public.staff_login(text, text)                                to anon, authenticated;
grant execute on function public.staff_logout(uuid)                                     to anon, authenticated;
grant execute on function public.staff_admin_list(text)                                 to anon, authenticated;
grant execute on function public.staff_admin_save(text, uuid, text, text, text, boolean) to anon, authenticated;
grant execute on function public.staff_admin_delete(text, uuid)                         to anon, authenticated;
grant execute on function public.staff_admin_close(text, uuid)                          to anon, authenticated;
grant execute on function public.staff_admin_shifts(text, int)                          to anon, authenticated;

-- 10) تحديث كاش الـAPI
notify pgrst, 'reload schema';

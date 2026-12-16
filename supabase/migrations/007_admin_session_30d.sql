-- =====================================================================
-- 007_admin_session_30d.sql — جلسة الإدارة تعيش ٣٠ يوم بدل ١٢ ساعة،
-- وبتتجدد مع كل استخدام. التحقق نفسه زي ما هو (نفس الـ sha256 + الحارس).
-- شغّله بعد 006. آمن إنه يتشغّل أكتر من مرة.
-- =====================================================================
create extension if not exists pgcrypto;

create or replace function public.admin_login(p_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare h text; f int; lu timestamptz; tok text; exp_at timestamptz;
begin
  select admin_pw_hash, coalesce(admin_pw_fails, 0), admin_pw_locked_until
    into h, f, lu from public.settings where id = 1;

  if h is null or h = '' then
    return jsonb_build_object('ok', false, 'error', 'باسورد الإدارة مش متظبط');
  end if;
  if lu is not null and lu > now() then
    return jsonb_build_object('ok', false, 'error', 'الباسورد مقفول مؤقتًا',
      'locked_seconds', ceil(extract(epoch from (lu - now())))::int, 'fails_left', 0);
  end if;
  if coalesce(p_password, '') = '' or h <> crypt(p_password, h) then
    f := f + 1;
    update public.settings
       set admin_pw_fails = f,
           admin_pw_locked_until = case when f >= 5 then now() + interval '15 minutes' else null end
     where id = 1;
    return jsonb_build_object('ok', false, 'error', 'الباسورد غلط',
      'fails_left', greatest(0, 5 - f),
      'locked_seconds', case when f >= 5 then 900 else 0 end);
  end if;

  update public.settings set admin_pw_fails = 0, admin_pw_locked_until = null where id = 1;
  delete from public.admin_sessions where expires_at < now();

  tok := encode(gen_random_bytes(32), 'hex');
  exp_at := now() + interval '30 days';
  insert into public.admin_sessions (token_hash, expires_at, user_agent)
  values (encode(digest(tok, 'sha256'), 'hex'), exp_at,
          left(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'user-agent', ''), 300));

  return jsonb_build_object('ok', true, 'token', tok, 'expires_at', exp_at);
end $$;

-- بتتحقق من التوكن (زي ما هي) وكمان بتجدّد الجلسة ٣٠ يوم من آخر استخدام
create or replace function public.admin_session_info()
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare e timestamptz;
begin
  update public.admin_sessions s
     set expires_at = now() + interval '30 days'
   where s.expires_at > now()
     and s.token_hash = encode(digest(public.admin_token(), 'sha256'), 'hex')
  returning s.expires_at into e;
  if e is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'expires_at', e,
    'expires_in', ceil(extract(epoch from (e - now())))::int);
end $$;

grant execute on function public.admin_login(text) to anon, authenticated;
grant execute on function public.admin_session_info() to anon, authenticated;

notify pgrst, 'reload schema';

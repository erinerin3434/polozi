-- =====================================================================
-- Helpers, triggers, row-level security
-- =====================================================================

-- ---------- Role helpers ----------
create or replace function public.current_role_name()
returns public.app_role language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role from public.profiles p where p.id = auth.uid() and not p.is_disabled), 'student'::public.app_role)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role <> 'student' and not p.is_disabled)
$$;

create or replace function public.has_role(required public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  -- hierarchy: admin > reviewer > editor > student
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and not p.is_disabled
      and array_position(array['student','editor','reviewer','admin']::public.app_role[], p.role)
          >= array_position(array['student','editor','reviewer','admin']::public.app_role[], required)
  )
$$;

create or replace function public.has_premium(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.status = 'active' and now() >= s.starts_at and now() < s.ends_at
  )
$$;

create or replace function public.premium_until(uid uuid default auth.uid())
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(s.ends_at) from public.subscriptions s
  where s.user_id = uid and s.status = 'active' and s.ends_at > now()
$$;

create or replace function public.setting_int(k text, fallback int)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = k), fallback)
$$;

-- ---------- Generic triggers ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','categories','questions','intersection_scenarios','exam_configs','payments']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- New auth user -> profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, locale)
  values (
    new.id,
    new.email,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''),
    case when new.raw_user_meta_data ->> 'locale' in ('mk','sq','en') then new.raw_user_meta_data ->> 'locale' else 'mk' end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students cannot change their own role / disabled flag; only admins can.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.is_disabled is distinct from old.is_disabled or new.email is distinct from old.email)
     and auth.uid() is not null and not public.has_role('admin') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and old.id = auth.uid() and old.role = 'admin' then
    raise exception 'cannot_change_own_role' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Review workflow: only reviewers may approve; editors' edits to approved content send it back to review.
create or replace function public.guard_review_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if; -- migrations / service role
  if tg_op = 'INSERT' then
    if new.review_status = 'approved' and not public.has_role('reviewer') then
      raise exception 'only_reviewers_can_approve' using errcode = '42501';
    end if;
    if new.review_status = 'approved' then new.reviewed_by = auth.uid(); new.reviewed_at = now(); end if;
    return new;
  end if;
  if new.review_status is distinct from old.review_status and new.review_status in ('approved','changes_requested')
     and not public.has_role('reviewer') then
    raise exception 'only_reviewers_can_approve' using errcode = '42501';
  end if;
  if new.review_status = 'approved' and old.review_status <> 'approved' then
    new.reviewed_by = auth.uid(); new.reviewed_at = now();
  end if;
  return new;
end $$;
create trigger questions_review_guard before insert or update on public.questions
  for each row execute function public.guard_review_fields();
create trigger scenarios_review_guard before insert or update on public.intersection_scenarios
  for each row execute function public.guard_review_fields();

create or replace function public.log_question_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.review_status is distinct from old.review_status then
    insert into public.question_reviews (question_id, reviewer_id, from_status, to_status)
    values (new.id, auth.uid(), old.review_status, new.review_status);
  end if;
  return new;
end $$;
create trigger questions_review_log after update on public.questions
  for each row execute function public.log_question_review();

-- ---------- Audit log (automatic, cannot be bypassed by the app) ----------
create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb;
  old_rec jsonb;
  changed jsonb;
begin
  if auth.uid() is null then return coalesce(new, old); end if; -- system / webhook activity is logged by callers
  if tg_op = 'DELETE' then
    rec := to_jsonb(old);
  else
    rec := to_jsonb(new);
  end if;
  if tg_op = 'UPDATE' then
    old_rec := to_jsonb(old);
    select coalesce(jsonb_object_agg(k, jsonb_build_object('from', old_rec -> k, 'to', rec -> k)), '{}'::jsonb)
      into changed
      from jsonb_object_keys(rec) k
      where (rec -> k) is distinct from (old_rec -> k) and k not in ('updated_at');
    if changed = '{}'::jsonb then return new; end if;
  else
    changed := rec;
  end if;
  -- only staff actions are audited (students editing their own profile are not)
  if public.is_staff() then
    insert into public.admin_audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), lower(tg_op), tg_table_name, coalesce(rec ->> 'id', rec ->> 'key', rec ->> 'question_id'), changed);
  end if;
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','categories','questions','answers','question_translations','question_sources',
                           'intersection_scenarios','exam_configs','payments','subscriptions','announcements',
                           'app_settings','user_reports']
  loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_row_change()', t, t);
  end loop;
end $$;

-- ---------- Rate limiting ----------
create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  insert into public.rate_limits (key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_max;
end $$;
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;

-- =====================================================================
-- Row-level security
-- =====================================================================
alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.question_sources enable row level security;
alter table public.questions enable row level security;
alter table public.question_translations enable row level security;
alter table public.answers enable row level security;
alter table public.answer_translations enable row level security;
alter table public.question_reviews enable row level security;
alter table public.intersection_scenarios enable row level security;
alter table public.intersection_translations enable row level security;
alter table public.exam_configs enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.exam_answers enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.practice_answers enable row level security;
alter table public.student_progress enable row level security;
alter table public.daily_activity enable row level security;
alter table public.mistakes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.intersection_attempts enable row level security;
alter table public.payments enable row level security;
alter table public.subscriptions enable row level security;
alter table public.announcements enable row level security;
alter table public.user_reports enable row level security;
alter table public.contact_messages enable row level security;
alter table public.rate_limits enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Settings: public read of non-sensitive keys, admin write
create policy settings_read on public.app_settings for select using (true);
create policy settings_admin on public.app_settings for all using (public.has_role('admin')) with check (public.has_role('admin'));

-- Profiles
create policy profiles_self_read on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy profiles_self_update on public.profiles for update using (id = auth.uid() or public.has_role('admin'))
  with check (id = auth.uid() or public.has_role('admin'));

-- Categories: active ones are public (used on marketing pages & dashboard)
create policy categories_read on public.categories for select using (is_active or public.is_staff());
create policy categories_write on public.categories for all using (public.has_role('editor')) with check (public.has_role('editor'));

-- Content tables: staff only. Students use RPCs.
create policy sources_staff on public.question_sources for all using (public.is_staff()) with check (public.has_role('editor'));
create policy questions_staff_read on public.questions for select using (public.is_staff());
create policy questions_staff_write on public.questions for insert with check (public.has_role('editor'));
create policy questions_staff_update on public.questions for update using (public.has_role('editor')) with check (public.has_role('editor'));
create policy questions_admin_delete on public.questions for delete using (public.has_role('admin'));
create policy qt_staff on public.question_translations for all using (public.is_staff()) with check (public.has_role('editor'));
create policy answers_staff on public.answers for all using (public.is_staff()) with check (public.has_role('editor'));
create policy at_staff on public.answer_translations for all using (public.is_staff()) with check (public.has_role('editor'));
create policy reviews_staff on public.question_reviews for select using (public.is_staff());
create policy reviews_insert on public.question_reviews for insert with check (public.has_role('reviewer') and reviewer_id = auth.uid());
create policy scen_staff on public.intersection_scenarios for all using (public.is_staff()) with check (public.has_role('editor'));
create policy scent_staff on public.intersection_translations for all using (public.is_staff()) with check (public.has_role('editor'));

-- Exam configs: everyone may read the active config (shown on the exam intro); admins manage.
create policy exam_configs_read on public.exam_configs for select using (is_active or public.is_staff());
create policy exam_configs_admin on public.exam_configs for all using (public.has_role('admin')) with check (public.has_role('admin'));

-- Student-owned data: owner read; writes only through RPCs. Staff read for support/analytics.
create policy exam_sessions_own on public.exam_sessions for select using (user_id = auth.uid() or public.is_staff());
create policy exam_answers_own on public.exam_answers for select using (user_id = auth.uid() or public.is_staff());
create policy practice_sessions_own on public.practice_sessions for select using (user_id = auth.uid() or public.is_staff());
create policy practice_answers_own on public.practice_answers for select using (user_id = auth.uid() or public.is_staff());
create policy progress_own on public.student_progress for select using (user_id = auth.uid() or public.is_staff());
create policy daily_own on public.daily_activity for select using (user_id = auth.uid() or public.is_staff());
create policy mistakes_own on public.mistakes for select using (user_id = auth.uid());
create policy bookmarks_own on public.bookmarks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy iattempts_own on public.intersection_attempts for select using (user_id = auth.uid() or public.is_staff());

-- Payments & subscriptions: owner read; admin manage. Creation goes through RPC / server.
create policy payments_own on public.payments for select using (user_id = auth.uid() or public.has_role('admin'));
create policy payments_admin on public.payments for update using (public.has_role('admin')) with check (public.has_role('admin'));
create policy subs_own on public.subscriptions for select using (user_id = auth.uid() or public.has_role('admin'));
create policy subs_admin on public.subscriptions for all using (public.has_role('admin')) with check (public.has_role('admin'));

-- Announcements
create policy ann_read on public.announcements for select using (
  (is_published and starts_at <= now() and (ends_at is null or ends_at > now())) or public.is_staff());
create policy ann_admin on public.announcements for all using (public.has_role('editor')) with check (public.has_role('editor'));

-- Reports
create policy reports_own_read on public.user_reports for select using (user_id = auth.uid() or public.is_staff());
create policy reports_staff_update on public.user_reports for update using (public.is_staff()) with check (public.is_staff());

-- Contact messages & audit logs: staff read only (inserts via RPC / triggers)
create policy contact_staff on public.contact_messages for select using (public.is_staff());
create policy contact_staff_update on public.contact_messages for update using (public.is_staff()) with check (public.is_staff());
create policy audit_admin on public.admin_audit_logs for select using (public.has_role('admin'));

-- Column-level hardening on profiles: students may only edit these columns.
revoke update on public.profiles from authenticated;
grant update (full_name, locale, daily_goal, role, is_disabled) on public.profiles to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-media', 'question-media', true, 2097152, array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do nothing;

create policy "media public read" on storage.objects for select using (bucket_id = 'question-media');
create policy "media editor insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'question-media' and public.has_role('editor'));
create policy "media editor update" on storage.objects for update to authenticated
  using (bucket_id = 'question-media' and public.has_role('editor'));
create policy "media editor delete" on storage.objects for delete to authenticated
  using (bucket_id = 'question-media' and public.has_role('editor'));

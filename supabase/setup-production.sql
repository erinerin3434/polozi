-- Polozi.mk production database setup.
-- Generated from supabase/migrations (in order). Contains NO development/demo content.
-- Run once in Supabase: SQL Editor -> New query -> paste everything -> Run.

-- ===== 20261221000001_schema.sql =====
-- =====================================================================
-- Polozi.mk — core schema
-- Students never read questions/answers tables directly: all student
-- access goes through SECURITY DEFINER functions (see 0002) so that
-- correct answers cannot leak and free-tier limits cannot be bypassed.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.app_role as enum ('student', 'editor', 'reviewer', 'admin');
create type public.content_status as enum ('draft', 'published', 'archived');
create type public.review_status as enum ('draft', 'in_review', 'approved', 'changes_requested');
create type public.content_origin as enum ('official_published', 'licensed', 'original');
create type public.practice_mode as enum ('category', 'mixed', 'mistakes', 'signs');
create type public.exam_status as enum ('in_progress', 'submitted', 'expired');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'cancelled', 'refunded');
create type public.subscription_status as enum ('active', 'cancelled', 'revoked');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

-- ---------- Settings ----------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

-- ---------- Users ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '' check (char_length(full_name) <= 120),
  locale text not null default 'mk' check (locale in ('mk', 'sq', 'en')),
  role public.app_role not null default 'student',
  daily_goal int not null default 20 check (daily_goal between 5 and 200),
  is_disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

-- ---------- Content ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name jsonb not null,               -- {"mk": "...", "sq": "...", "en": "..."}
  description jsonb not null default '{}'::jsonb,
  icon text not null default 'book-open',
  sort_order int not null default 0,
  is_active boolean not null default true,
  curriculum_reference text,         -- where in the official curriculum this topic comes from
  verified_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.question_sources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  origin public.content_origin not null,
  publisher text,
  url text,
  license_note text,
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  multiple_correct boolean not null default false,
  points smallint not null default 1 check (points between 1 and 10),
  image_path text,                    -- storage path in "question-media" or "sign:<key>" for built-in SVG signs
  origin public.content_origin not null default 'original',
  source_id uuid references public.question_sources (id) on delete set null,
  source_reference text,              -- article / page / legal reference
  status public.content_status not null default 'draft',
  review_status public.review_status not null default 'draft',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  last_verified_at date,
  is_free boolean not null default false,  -- available to free tier
  is_dev_seed boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_requires_approval check (status <> 'published' or review_status = 'approved')
);
create index questions_category_status_idx on public.questions (category_id, status);
create index questions_status_free_idx on public.questions (status, is_free);
create index questions_review_idx on public.questions (review_status);

create table public.question_translations (
  question_id uuid not null references public.questions (id) on delete cascade,
  locale text not null check (locale in ('mk', 'sq', 'en')),
  prompt text not null check (char_length(prompt) between 3 and 2000),
  explanation text not null default '' check (char_length(explanation) <= 4000),
  primary key (question_id, locale)
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  position smallint not null,
  is_correct boolean not null default false,
  unique (question_id, position)
);
create index answers_question_idx on public.answers (question_id);

create table public.answer_translations (
  answer_id uuid not null references public.answers (id) on delete cascade,
  locale text not null check (locale in ('mk', 'sq', 'en')),
  text text not null check (char_length(text) between 1 and 1000),
  primary key (answer_id, locale)
);

create table public.question_reviews (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  reviewer_id uuid references public.profiles (id) on delete set null,
  from_status public.review_status,
  to_status public.review_status not null,
  note text,
  created_at timestamptz not null default now()
);
create index question_reviews_q_idx on public.question_reviews (question_id, created_at desc);

-- ---------- Intersections ----------
create table public.intersection_scenarios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  scene jsonb not null,               -- see src/lib/intersections/types.ts
  correct_order jsonb not null,       -- array of groups: [["A"],["B","C"]] (vehicles in a group may go simultaneously)
  difficulty smallint not null default 1 check (difficulty between 1 and 3),
  sort_order int not null default 0,
  status public.content_status not null default 'draft',
  review_status public.review_status not null default 'draft',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  source_reference text,
  last_verified_at date,
  is_free boolean not null default false,
  is_dev_seed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scen_published_requires_approval check (status <> 'published' or review_status = 'approved')
);

create table public.intersection_translations (
  scenario_id uuid not null references public.intersection_scenarios (id) on delete cascade,
  locale text not null check (locale in ('mk', 'sq', 'en')),
  title text not null,
  prompt text not null,
  explanation text not null default '',
  rule_reference text not null default '',
  primary key (scenario_id, locale)
);

-- ---------- Exams ----------
create table public.exam_configs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  question_count int not null check (question_count between 1 and 200),
  time_limit_minutes int not null check (time_limit_minutes between 1 and 300),
  pass_percent numeric(5,2) not null check (pass_percent between 1 and 100),
  distribution jsonb not null default '[]'::jsonb, -- [{"category_id": "...", "count": 5}] ; remainder random
  is_active boolean not null default false,
  is_official_verified boolean not null default false,
  source_reference text,
  verified_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index exam_configs_one_active on public.exam_configs (is_active) where is_active;

create table public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  config_id uuid references public.exam_configs (id) on delete set null,
  config_snapshot jsonb not null,
  question_ids uuid[] not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  status public.exam_status not null default 'in_progress',
  score_points int,
  max_points int,
  score_percent numeric(5,2),
  passed boolean
);
create index exam_sessions_user_idx on public.exam_sessions (user_id, started_at desc);

create table public.exam_answers (
  exam_session_id uuid not null references public.exam_sessions (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  selected_answer_ids uuid[] not null default '{}',
  flagged boolean not null default false,
  is_correct boolean,
  updated_at timestamptz not null default now(),
  primary key (exam_session_id, question_id)
);

-- ---------- Practice & progress ----------
create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  mode public.practice_mode not null default 'category',
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  answered_count int not null default 0,
  correct_count int not null default 0
);
create index practice_sessions_user_idx on public.practice_sessions (user_id, started_at desc);

create table public.practice_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  selected_answer_ids uuid[] not null,
  is_correct boolean not null,
  answered_at timestamptz not null default now()
);
create index practice_answers_user_time_idx on public.practice_answers (user_id, answered_at desc);
create index practice_answers_user_q_idx on public.practice_answers (user_id, question_id);

create table public.student_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  answered int not null default 0,
  correct int not null default 0,
  last_answered_at timestamptz,
  primary key (user_id, category_id)
);

create table public.daily_activity (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  answered int not null default 0,
  correct int not null default 0,
  primary key (user_id, day)
);

create table public.mistakes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  wrong_count int not null default 1,
  correct_streak int not null default 0,     -- consecutive correct answers since last mistake
  first_wrong_at timestamptz not null default now(),
  last_wrong_at timestamptz not null default now(),
  resolved_at timestamptz,                   -- set when correct_streak reaches 2
  primary key (user_id, question_id)
);
create index mistakes_user_idx on public.mistakes (user_id, resolved_at, last_wrong_at desc);

create table public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table public.intersection_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  scenario_id uuid not null references public.intersection_scenarios (id) on delete cascade,
  answer jsonb not null,
  is_correct boolean not null,
  created_at timestamptz not null default now()
);
create index intersection_attempts_user_idx on public.intersection_attempts (user_id, created_at desc);

-- ---------- Monetisation ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null,
  provider_reference text,
  plan text not null default 'premium_30d',
  amount_mkd int not null check (amount_mkd >= 0),
  currency text not null default 'MKD',
  status public.payment_status not null default 'pending',
  reference_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  provider_payload jsonb not null default '{}'::jsonb,  -- never card data
  confirmed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_status_idx on public.payments (status, created_at desc);
create unique index payments_provider_ref_idx on public.payments (provider, provider_reference) where provider_reference is not null;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan text not null default 'premium_30d',
  status public.subscription_status not null default 'active',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  payment_id uuid references public.payments (id) on delete set null,
  granted_by uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index subscriptions_user_idx on public.subscriptions (user_id, ends_at desc);
create unique index subscriptions_payment_idx on public.subscriptions (payment_id) where payment_id is not null;

-- ---------- Communication / moderation ----------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null,
  body jsonb not null default '{}'::jsonb,
  audience text not null default 'all' check (audience in ('all', 'free', 'premium')),
  is_published boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid references public.questions (id) on delete cascade,
  reason text not null check (reason in ('incorrect_answer', 'unclear', 'translation', 'outdated', 'other')),
  message text not null default '' check (char_length(message) <= 2000),
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index user_reports_status_idx on public.user_reports (status, created_at desc);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  topic text not null default 'general',
  message text not null check (char_length(message) between 5 and 5000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_logs_time_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_entity_idx on public.admin_audit_logs (entity, entity_id);

-- ===== 20261221000002_security.sql =====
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

-- ===== 20261221000003_functions.sql =====
-- =====================================================================
-- Student-facing RPCs (SECURITY DEFINER). All grading happens here.
-- =====================================================================

create unique index practice_answers_session_q_uidx on public.practice_answers (session_id, question_id);

create or replace function public.local_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Skopje')::date
$$;

create or replace function public.require_user()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles where id = uid and is_disabled) then
    raise exception 'account_disabled' using errcode = '42501';
  end if;
  return uid;
end $$;

-- Localised question payload WITHOUT correctness information.
create or replace function public.question_payload(p_question uuid, p_locale text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', q.id,
    'category_id', q.category_id,
    'multiple_correct', q.multiple_correct,
    'points', q.points,
    'image_path', q.image_path,
    'origin', q.origin,
    'prompt', coalesce(
       (select t.prompt from public.question_translations t where t.question_id = q.id and t.locale = p_locale),
       (select t.prompt from public.question_translations t where t.question_id = q.id and t.locale = 'mk'),
       (select t.prompt from public.question_translations t where t.question_id = q.id limit 1)),
    'answers', coalesce((
       select jsonb_agg(jsonb_build_object('id', a.id, 'text', coalesce(
          (select at.text from public.answer_translations at where at.answer_id = a.id and at.locale = p_locale),
          (select at.text from public.answer_translations at where at.answer_id = a.id and at.locale = 'mk'),
          (select at.text from public.answer_translations at where at.answer_id = a.id limit 1)))
          order by a.position)
       from public.answers a where a.question_id = q.id), '[]'::jsonb)
  )
  from public.questions q where q.id = p_question
$$;

create or replace function public.question_solution(p_question uuid, p_locale text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'correct_answer_ids', coalesce((select jsonb_agg(a.id order by a.position) from public.answers a where a.question_id = p_question and a.is_correct), '[]'::jsonb),
    'explanation', coalesce(
       (select nullif(t.explanation, '') from public.question_translations t where t.question_id = p_question and t.locale = p_locale),
       (select t.explanation from public.question_translations t where t.question_id = p_question and t.locale = 'mk'), ''),
    'source_reference', (select q.source_reference from public.questions q where q.id = p_question)
  )
$$;

create or replace function public.is_answer_correct(p_question uuid, p_selected uuid[])
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(array_length(p_selected, 1), 0) > 0
     and not exists (  -- every correct answer selected
       select 1 from public.answers a where a.question_id = p_question and a.is_correct and not (a.id = any (p_selected)))
     and not exists (  -- no incorrect / foreign answer selected
       select 1 from unnest(p_selected) s(id)
       where not exists (select 1 from public.answers a where a.id = s.id and a.question_id = p_question and a.is_correct))
$$;

create or replace function public.record_answer_stats(p_user uuid, p_question uuid, p_category uuid, p_correct boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.student_progress (user_id, category_id, answered, correct, last_answered_at)
  values (p_user, p_category, 1, p_correct::int, now())
  on conflict (user_id, category_id) do update
    set answered = public.student_progress.answered + 1,
        correct = public.student_progress.correct + excluded.correct,
        last_answered_at = now();

  insert into public.daily_activity (user_id, day, answered, correct)
  values (p_user, public.local_today(), 1, p_correct::int)
  on conflict (user_id, day) do update
    set answered = public.daily_activity.answered + 1,
        correct = public.daily_activity.correct + excluded.correct;

  if not p_correct then
    insert into public.mistakes (user_id, question_id, category_id)
    values (p_user, p_question, p_category)
    on conflict (user_id, question_id) do update
      set wrong_count = public.mistakes.wrong_count + 1, correct_streak = 0,
          last_wrong_at = now(), resolved_at = null;
  else
    update public.mistakes
       set correct_streak = correct_streak + 1,
           resolved_at = case when correct_streak + 1 >= 2 then now() else resolved_at end
     where user_id = p_user and question_id = p_question and resolved_at is null;
  end if;
end $$;

-- ---------- Account state ----------
create or replace function public.get_my_access()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  used int;
  lim int := public.setting_int('free_daily_limit', 20);
begin
  select count(*) into used from public.practice_answers
   where user_id = uid and answered_at >= (public.local_today()::timestamp at time zone 'Europe/Skopje');
  return jsonb_build_object(
    'is_premium', public.has_premium(uid),
    'premium_until', public.premium_until(uid),
    'free_daily_limit', lim,
    'used_today', used,
    'remaining_today', case when public.has_premium(uid) then null else greatest(lim - used, 0) end,
    'role', (select role from public.profiles where id = uid)
  );
end $$;

-- ---------- Practice ----------
create or replace function public.start_practice(p_mode public.practice_mode, p_category uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  cat uuid := p_category;
  sid uuid;
begin
  if p_mode = 'mistakes' and not public.has_premium(uid) then
    raise exception 'premium_required' using errcode = 'P0001';
  end if;
  if p_mode = 'signs' then
    select id into cat from public.categories where slug = 'traffic-signs' and is_active;
  end if;
  if p_mode in ('category') and (cat is null or not exists (select 1 from public.categories where id = cat and is_active)) then
    raise exception 'invalid_category' using errcode = 'P0001';
  end if;
  if not public.check_rate_limit('practice_start:' || uid, 60, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.practice_sessions (user_id, category_id, mode)
  values (uid, case when p_mode = 'mixed' or p_mode = 'mistakes' then p_category else cat end, p_mode)
  returning id into sid;
  return sid;
end $$;

create or replace function public.get_practice_questions(p_session uuid, p_locale text, p_limit int default 10)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.practice_sessions;
  premium boolean := public.has_premium(uid);
  result jsonb;
begin
  select * into s from public.practice_sessions where id = p_session and user_id = uid;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  p_limit := least(greatest(p_limit, 1), 30);

  if s.mode = 'mistakes' then
    select coalesce(jsonb_agg(public.question_payload(x.question_id, p_locale)), '[]'::jsonb) into result
    from (
      select m.question_id from public.mistakes m
      join public.questions q on q.id = m.question_id and q.status = 'published'
      where m.user_id = uid and m.resolved_at is null
        and (s.category_id is null or m.category_id = s.category_id)
        and not exists (select 1 from public.practice_answers pa where pa.session_id = s.id and pa.question_id = m.question_id)
      order by m.last_wrong_at desc
      limit p_limit
    ) x;
  else
    select coalesce(jsonb_agg(public.question_payload(x.id, p_locale)), '[]'::jsonb) into result
    from (
      select q.id from public.questions q
      join public.categories c on c.id = q.category_id and c.is_active
      where q.status = 'published'
        and (premium or q.is_free)
        and (s.category_id is null or q.category_id = s.category_id)
        and not exists (select 1 from public.practice_answers pa where pa.session_id = s.id and pa.question_id = q.id)
      order by
        -- unseen first, then previously missed, then random
        (exists (select 1 from public.practice_answers pa where pa.user_id = uid and pa.question_id = q.id)),
        (not exists (select 1 from public.mistakes m where m.user_id = uid and m.question_id = q.id and m.resolved_at is null)),
        random()
      limit p_limit
    ) x;
  end if;
  return result;
end $$;

create or replace function public.submit_practice_answer(p_session uuid, p_question uuid, p_answer_ids uuid[], p_locale text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.practice_sessions;
  q public.questions;
  premium boolean := public.has_premium(uid);
  used int;
  lim int := public.setting_int('free_daily_limit', 20);
  correct boolean;
  existing public.practice_answers;
begin
  select * into s from public.practice_sessions where id = p_session and user_id = uid for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  select * into q from public.questions where id = p_question and status = 'published';
  if not found then raise exception 'question_not_found' using errcode = 'P0002'; end if;
  if not premium and not q.is_free then raise exception 'premium_required' using errcode = 'P0001'; end if;
  if s.mode = 'mistakes' and not premium then raise exception 'premium_required' using errcode = 'P0001'; end if;
  if coalesce(array_length(p_answer_ids, 1), 0) = 0 then raise exception 'no_answer_selected' using errcode = 'P0001'; end if;

  select * into existing from public.practice_answers where session_id = s.id and question_id = q.id;
  if found then
    return jsonb_build_object('is_correct', existing.is_correct, 'selected_answer_ids', to_jsonb(existing.selected_answer_ids), 'duplicate', true)
           || public.question_solution(q.id, p_locale);
  end if;

  if not premium then
    select count(*) into used from public.practice_answers
     where user_id = uid and answered_at >= (public.local_today()::timestamp at time zone 'Europe/Skopje');
    if used >= lim then raise exception 'daily_limit_reached' using errcode = 'P0001'; end if;
  end if;

  if exists (select 1 from unnest(p_answer_ids) a(id) where not exists (select 1 from public.answers x where x.id = a.id and x.question_id = q.id)) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;

  correct := public.is_answer_correct(q.id, p_answer_ids);

  insert into public.practice_answers (session_id, user_id, question_id, category_id, selected_answer_ids, is_correct)
  values (s.id, uid, q.id, q.category_id, p_answer_ids, correct);

  update public.practice_sessions
     set answered_count = answered_count + 1, correct_count = correct_count + correct::int, last_activity_at = now()
   where id = s.id;

  perform public.record_answer_stats(uid, q.id, q.category_id, correct);

  return jsonb_build_object(
      'is_correct', correct,
      'selected_answer_ids', to_jsonb(p_answer_ids),
      'remaining_today', case when premium then null else greatest(lim - used - 1, 0) end)
    || public.question_solution(q.id, p_locale);
end $$;

-- ---------- Category overview (published counts are not secret) ----------
create or replace function public.get_category_overview()
returns table (category_id uuid, slug text, name jsonb, description jsonb, icon text, sort_order int,
               published_count bigint, free_count bigint, answered int, correct int, last_answered_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.slug, c.name, c.description, c.icon, c.sort_order,
         (select count(*) from public.questions q where q.category_id = c.id and q.status = 'published'),
         (select count(*) from public.questions q where q.category_id = c.id and q.status = 'published' and q.is_free),
         coalesce(sp.answered, 0), coalesce(sp.correct, 0), sp.last_answered_at
  from public.categories c
  left join public.student_progress sp on sp.category_id = c.id and sp.user_id = auth.uid()
  where c.is_active
  order by c.sort_order, c.slug
$$;

-- ---------- Mistake notebook ----------
create or replace function public.get_mistakes(p_locale text, p_category uuid default null, p_include_resolved boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  premium boolean := public.has_premium(uid);
  free_cap int := public.setting_int('free_mistakes_visible', 5);
  total int;
  items jsonb;
begin
  select count(*) into total from public.mistakes m
   where m.user_id = uid and (p_include_resolved or m.resolved_at is null)
     and (p_category is null or m.category_id = p_category);

  select coalesce(jsonb_agg(
           public.question_payload(m.question_id, p_locale)
           || public.question_solution(m.question_id, p_locale)
           || jsonb_build_object('wrong_count', m.wrong_count, 'correct_streak', m.correct_streak,
                                 'last_wrong_at', m.last_wrong_at, 'resolved_at', m.resolved_at,
                                 'last_selected', (select to_jsonb(pa.selected_answer_ids) from public.practice_answers pa
                                                    where pa.user_id = uid and pa.question_id = m.question_id and not pa.is_correct
                                                    order by pa.answered_at desc limit 1))
           order by m.resolved_at nulls first, m.last_wrong_at desc), '[]'::jsonb)
    into items
  from (
    select * from public.mistakes m
    where m.user_id = uid and (p_include_resolved or m.resolved_at is null)
      and (p_category is null or m.category_id = p_category)
    order by m.resolved_at nulls first, m.last_wrong_at desc
    limit case when premium then 500 else free_cap end
  ) m;

  return jsonb_build_object('total', total, 'visible', jsonb_array_length(items), 'is_limited', not premium and total > free_cap, 'items', items);
end $$;

-- ---------- Exam simulator ----------
create or replace function public.start_exam()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  cfg public.exam_configs;
  existing uuid;
  picked uuid[] := '{}';
  part uuid[];
  d jsonb;
  sid uuid;
begin
  if not public.has_premium(uid) then raise exception 'premium_required' using errcode = 'P0001'; end if;
  select * into cfg from public.exam_configs where is_active;
  if not found then raise exception 'no_active_exam_config' using errcode = 'P0001'; end if;

  select id into existing from public.exam_sessions
   where user_id = uid and status = 'in_progress' and expires_at > now()
   order by started_at desc limit 1;
  if existing is not null then return existing; end if;

  if not public.check_rate_limit('exam_start:' || uid, 20, 86400) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  for d in select * from jsonb_array_elements(cfg.distribution) loop
    select coalesce(array_agg(id), '{}') into part from (
      select q.id from public.questions q
      where q.status = 'published' and q.category_id = (d ->> 'category_id')::uuid and not (q.id = any (picked))
      order by random() limit (d ->> 'count')::int) x;
    if coalesce(array_length(part, 1), 0) < (d ->> 'count')::int then
      raise exception 'not_enough_questions' using errcode = 'P0001';
    end if;
    picked := picked || part;
  end loop;

  if coalesce(array_length(picked, 1), 0) < cfg.question_count then
    select coalesce(array_agg(id), '{}') into part from (
      select q.id from public.questions q
      join public.categories c on c.id = q.category_id and c.is_active
      where q.status = 'published' and not (q.id = any (picked))
      order by random() limit cfg.question_count - coalesce(array_length(picked, 1), 0)) x;
    picked := picked || part;
  end if;

  if coalesce(array_length(picked, 1), 0) < cfg.question_count then
    raise exception 'not_enough_questions' using errcode = 'P0001';
  end if;

  insert into public.exam_sessions (user_id, config_id, config_snapshot, question_ids, expires_at)
  values (uid, cfg.id,
          jsonb_build_object('name', cfg.name, 'question_count', cfg.question_count, 'time_limit_minutes', cfg.time_limit_minutes,
                             'pass_percent', cfg.pass_percent, 'is_official_verified', cfg.is_official_verified,
                             'source_reference', cfg.source_reference),
          picked[1:cfg.question_count], now() + make_interval(mins => cfg.time_limit_minutes))
  returning id into sid;
  return sid;
end $$;

create or replace function public.get_exam_session(p_session uuid, p_locale text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.exam_sessions;
  done boolean;
begin
  select * into s from public.exam_sessions where id = p_session and user_id = uid;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  done := s.status <> 'in_progress';
  return jsonb_build_object(
    'id', s.id, 'status', s.status, 'config', s.config_snapshot,
    'started_at', s.started_at, 'expires_at', s.expires_at, 'submitted_at', s.submitted_at,
    'server_now', now(),
    'score_points', s.score_points, 'max_points', s.max_points, 'score_percent', s.score_percent, 'passed', s.passed,
    'questions', (
      select coalesce(jsonb_agg(
        public.question_payload(qid, p_locale)
        || jsonb_build_object('selected_answer_ids', coalesce(to_jsonb(ea.selected_answer_ids), '[]'::jsonb),
                              'flagged', coalesce(ea.flagged, false))
        || case when done then public.question_solution(qid, p_locale) || jsonb_build_object('is_correct', coalesce(ea.is_correct, false))
                else '{}'::jsonb end
        order by ord), '[]'::jsonb)
      from unnest(s.question_ids) with ordinality as u(qid, ord)
      left join public.exam_answers ea on ea.exam_session_id = s.id and ea.question_id = u.qid)
  );
end $$;

create or replace function public.save_exam_answer(p_session uuid, p_question uuid, p_answer_ids uuid[], p_flagged boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.exam_sessions;
begin
  select * into s from public.exam_sessions where id = p_session and user_id = uid;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if s.status <> 'in_progress' then raise exception 'exam_closed' using errcode = 'P0001'; end if;
  if now() > s.expires_at + interval '15 seconds' then raise exception 'exam_time_over' using errcode = 'P0001'; end if;
  if not (p_question = any (s.question_ids)) then raise exception 'question_not_in_exam' using errcode = 'P0001'; end if;
  if exists (select 1 from unnest(coalesce(p_answer_ids, '{}')) a(id) where not exists (select 1 from public.answers x where x.id = a.id and x.question_id = p_question)) then
    raise exception 'invalid_answer' using errcode = 'P0001';
  end if;
  insert into public.exam_answers (exam_session_id, question_id, user_id, selected_answer_ids, flagged)
  values (s.id, p_question, uid, coalesce(p_answer_ids, '{}'), coalesce(p_flagged, false))
  on conflict (exam_session_id, question_id) do update
    set selected_answer_ids = excluded.selected_answer_ids, flagged = excluded.flagged, updated_at = now();
end $$;

create or replace function public.submit_exam(p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.exam_sessions;
  qid uuid;
  sel uuid[];
  ok boolean;
  pts int := 0;
  maxp int := 0;
  qp int;
  qcat uuid;
  pct numeric(5,2);
begin
  select * into s from public.exam_sessions where id = p_session and user_id = uid for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if s.status <> 'in_progress' then
    return jsonb_build_object('id', s.id, 'status', s.status, 'score_points', s.score_points, 'max_points', s.max_points,
                              'score_percent', s.score_percent, 'passed', s.passed);
  end if;

  foreach qid in array s.question_ids loop
    select points, category_id into qp, qcat from public.questions where id = qid;
    qp := coalesce(qp, 1);
    maxp := maxp + qp;
    select selected_answer_ids into sel from public.exam_answers where exam_session_id = s.id and question_id = qid;
    ok := sel is not null and public.is_answer_correct(qid, sel);
    if ok then pts := pts + qp; end if;
    insert into public.exam_answers (exam_session_id, question_id, user_id, selected_answer_ids, is_correct)
    values (s.id, qid, uid, coalesce(sel, '{}'), ok)
    on conflict (exam_session_id, question_id) do update set is_correct = excluded.is_correct;
    if coalesce(array_length(sel, 1), 0) > 0 and qcat is not null then
      perform public.record_answer_stats(uid, qid, qcat, ok);
    end if;
  end loop;

  pct := case when maxp = 0 then 0 else round(pts::numeric * 100 / maxp, 2) end;
  update public.exam_sessions
     set status = case when now() > expires_at + interval '15 seconds' then 'expired'::public.exam_status else 'submitted'::public.exam_status end,
         submitted_at = now(), score_points = pts, max_points = maxp, score_percent = pct,
         passed = pct >= (s.config_snapshot ->> 'pass_percent')::numeric
   where id = s.id
   returning * into s;

  return jsonb_build_object('id', s.id, 'status', s.status, 'score_points', pts, 'max_points', maxp, 'score_percent', pct, 'passed', s.passed);
end $$;

-- ---------- Intersections ----------
create or replace function public.get_intersections(p_locale text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  premium boolean := public.has_premium(uid);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'slug', s.slug, 'difficulty', s.difficulty, 'is_free', s.is_free,
      'locked', not (premium or s.is_free),
      'title', coalesce((select t.title from public.intersection_translations t where t.scenario_id = s.id and t.locale = p_locale),
                        (select t.title from public.intersection_translations t where t.scenario_id = s.id and t.locale = 'mk')),
      'attempts', (select count(*) from public.intersection_attempts a where a.user_id = uid and a.scenario_id = s.id),
      'solved', exists (select 1 from public.intersection_attempts a where a.user_id = uid and a.scenario_id = s.id and a.is_correct)
    ) order by s.sort_order, s.slug)
    from public.intersection_scenarios s where s.status = 'published'), '[]'::jsonb);
end $$;

create or replace function public.get_intersection(p_id uuid, p_locale text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.intersection_scenarios;
  t public.intersection_translations;
begin
  select * into s from public.intersection_scenarios where id = p_id and status = 'published';
  if not found then raise exception 'scenario_not_found' using errcode = 'P0002'; end if;
  if not (s.is_free or public.has_premium(uid)) then raise exception 'premium_required' using errcode = 'P0001'; end if;
  select * into t from public.intersection_translations where scenario_id = s.id and locale = p_locale;
  if not found then select * into t from public.intersection_translations where scenario_id = s.id and locale = 'mk'; end if;
  return jsonb_build_object('id', s.id, 'slug', s.slug, 'difficulty', s.difficulty, 'scene', s.scene,
                            'title', t.title, 'prompt', t.prompt,
                            'vehicle_count', (select count(*) from jsonb_array_elements(s.correct_order) g, jsonb_array_elements(g)));
end $$;

create or replace function public.submit_intersection(p_id uuid, p_answer jsonb, p_locale text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  s public.intersection_scenarios;
  t public.intersection_translations;
  grp jsonb;
  idx int := 0;
  n int;
  ok boolean := true;
  total int;
begin
  select * into s from public.intersection_scenarios where id = p_id and status = 'published';
  if not found then raise exception 'scenario_not_found' using errcode = 'P0002'; end if;
  if not (s.is_free or public.has_premium(uid)) then raise exception 'premium_required' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_answer) <> 'array' then raise exception 'invalid_answer' using errcode = 'P0001'; end if;

  select count(*) into total from jsonb_array_elements(s.correct_order) g, jsonb_array_elements(g);
  if jsonb_array_length(p_answer) <> total then ok := false; end if;

  -- answer is a flat ordered list of vehicle ids; vehicles within one group may appear in any order.
  if ok then
    for grp in select value from jsonb_array_elements(s.correct_order) loop
      n := jsonb_array_length(grp);
      if (select array_agg(x order by x) from (select jsonb_array_elements_text(p_answer) x offset idx limit n) y)
         is distinct from (select array_agg(x order by x) from jsonb_array_elements_text(grp) x) then
        ok := false; exit;
      end if;
      idx := idx + n;
    end loop;
  end if;

  insert into public.intersection_attempts (user_id, scenario_id, answer, is_correct) values (uid, s.id, p_answer, ok);

  select * into t from public.intersection_translations where scenario_id = s.id and locale = p_locale;
  if not found then select * into t from public.intersection_translations where scenario_id = s.id and locale = 'mk'; end if;
  return jsonb_build_object('is_correct', ok, 'correct_order', s.correct_order, 'explanation', t.explanation,
                            'rule_reference', t.rule_reference, 'source_reference', s.source_reference);
end $$;

-- ---------- Reports & contact ----------
create or replace function public.report_question(p_question uuid, p_reason text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user();
begin
  if not public.check_rate_limit('report:' || uid, 10, 3600) then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  insert into public.user_reports (user_id, question_id, reason, message) values (uid, p_question, p_reason, left(coalesce(p_message, ''), 2000));
end $$;

create or replace function public.submit_contact(p_name text, p_email text, p_topic text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email' using errcode = 'P0001'; end if;
  if not public.check_rate_limit('contact:' || lower(p_email), 3, 3600) or not public.check_rate_limit('contact:global', 300, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.contact_messages (name, email, topic, message)
  values (left(p_name, 120), left(p_email, 200), left(coalesce(p_topic, 'general'), 40), left(p_message, 5000));
end $$;

-- ---------- Payments & entitlements ----------
create or replace function public.create_payment(p_provider text)
returns public.payments language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  p public.payments;
begin
  if p_provider not in ('bank_transfer', 'casys') then raise exception 'invalid_provider' using errcode = 'P0001'; end if;
  if not public.check_rate_limit('payment:' || uid, 10, 3600) then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  -- reuse an open pending payment for the same provider rather than piling them up
  select * into p from public.payments where user_id = uid and provider = p_provider and status = 'pending'
     and created_at > now() - interval '7 days' order by created_at desc limit 1;
  if found then return p; end if;
  insert into public.payments (user_id, provider, amount_mkd, plan)
  values (uid, p_provider, public.setting_int('premium_price_mkd', 299), 'premium_30d')
  returning * into p;
  return p;
end $$;

create or replace function public.cancel_my_payment(p_payment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user();
begin
  update public.payments set status = 'cancelled' where id = p_payment and user_id = uid and status = 'pending';
end $$;

-- Internal: mark paid + extend premium. Idempotent.
create or replace function public.activate_payment(p_payment uuid, p_actor uuid, p_provider_reference text default null, p_payload jsonb default null)
returns public.subscriptions language plpgsql security definer set search_path = '' as $$
declare
  p public.payments;
  sub public.subscriptions;
  start_at timestamptz;
  days int := public.setting_int('premium_days', 30);
begin
  select * into p from public.payments where id = p_payment for update;
  if not found then raise exception 'payment_not_found' using errcode = 'P0002'; end if;
  if p.status = 'paid' then
    select * into sub from public.subscriptions where payment_id = p.id;
    return sub;
  end if;
  if p.status not in ('pending', 'failed') then raise exception 'payment_not_payable' using errcode = 'P0001'; end if;

  update public.payments
     set status = 'paid', paid_at = now(), confirmed_by = p_actor,
         provider_reference = coalesce(p_provider_reference, provider_reference),
         provider_payload = coalesce(p_payload, provider_payload)
   where id = p.id;

  start_at := greatest(now(), coalesce(public.premium_until(p.user_id), now()));
  insert into public.subscriptions (user_id, plan, starts_at, ends_at, payment_id, granted_by)
  values (p.user_id, p.plan, start_at, start_at + make_interval(days => days), p.id, p_actor)
  returning * into sub;

  insert into public.admin_audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'payment_activated', 'payments', p.id::text,
          jsonb_build_object('provider', p.provider, 'amount_mkd', p.amount_mkd, 'subscription_id', sub.id, 'ends_at', sub.ends_at));
  return sub;
end $$;
revoke all on function public.activate_payment(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.activate_payment(uuid, uuid, text, jsonb) to service_role;

create or replace function public.admin_confirm_payment(p_payment uuid)
returns public.subscriptions language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return public.activate_payment(p_payment, auth.uid(), null, null);
end $$;

create or replace function public.admin_mark_payment(p_payment uuid, p_status public.payment_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_status = 'paid' then raise exception 'use_confirm' using errcode = 'P0001'; end if;
  update public.payments set status = p_status where id = p_payment;
  if p_status = 'refunded' then
    update public.subscriptions set status = 'revoked' where payment_id = p_payment;
  end if;
end $$;

create or replace function public.admin_grant_premium(p_user uuid, p_days int, p_note text)
returns public.subscriptions language plpgsql security definer set search_path = '' as $$
declare
  sub public.subscriptions;
  start_at timestamptz;
begin
  if not public.has_role('admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_days not between 1 and 730 then raise exception 'invalid_days' using errcode = 'P0001'; end if;
  start_at := greatest(now(), coalesce(public.premium_until(p_user), now()));
  insert into public.subscriptions (user_id, plan, starts_at, ends_at, granted_by, note)
  values (p_user, 'admin_grant', start_at, start_at + make_interval(days => p_days), auth.uid(), left(p_note, 500))
  returning * into sub;
  return sub;
end $$;

-- ---------- Privileges ----------
-- Internal helpers are not callable from the API.
revoke all on function public.question_payload(uuid, text) from public, anon, authenticated;
revoke all on function public.question_solution(uuid, text) from public, anon, authenticated;
revoke all on function public.is_answer_correct(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.record_answer_stats(uuid, uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.require_user() from public, anon, authenticated;

-- Student RPCs require a signed-in user.
do $$
declare f text;
begin
  foreach f in array array[
    'get_my_access()', 'start_practice(public.practice_mode, uuid)', 'get_practice_questions(uuid, text, int)',
    'submit_practice_answer(uuid, uuid, uuid[], text)', 'get_mistakes(text, uuid, boolean)', 'start_exam()',
    'get_exam_session(uuid, text)', 'save_exam_answer(uuid, uuid, uuid[], boolean)', 'submit_exam(uuid)',
    'get_intersections(text)', 'get_intersection(uuid, text)', 'submit_intersection(uuid, jsonb, text)',
    'report_question(uuid, text, text)', 'create_payment(text)', 'cancel_my_payment(uuid)',
    'admin_confirm_payment(uuid)', 'admin_mark_payment(uuid, public.payment_status)', 'admin_grant_premium(uuid, int, text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.submit_contact(text, text, text, text) to anon, authenticated;

-- ===== 20261221000004_settings.sql =====
-- Production defaults. Values are business decisions and can be changed by admins in the panel.
insert into public.app_settings (key, value, description) values
  ('free_daily_limit', '20', 'Practice answers per day on the free plan'),
  ('free_mistakes_visible', '5', 'Mistakes visible in the notebook on the free plan'),
  ('premium_price_mkd', '299', 'Premium price in MKD'),
  ('premium_days', '30', 'Days of premium access per payment'),
  ('bank_transfer', 'null', 'Bank transfer details shown to students: {"recipient","bank","iban","account","purpose_prefix"}. null = method disabled')
on conflict (key) do nothing;

-- ===== 20261221000005_admin.sql =====
-- =====================================================================
-- Admin RPCs. Every function checks the caller's role itself; RLS and the
-- review/audit triggers still apply because auth.uid() is preserved.
-- =====================================================================

-- Save (create or update) a question with all translations and answers atomically.
-- Payload: {id?, category_id, difficulty, multiple_correct, points, image_path, origin, source_id,
--           source_reference, last_verified_at, is_free, status,
--           translations: {mk: {prompt, explanation}, sq: {...}, en: {...}},
--           answers: [{id?, is_correct, text: {mk, sq, en}}]}
create or replace function public.admin_save_question(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  qid uuid := nullif(p ->> 'id', '')::uuid;
  old_q public.questions;
  loc text;
  tr jsonb;
  ans jsonb;
  aid uuid;
  pos int := 0;
  n_answers int := jsonb_array_length(coalesce(p -> 'answers', '[]'::jsonb));
  n_correct int;
  want_status public.content_status := coalesce(nullif(p ->> 'status', ''), 'draft')::public.content_status;
  new_review public.review_status;
  is_reviewer boolean := public.has_role('reviewer');
  complete boolean;
  keep_ids uuid[];
begin
  if not public.has_role('editor') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if n_answers < 2 or n_answers > 8 then raise exception 'invalid_answers' using errcode = 'P0001'; end if;
  select count(*) into n_correct from jsonb_array_elements(p -> 'answers') a where (a ->> 'is_correct')::boolean;
  if n_correct = 0 then raise exception 'no_correct_answer' using errcode = 'P0001'; end if;
  if n_correct > 1 and not coalesce((p ->> 'multiple_correct')::boolean, false) then
    raise exception 'single_answer_has_multiple_correct' using errcode = 'P0001';
  end if;
  if coalesce(nullif(trim(p -> 'translations' -> 'mk' ->> 'prompt'), ''), '') = '' then
    raise exception 'mk_prompt_required' using errcode = 'P0001';
  end if;
  if p ->> 'origin' in ('official_published', 'licensed') and coalesce(trim(p ->> 'source_reference'), '') = '' then
    raise exception 'source_reference_required' using errcode = 'P0001';
  end if;

  -- all three languages complete?
  complete := true;
  foreach loc in array array['mk','sq','en'] loop
    if coalesce(trim(p -> 'translations' -> loc ->> 'prompt'), '') = '' then complete := false; end if;
    for ans in select * from jsonb_array_elements(p -> 'answers') loop
      if coalesce(trim(ans -> 'text' ->> loc), '') = '' then complete := false; end if;
    end loop;
  end loop;
  if want_status = 'published' and not complete then raise exception 'translations_incomplete' using errcode = 'P0001'; end if;

  if qid is not null then
    select * into old_q from public.questions where id = qid for update;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
    -- Content edits by non-reviewers send approved content back to review (and unpublish it).
    new_review := old_q.review_status;
    if old_q.review_status = 'approved' and not is_reviewer then new_review := 'in_review'; end if;
    if old_q.review_status = 'changes_requested' then new_review := 'in_review'; end if;
  else
    new_review := 'draft';
  end if;
  if want_status = 'published' and new_review <> 'approved' then
    -- an approved question edited by a non-reviewer is unpublished until it is approved again
    if old_q.review_status = 'approved' then want_status := 'draft';
    else raise exception 'publish_requires_approval' using errcode = 'P0001'; end if;
  end if;

  if qid is null then
    insert into public.questions (category_id, difficulty, multiple_correct, points, image_path, origin, source_id,
      source_reference, last_verified_at, is_free, status, review_status, created_by)
    values ((p ->> 'category_id')::uuid, coalesce((p ->> 'difficulty')::smallint, 2), coalesce((p ->> 'multiple_correct')::boolean, false),
      coalesce((p ->> 'points')::smallint, 1), nullif(p ->> 'image_path', ''), coalesce(nullif(p ->> 'origin', ''), 'original')::public.content_origin,
      nullif(p ->> 'source_id', '')::uuid, nullif(trim(p ->> 'source_reference'), ''), nullif(p ->> 'last_verified_at', '')::date,
      coalesce((p ->> 'is_free')::boolean, false), want_status, new_review, auth.uid())
    returning id into qid;
  else
    update public.questions set
      category_id = (p ->> 'category_id')::uuid,
      difficulty = coalesce((p ->> 'difficulty')::smallint, 2),
      multiple_correct = coalesce((p ->> 'multiple_correct')::boolean, false),
      points = coalesce((p ->> 'points')::smallint, 1),
      image_path = nullif(p ->> 'image_path', ''),
      origin = coalesce(nullif(p ->> 'origin', ''), 'original')::public.content_origin,
      source_id = nullif(p ->> 'source_id', '')::uuid,
      source_reference = nullif(trim(p ->> 'source_reference'), ''),
      last_verified_at = nullif(p ->> 'last_verified_at', '')::date,
      is_free = coalesce((p ->> 'is_free')::boolean, false),
      status = want_status,
      review_status = new_review
    where id = qid;
  end if;

  -- translations
  delete from public.question_translations where question_id = qid;
  foreach loc in array array['mk','sq','en'] loop
    tr := p -> 'translations' -> loc;
    if coalesce(trim(tr ->> 'prompt'), '') <> '' then
      insert into public.question_translations (question_id, locale, prompt, explanation)
      values (qid, loc, trim(tr ->> 'prompt'), coalesce(trim(tr ->> 'explanation'), ''));
    end if;
  end loop;

  -- answers: keep ids that are re-submitted (history references them), delete the rest
  select coalesce(array_agg((a ->> 'id')::uuid), '{}') into keep_ids
    from jsonb_array_elements(p -> 'answers') a where coalesce(a ->> 'id', '') <> '';
  delete from public.answers where question_id = qid and not (id = any (keep_ids));
  update public.answers set position = position + 100 where question_id = qid;
  for ans in select * from jsonb_array_elements(p -> 'answers') loop
    pos := pos + 1;
    aid := nullif(ans ->> 'id', '')::uuid;
    if aid is not null and exists (select 1 from public.answers where id = aid and question_id = qid) then
      update public.answers set position = pos, is_correct = coalesce((ans ->> 'is_correct')::boolean, false) where id = aid;
    else
      insert into public.answers (question_id, position, is_correct) values (qid, pos, coalesce((ans ->> 'is_correct')::boolean, false))
      returning id into aid;
    end if;
    delete from public.answer_translations where answer_id = aid;
    foreach loc in array array['mk','sq','en'] loop
      if coalesce(trim(ans -> 'text' ->> loc), '') <> '' then
        insert into public.answer_translations (answer_id, locale, text) values (aid, loc, trim(ans -> 'text' ->> loc));
      end if;
    end loop;
  end loop;
  return qid;
end $$;

-- Reviewer decision on a question (approve / request changes / back to in_review) with an optional note.
create or replace function public.admin_review_question(p_question uuid, p_status public.review_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare cur public.questions;
begin
  if p_status in ('approved', 'changes_requested') and not public.has_role('reviewer') then
    raise exception 'only_reviewers_can_approve' using errcode = '42501';
  end if;
  if not public.has_role('editor') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into cur from public.questions where id = p_question for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'approved' and (select count(distinct locale) from public.question_translations where question_id = p_question) < 3 then
    raise exception 'translations_incomplete' using errcode = 'P0001';
  end if;
  update public.questions
     set review_status = p_status,
         status = case when p_status <> 'approved' and status = 'published' then 'draft' else status end,
         last_verified_at = case when p_status = 'approved' then current_date else last_verified_at end
   where id = p_question;
  if p_note is not null and trim(p_note) <> '' then
    if cur.review_status = p_status then
      insert into public.question_reviews (question_id, reviewer_id, from_status, to_status, note)
      values (p_question, auth.uid(), cur.review_status, p_status, left(p_note, 2000));
    else
      update public.question_reviews set note = left(p_note, 2000)
       where id = (select id from public.question_reviews where question_id = p_question order by created_at desc limit 1);
    end if;
  end if;
end $$;

-- Save an intersection scenario with translations.
-- Payload: {id?, slug, scene, correct_order, difficulty, sort_order, status, review_status, source_reference, last_verified_at, is_free,
--           translations: {mk: {title, prompt, explanation, rule_reference}, ...}}
create or replace function public.admin_save_intersection(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  sid uuid := nullif(p ->> 'id', '')::uuid;
  loc text;
  tr jsonb;
  want_review public.review_status := coalesce(nullif(p ->> 'review_status', ''), 'draft')::public.review_status;
  want_status public.content_status := coalesce(nullif(p ->> 'status', ''), 'draft')::public.content_status;
begin
  if not public.has_role('editor') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p -> 'scene') <> 'object' or jsonb_typeof(p -> 'scene' -> 'vehicles') <> 'array' then
    raise exception 'invalid_scene' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p -> 'correct_order') <> 'array' or jsonb_array_length(p -> 'correct_order') = 0 then
    raise exception 'invalid_order' using errcode = 'P0001';
  end if;
  if want_status = 'published' and want_review <> 'approved' then raise exception 'publish_requires_approval' using errcode = 'P0001'; end if;
  if sid is null then
    insert into public.intersection_scenarios (slug, scene, correct_order, difficulty, sort_order, status, review_status, source_reference, last_verified_at, is_free)
    values (p ->> 'slug', p -> 'scene', p -> 'correct_order', coalesce((p ->> 'difficulty')::smallint, 1), coalesce((p ->> 'sort_order')::int, 0),
      want_status, want_review, nullif(trim(p ->> 'source_reference'), ''), nullif(p ->> 'last_verified_at', '')::date, coalesce((p ->> 'is_free')::boolean, false))
    returning id into sid;
  else
    update public.intersection_scenarios set slug = p ->> 'slug', scene = p -> 'scene', correct_order = p -> 'correct_order',
      difficulty = coalesce((p ->> 'difficulty')::smallint, 1), sort_order = coalesce((p ->> 'sort_order')::int, 0),
      status = want_status, review_status = want_review, source_reference = nullif(trim(p ->> 'source_reference'), ''),
      last_verified_at = nullif(p ->> 'last_verified_at', '')::date, is_free = coalesce((p ->> 'is_free')::boolean, false)
    where id = sid;
    if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  delete from public.intersection_translations where scenario_id = sid;
  foreach loc in array array['mk','sq','en'] loop
    tr := p -> 'translations' -> loc;
    if coalesce(trim(tr ->> 'title'), '') <> '' then
      insert into public.intersection_translations (scenario_id, locale, title, prompt, explanation, rule_reference)
      values (sid, loc, trim(tr ->> 'title'), coalesce(trim(tr ->> 'prompt'), ''), coalesce(trim(tr ->> 'explanation'), ''), coalesce(trim(tr ->> 'rule_reference'), ''));
    end if;
  end loop;
  return sid;
end $$;

create or replace function public.admin_activate_exam_config(p_config uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.exam_configs set is_active = false where is_active and id <> p_config;
  update public.exam_configs set is_active = true where id = p_config;
end $$;

-- Aggregate analytics for the admin dashboard. Revenue figures only for admins.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  is_admin boolean := public.has_role('admin');
  res jsonb;
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'students', (select count(*) from public.profiles where role = 'student'),
    'students_new_7d', (select count(*) from public.profiles where role = 'student' and created_at > now() - interval '7 days'),
    'active_7d', (select count(distinct user_id) from public.daily_activity where day > current_date - 7),
    'premium_active', (select count(distinct user_id) from public.subscriptions where status = 'active' and starts_at <= now() and ends_at > now()),
    'answers_7d', (select coalesce(sum(answered), 0) from public.daily_activity where day > current_date - 7),
    'exams_30d', (select count(*) from public.exam_sessions where status <> 'in_progress' and started_at > now() - interval '30 days'),
    'exam_pass_rate_30d', (select round(100.0 * avg(case when passed then 1 else 0 end), 1) from public.exam_sessions where status <> 'in_progress' and started_at > now() - interval '30 days'),
    'revenue_30d', case when is_admin then (select coalesce(sum(amount_mkd), 0) from public.payments where status = 'paid' and paid_at > now() - interval '30 days') end,
    'payments_pending', case when is_admin then (select count(*) from public.payments where status = 'pending') end,
    'reports_open', (select count(*) from public.user_reports where status = 'open'),
    'contact_open', (select count(*) from public.contact_messages where not handled),
    'questions', (select jsonb_object_agg(s, n) from (select status::text s, count(*) n from public.questions group by status) x),
    'review_queue', (select count(*) from public.questions where review_status = 'in_review'),
    'dev_seed_published', (select count(*) from public.questions where is_dev_seed and status = 'published'),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'answers', coalesce(a.n, 0), 'signups', coalesce(s.n, 0)) order by d), '[]'::jsonb)
                from generate_series(current_date - 29, current_date, interval '1 day') d
                left join (select day, sum(answered) n from public.daily_activity group by day) a on a.day = d::date
                left join (select (created_at at time zone 'Europe/Skopje')::date as day, count(*) n from public.profiles where role = 'student' group by 1) s on s.day = d::date),
    'weakest_categories', (select coalesce(jsonb_agg(x order by x.accuracy), '[]'::jsonb) from (
                select c.slug, c.name ->> 'en' as name, sum(sp.answered) answered, round(100.0 * sum(sp.correct) / nullif(sum(sp.answered), 0), 1) accuracy
                  from public.student_progress sp join public.categories c on c.id = sp.category_id
                 group by c.id having sum(sp.answered) > 0) x)
  ) into res;
  return res;
end $$;

-- Student directory for admins (email is personal data → admin only).
create or replace function public.admin_list_students(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, full_name text, role public.app_role, locale text, is_disabled boolean, created_at timestamptz,
               premium_until timestamptz, answered bigint, last_active date, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role('admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return query
  with f as (
    select p.* from public.profiles p
     where p_search is null or p_search = '' or p.email ilike '%' || p_search || '%' or p.full_name ilike '%' || p_search || '%'
  )
  select f.id, f.email, f.full_name, f.role, f.locale, f.is_disabled, f.created_at,
         public.premium_until(f.id),
         (select coalesce(sum(d.answered), 0) from public.daily_activity d where d.user_id = f.id),
         (select max(d.day) from public.daily_activity d where d.user_id = f.id),
         count(*) over ()
    from f order by f.created_at desc limit least(p_limit, 200) offset greatest(p_offset, 0);
end $$;

-- Content items with missing translations.
create or replace function public.admin_translation_gaps()
returns table (kind text, id uuid, label text, missing text[])
language sql stable security definer set search_path = '' as $$
  select 'question', q.id,
         coalesce((select prompt from public.question_translations t where t.question_id = q.id and t.locale = 'mk'),
                  (select prompt from public.question_translations t where t.question_id = q.id limit 1), q.id::text),
         array(select l from unnest(array['mk','sq','en']) l
               where not exists (select 1 from public.question_translations t where t.question_id = q.id and t.locale = l)
                  or exists (select 1 from public.answers a where a.question_id = q.id
                             and not exists (select 1 from public.answer_translations at where at.answer_id = a.id and at.locale = l)))
    from public.questions q
   where public.is_staff() and q.status <> 'archived'
     and exists (select 1 from unnest(array['mk','sq','en']) l
               where not exists (select 1 from public.question_translations t where t.question_id = q.id and t.locale = l)
                  or exists (select 1 from public.answers a where a.question_id = q.id
                             and not exists (select 1 from public.answer_translations at where at.answer_id = a.id and at.locale = l)))
  union all
  select 'category', c.id, c.slug, array(select l from unnest(array['mk','sq','en']) l where coalesce(c.name ->> l, '') = '')
    from public.categories c
   where public.is_staff() and exists (select 1 from unnest(array['mk','sq','en']) l where coalesce(c.name ->> l, '') = '')
  union all
  select 'intersection', s.id, s.slug,
         array(select l from unnest(array['mk','sq','en']) l where not exists (select 1 from public.intersection_translations t where t.scenario_id = s.id and t.locale = l))
    from public.intersection_scenarios s
   where public.is_staff() and s.status <> 'archived'
     and exists (select 1 from unnest(array['mk','sq','en']) l where not exists (select 1 from public.intersection_translations t where t.scenario_id = s.id and t.locale = l))
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_save_question(jsonb)', 'admin_review_question(uuid, public.review_status, text)', 'admin_save_intersection(jsonb)',
    'admin_activate_exam_config(uuid)', 'admin_stats()', 'admin_list_students(text, int, int)', 'admin_translation_gaps()']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;


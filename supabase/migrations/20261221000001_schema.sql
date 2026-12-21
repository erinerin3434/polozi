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

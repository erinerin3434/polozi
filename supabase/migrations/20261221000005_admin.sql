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

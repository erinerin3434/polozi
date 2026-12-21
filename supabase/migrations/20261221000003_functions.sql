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

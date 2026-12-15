-- Quiz editor upgrades: optional time limits, server-issued attempt starts, question deletion. No destructive changes.
BEGIN;

-- 1) Optional per-quiz time limit (minutes).
ALTER TABLE public.zoe_quizzes ADD COLUMN IF NOT EXISTS time_limit_minutes integer;
ALTER TABLE public.zoe_quizzes DROP CONSTRAINT IF EXISTS zoe_quizzes_time_limit_check;
ALTER TABLE public.zoe_quizzes ADD CONSTRAINT zoe_quizzes_time_limit_check CHECK (time_limit_minutes IS NULL OR time_limit_minutes > 0);

-- 2) Attempt timing columns; allow zero-score open attempts.
ALTER TABLE public.zoe_attempts ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE public.zoe_attempts ADD COLUMN IF NOT EXISTS submitted_at timestamptz;
ALTER TABLE public.zoe_attempts DROP CONSTRAINT IF EXISTS zoe_attempts_total_check;
ALTER TABLE public.zoe_attempts ADD CONSTRAINT zoe_attempts_total_check CHECK (total >= 0);
ALTER TABLE public.zoe_attempts ALTER COLUMN total SET DEFAULT 0;
ALTER TABLE public.zoe_attempts ALTER COLUMN correct SET DEFAULT 0;
ALTER TABLE public.zoe_attempts ALTER COLUMN incorrect SET DEFAULT 0;
ALTER TABLE public.zoe_attempts ALTER COLUMN percentage SET DEFAULT 0;
-- Every attempt that exists today was created at submission time.
UPDATE public.zoe_attempts SET started_at = COALESCE(started_at, created_at), submitted_at = created_at WHERE submitted_at IS NULL;

-- 3) Start (or resume) an attempt: server-issued clock for timed quizzes.
CREATE OR REPLACE FUNCTION public.zoe_start_attempt(p_quiz uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_quiz record;
  v_limit integer;
  v_client uuid;
  v_started timestamptz;
BEGIN
  IF v_user IS NULL OR NOT public.zoe_is_active() THEN RAISE EXCEPTION 'Active student account required'; END IF;
  SELECT * INTO v_quiz FROM public.zoe_quizzes WHERE id = p_quiz AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Published quiz not found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.zoe_questions WHERE quiz_id = p_quiz) THEN RAISE EXCEPTION 'This quiz has no questions'; END IF;
  v_limit := v_quiz.time_limit_minutes;
  IF v_limit IS NOT NULL THEN
    DELETE FROM public.zoe_attempts
    WHERE student_id = v_user AND quiz_id = p_quiz AND submitted_at IS NULL
      AND started_at IS NOT NULL
      AND started_at < now() - (v_limit * interval '1 minute') - interval '60 seconds';
  END IF;
  SELECT client_attempt_id, started_at INTO v_client, v_started
  FROM public.zoe_attempts
  WHERE student_id = v_user AND quiz_id = p_quiz AND submitted_at IS NULL
  ORDER BY started_at DESC NULLS LAST
  LIMIT 1;
  IF v_client IS NULL THEN
    INSERT INTO public.zoe_attempts(client_attempt_id, student_id, quiz_id, subject_id, topic_id, started_at)
    VALUES (gen_random_uuid(), v_user, p_quiz, v_quiz.subject_id, v_quiz.topic_id, now())
    RETURNING client_attempt_id, started_at INTO v_client, v_started;
  ELSIF v_started IS NULL THEN
    UPDATE public.zoe_attempts SET started_at = now() WHERE student_id = v_user AND client_attempt_id = v_client;
    v_started := now();
  END IF;
  RETURN jsonb_build_object('client_attempt_id', v_client, 'started_at', v_started, 'server_now', now(), 'time_limit_minutes', v_limit);
END; $$;

-- 4) Delete a question (options cascade with it).
CREATE OR REPLACE FUNCTION public.zoe_delete_question(p_question uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NOT public.zoe_has_role(ARRAY['content_manager','super_admin']) THEN RAISE EXCEPTION 'Content permission required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.zoe_questions WHERE id = p_question) THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.zoe_responses WHERE question_id = p_question) THEN
    RAISE EXCEPTION 'Questions with assessment history cannot be deleted; archive the quiz instead';
  END IF;
  DELETE FROM public.zoe_questions WHERE id = p_question;
END; $$;

-- 5) Submission with timing enforcement (signature unchanged).
DROP FUNCTION IF EXISTS public.zoe_submit_quiz(uuid, jsonb, uuid);
CREATE FUNCTION public.zoe_submit_quiz(p_quiz uuid, p_answers jsonb, p_client_attempt uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_attempt uuid;
  v_open record;
  v_reuse boolean := false;
  v_quiz record;
  v_question record;
  v_option uuid;
  v_correct uuid;
  v_correct_count integer := 0;
  v_total integer := 0;
  v_options jsonb;
  v_result jsonb;
  v_key text;
BEGIN
  IF v_user IS NULL OR NOT public.zoe_is_active() THEN RAISE EXCEPTION 'Active student account required'; END IF;
  IF p_client_attempt IS NULL OR coalesce(jsonb_typeof(p_answers), '') <> 'object' THEN RAISE EXCEPTION 'Invalid quiz submission'; END IF;
  SELECT * INTO v_quiz FROM public.zoe_quizzes WHERE id = p_quiz AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Published quiz not found'; END IF;
  SELECT * INTO v_open FROM public.zoe_attempts WHERE student_id = v_user AND client_attempt_id = p_client_attempt FOR UPDATE;
  IF FOUND THEN
    IF v_open.quiz_id <> p_quiz THEN RAISE EXCEPTION 'Attempt identifier already used for another quiz'; END IF;
    IF v_open.submitted_at IS NOT NULL THEN
      SELECT jsonb_build_object('attempt_id', a.id, 'total', a.total, 'correct', a.correct, 'incorrect', a.incorrect, 'percentage', a.percentage)
      INTO v_result FROM public.zoe_attempts a WHERE a.id = v_open.id;
      RETURN v_result;
    END IF;
    IF v_quiz.time_limit_minutes IS NOT NULL THEN
      IF v_open.started_at IS NULL THEN RAISE EXCEPTION 'Start the attempt before submitting'; END IF;
      IF now() > v_open.started_at + (v_quiz.time_limit_minutes * interval '1 minute') + interval '60 seconds' THEN
        RAISE EXCEPTION 'Time is up — this attempt was not recorded. Please start the quiz again.';
      END IF;
    END IF;
    v_attempt := v_open.id;
    v_reuse := true;
  ELSE
    IF v_quiz.time_limit_minutes IS NOT NULL THEN
      RAISE EXCEPTION 'Timed quizzes must be started before submission';
    END IF;
  END IF;
  FOR v_key IN SELECT jsonb_object_keys(p_answers) LOOP
    IF NOT EXISTS (SELECT 1 FROM public.zoe_questions WHERE id::text = v_key AND quiz_id = p_quiz) THEN
      RAISE EXCEPTION 'Invalid question in submission';
    END IF;
  END LOOP;
  SELECT count(*) INTO v_total FROM public.zoe_questions WHERE quiz_id = p_quiz;
  IF v_total = 0 THEN RAISE EXCEPTION 'This quiz has no questions'; END IF;
  FOR v_question IN SELECT * FROM public.zoe_questions WHERE quiz_id = p_quiz ORDER BY position LOOP
    SELECT id INTO v_correct FROM public.zoe_question_options WHERE question_id = v_question.id AND is_correct;
    IF v_correct IS NULL THEN RAISE EXCEPTION 'Quiz has an invalid question'; END IF;
    v_option := nullif(p_answers ->> v_question.id::text, '')::uuid;
    IF v_option IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.zoe_question_options WHERE id = v_option AND question_id = v_question.id) THEN
      RAISE EXCEPTION 'Invalid option for question';
    END IF;
    IF v_option = v_correct THEN v_correct_count := v_correct_count + 1; END IF;
  END LOOP;
  IF v_reuse THEN
    UPDATE public.zoe_attempts
    SET total = v_total, correct = v_correct_count, incorrect = v_total - v_correct_count,
        percentage = round(v_correct_count::numeric / v_total * 100), submitted_at = now()
    WHERE id = v_attempt;
  ELSE
    INSERT INTO public.zoe_attempts(client_attempt_id, student_id, quiz_id, subject_id, topic_id, total, correct, incorrect, percentage, started_at, submitted_at)
    VALUES (p_client_attempt, v_user, p_quiz, v_quiz.subject_id, v_quiz.topic_id, v_total, v_correct_count, v_total - v_correct_count,
            round(v_correct_count::numeric / v_total * 100), now(), now())
    RETURNING id INTO v_attempt;
  END IF;
  FOR v_question IN SELECT * FROM public.zoe_questions WHERE quiz_id = p_quiz ORDER BY position LOOP
    SELECT id INTO v_correct FROM public.zoe_question_options WHERE question_id = v_question.id AND is_correct;
    SELECT jsonb_agg(jsonb_build_object('id', id, 'label', label, 'text', text) ORDER BY position) INTO v_options
    FROM public.zoe_question_options WHERE question_id = v_question.id;
    v_option := nullif(p_answers ->> v_question.id::text, '')::uuid;
    INSERT INTO public.zoe_responses(attempt_id, question_id, selected_option_id, correct_option_id, is_correct, question_text, explanation, options_snapshot)
    VALUES (v_attempt, v_question.id, v_option, v_correct, coalesce(v_option = v_correct, false), v_question.text, v_question.explanation, coalesce(v_options, '[]'::jsonb));
  END LOOP;
  UPDATE public.zoe_profiles SET last_activity_at = now(), last_quiz_attempted_at = now() WHERE id = v_user;
  INSERT INTO public.zoe_activity(student_id, type, reference_id) VALUES (v_user, 'quiz_attempted', p_quiz);
  SELECT jsonb_build_object('attempt_id', a.id, 'total', a.total, 'correct', a.correct, 'incorrect', a.incorrect, 'percentage', a.percentage)
  INTO v_result FROM public.zoe_attempts a WHERE a.id = v_attempt;
  RETURN v_result;
END; $$;

-- 6) Open (unsubmitted) attempts stay out of history and analytics reads.
DROP POLICY IF EXISTS zoe_attempts_read ON public.zoe_attempts;
CREATE POLICY zoe_attempts_read ON public.zoe_attempts FOR SELECT TO authenticated
  USING (submitted_at IS NOT NULL AND (student_id = auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin'])));

-- 7) Execute grants for the new and rebuilt functions.
REVOKE EXECUTE ON FUNCTION public.zoe_start_attempt(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.zoe_delete_question(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.zoe_submit_quiz(uuid, jsonb, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.zoe_start_attempt(uuid), public.zoe_delete_question(uuid), public.zoe_submit_quiz(uuid, jsonb, uuid) TO authenticated;

COMMIT;

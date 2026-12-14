-- Zoe Learning Hub: non-destructive, namespaced schema. Safe to run once; no existing tables are dropped.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.zoe_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  student_id text NOT NULL DEFAULT ('ZOE-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))) UNIQUE,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin','content_manager','super_admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','deactivated')),
  target_score integer CHECK (target_score IN (240,260,280,300,320)),
  intended_course text,
  intended_institution text,
  onboarding_complete boolean NOT NULL DEFAULT false,
  avatar_url text,
  last_login_at timestamptz,
  last_lesson_opened_at timestamptz,
  last_lesson_completed_at timestamptz,
  last_quiz_attempted_at timestamptz,
  last_activity_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.zoe_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, name text NOT NULL, description text NOT NULL DEFAULT '', position integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.zoe_student_subjects (
  student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.zoe_subjects(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(student_id,subject_id)
);
CREATE TABLE IF NOT EXISTS public.zoe_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES public.zoe_subjects(id) ON DELETE RESTRICT,
  title text NOT NULL, slug text NOT NULL, position integer NOT NULL DEFAULT 0, archived boolean NOT NULL DEFAULT false, UNIQUE(subject_id,slug)
);
CREATE TABLE IF NOT EXISTS public.zoe_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES public.zoe_subjects(id) ON DELETE RESTRICT,
  topic_id uuid NOT NULL REFERENCES public.zoe_topics(id) ON DELETE RESTRICT, title text NOT NULL, slug text NOT NULL,
  introduction text NOT NULL DEFAULT '', objectives jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(objectives)='array'),
  content text NOT NULL DEFAULT '', summary text NOT NULL DEFAULT '', revision_notes jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(revision_notes)='array'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')), duration_minutes integer NOT NULL DEFAULT 15 CHECK (duration_minutes>0),
  position integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(topic_id,slug)
);
CREATE TABLE IF NOT EXISTS public.zoe_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lesson_id uuid NOT NULL REFERENCES public.zoe_lessons(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('video','pdf')), title text NOT NULL, url text NOT NULL, position integer NOT NULL DEFAULT 0,
  CHECK (url ~ '^https?://' OR url ~ '^storage://zoe-learning-resources/')
);
CREATE TABLE IF NOT EXISTS public.zoe_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES public.zoe_subjects(id) ON DELETE RESTRICT,
  topic_id uuid REFERENCES public.zoe_topics(id) ON DELETE SET NULL, lesson_id uuid REFERENCES public.zoe_lessons(id) ON DELETE SET NULL,
  title text NOT NULL, description text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.zoe_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quiz_id uuid NOT NULL REFERENCES public.zoe_quizzes(id) ON DELETE CASCADE,
  topic_id uuid REFERENCES public.zoe_topics(id) ON DELETE SET NULL, text text NOT NULL, explanation text NOT NULL DEFAULT '',
  difficulty text NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('easy','standard','challenging')), position integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.zoe_question_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), question_id uuid NOT NULL REFERENCES public.zoe_questions(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (label IN ('A','B','C','D')), text text NOT NULL, is_correct boolean NOT NULL DEFAULT false, position integer NOT NULL DEFAULT 0,
  UNIQUE(question_id,label), UNIQUE(question_id,position)
);
CREATE UNIQUE INDEX IF NOT EXISTS zoe_one_correct_option ON public.zoe_question_options(question_id) WHERE is_correct;
CREATE TABLE IF NOT EXISTS public.zoe_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), client_attempt_id uuid NOT NULL, student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES public.zoe_quizzes(id) ON DELETE RESTRICT, subject_id uuid NOT NULL REFERENCES public.zoe_subjects(id) ON DELETE RESTRICT,
  topic_id uuid REFERENCES public.zoe_topics(id) ON DELETE SET NULL, total integer NOT NULL CHECK (total>0), correct integer NOT NULL CHECK (correct>=0),
  incorrect integer NOT NULL CHECK (incorrect>=0), percentage integer NOT NULL CHECK (percentage BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(student_id,client_attempt_id), CHECK(total=correct+incorrect)
);
CREATE TABLE IF NOT EXISTS public.zoe_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), attempt_id uuid NOT NULL REFERENCES public.zoe_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.zoe_questions(id) ON DELETE RESTRICT, selected_option_id uuid REFERENCES public.zoe_question_options(id) ON DELETE RESTRICT,
  correct_option_id uuid NOT NULL REFERENCES public.zoe_question_options(id) ON DELETE RESTRICT, is_correct boolean NOT NULL,
  question_text text NOT NULL, explanation text NOT NULL DEFAULT '', options_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE(attempt_id,question_id)
);
CREATE TABLE IF NOT EXISTS public.zoe_lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.zoe_lessons(id) ON DELETE RESTRICT, status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed')),
  opened_at timestamptz, completed_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(student_id,lesson_id)
);
CREATE TABLE IF NOT EXISTS public.zoe_live_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, description text NOT NULL DEFAULT '', subject_id uuid REFERENCES public.zoe_subjects(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, meeting_url text NOT NULL CHECK (meeting_url ~ '^https?://'),
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','ongoing','completed','cancelled')), audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all','selected')),
  created_by uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE RESTRICT, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(ends_at>starts_at)
);
CREATE TABLE IF NOT EXISTS public.zoe_class_participants (class_id uuid NOT NULL REFERENCES public.zoe_live_classes(id) ON DELETE CASCADE, student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE, PRIMARY KEY(class_id,student_id));
CREATE TABLE IF NOT EXISTS public.zoe_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sender_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE RESTRICT,
  title text NOT NULL, message text NOT NULL, audience text NOT NULL CHECK (audience IN ('all','selected','individual')), destination text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.zoe_message_recipients (message_id uuid NOT NULL REFERENCES public.zoe_messages(id) ON DELETE CASCADE, student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE, PRIMARY KEY(message_id,student_id));
CREATE TABLE IF NOT EXISTS public.zoe_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE,
  title text NOT NULL, message text NOT NULL, destination text, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.zoe_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES public.zoe_profiles(id) ON DELETE CASCADE,
  type text NOT NULL, reference_id uuid, metadata jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.zoe_settings (key text PRIMARY KEY, value jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now());

CREATE INDEX IF NOT EXISTS zoe_lesson_subject ON public.zoe_lessons(subject_id,status,position);
CREATE INDEX IF NOT EXISTS zoe_progress_student ON public.zoe_lesson_progress(student_id,status);
CREATE INDEX IF NOT EXISTS zoe_attempt_student ON public.zoe_attempts(student_id,created_at DESC);
CREATE INDEX IF NOT EXISTS zoe_activity_student ON public.zoe_activity(student_id,created_at DESC);
CREATE INDEX IF NOT EXISTS zoe_notifications_student ON public.zoe_notifications(student_id,read_at,created_at DESC);

CREATE OR REPLACE FUNCTION public.zoe_has_role(p_roles text[]) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.zoe_profiles WHERE id=auth.uid() AND status='active' AND role=ANY(p_roles));
$$;
CREATE OR REPLACE FUNCTION public.zoe_is_active() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.zoe_profiles WHERE id=auth.uid() AND status='active');
$$;
CREATE OR REPLACE FUNCTION public.zoe_handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  INSERT INTO public.zoe_profiles(id,email,full_name) VALUES (NEW.id,coalesce(NEW.email,''),left(coalesce(NEW.raw_user_meta_data->>'full_name',''),100)) ON CONFLICT(id) DO NOTHING;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS zoe_on_auth_user_created ON auth.users;
CREATE TRIGGER zoe_on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.zoe_handle_new_user();

ALTER TABLE public.zoe_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_student_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_live_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_class_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_message_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoe_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS zoe_profiles_read ON public.zoe_profiles;
CREATE POLICY zoe_profiles_read ON public.zoe_profiles FOR SELECT TO authenticated USING (id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_profiles_update ON public.zoe_profiles;
CREATE POLICY zoe_profiles_update ON public.zoe_profiles FOR UPDATE TO authenticated USING (id=auth.uid() AND public.zoe_is_active()) WITH CHECK (id=auth.uid() AND public.zoe_is_active());
DROP POLICY IF EXISTS zoe_subjects_read ON public.zoe_subjects;
CREATE POLICY zoe_subjects_read ON public.zoe_subjects FOR SELECT TO anon,authenticated USING (true);
DROP POLICY IF EXISTS zoe_subjects_manage ON public.zoe_subjects;
CREATE POLICY zoe_subjects_manage ON public.zoe_subjects FOR ALL TO authenticated USING (public.zoe_has_role(ARRAY['content_manager','super_admin'])) WITH CHECK (public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_selections_read ON public.zoe_student_subjects;
CREATE POLICY zoe_selections_read ON public.zoe_student_subjects FOR SELECT TO authenticated USING (student_id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_topics_read ON public.zoe_topics;
CREATE POLICY zoe_topics_read ON public.zoe_topics FOR SELECT TO anon,authenticated USING (NOT archived OR public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_topics_manage ON public.zoe_topics;
CREATE POLICY zoe_topics_manage ON public.zoe_topics FOR ALL TO authenticated USING (public.zoe_has_role(ARRAY['content_manager','super_admin'])) WITH CHECK (public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_lessons_read ON public.zoe_lessons;
CREATE POLICY zoe_lessons_read ON public.zoe_lessons FOR SELECT TO anon,authenticated USING (status='published' OR public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_lessons_manage ON public.zoe_lessons;
CREATE POLICY zoe_lessons_manage ON public.zoe_lessons FOR ALL TO authenticated USING (public.zoe_has_role(ARRAY['content_manager','super_admin'])) WITH CHECK (public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_resources_read ON public.zoe_resources;
CREATE POLICY zoe_resources_read ON public.zoe_resources FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.zoe_lessons l WHERE l.id=lesson_id AND l.status='published') OR public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_resources_manage ON public.zoe_resources;
CREATE POLICY zoe_resources_manage ON public.zoe_resources FOR ALL TO authenticated USING (public.zoe_has_role(ARRAY['content_manager','super_admin'])) WITH CHECK (public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_quizzes_read ON public.zoe_quizzes;
CREATE POLICY zoe_quizzes_read ON public.zoe_quizzes FOR SELECT TO authenticated USING (status='published' OR public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_quizzes_manage ON public.zoe_quizzes;
CREATE POLICY zoe_quizzes_manage ON public.zoe_quizzes FOR ALL TO authenticated USING (public.zoe_has_role(ARRAY['content_manager','super_admin'])) WITH CHECK (public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_questions_read ON public.zoe_questions;
CREATE POLICY zoe_questions_read ON public.zoe_questions FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.zoe_quizzes q WHERE q.id=quiz_id AND q.status='published') OR public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_options_read ON public.zoe_question_options;
CREATE POLICY zoe_options_read ON public.zoe_question_options FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.zoe_questions x JOIN public.zoe_quizzes q ON q.id=x.quiz_id WHERE x.id=question_id AND q.status='published') OR public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_attempts_read ON public.zoe_attempts;
CREATE POLICY zoe_attempts_read ON public.zoe_attempts FOR SELECT TO authenticated USING (student_id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_responses_read ON public.zoe_responses;
CREATE POLICY zoe_responses_read ON public.zoe_responses FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.zoe_attempts a WHERE a.id=attempt_id AND a.student_id=auth.uid()) OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_progress_read ON public.zoe_lesson_progress;
CREATE POLICY zoe_progress_read ON public.zoe_lesson_progress FOR SELECT TO authenticated USING (student_id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_classes_read ON public.zoe_live_classes;
CREATE POLICY zoe_classes_read ON public.zoe_live_classes FOR SELECT TO authenticated USING (public.zoe_has_role(ARRAY['admin','super_admin']) OR (public.zoe_is_active() AND (audience='all' OR EXISTS(SELECT 1 FROM public.zoe_class_participants p WHERE p.class_id=id AND p.student_id=auth.uid()))));
DROP POLICY IF EXISTS zoe_participants_read ON public.zoe_class_participants;
CREATE POLICY zoe_participants_read ON public.zoe_class_participants FOR SELECT TO authenticated USING (student_id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_messages_read ON public.zoe_messages;
CREATE POLICY zoe_messages_read ON public.zoe_messages FOR SELECT TO authenticated USING (public.zoe_has_role(ARRAY['admin','super_admin']) OR EXISTS(SELECT 1 FROM public.zoe_message_recipients r WHERE r.message_id=id AND r.student_id=auth.uid()));
DROP POLICY IF EXISTS zoe_recipients_read ON public.zoe_message_recipients;
CREATE POLICY zoe_recipients_read ON public.zoe_message_recipients FOR SELECT TO authenticated USING (student_id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_notifications_read ON public.zoe_notifications;
CREATE POLICY zoe_notifications_read ON public.zoe_notifications FOR SELECT TO authenticated USING (student_id=auth.uid());
DROP POLICY IF EXISTS zoe_notifications_update ON public.zoe_notifications;
CREATE POLICY zoe_notifications_update ON public.zoe_notifications FOR UPDATE TO authenticated USING (student_id=auth.uid()) WITH CHECK (student_id=auth.uid());
DROP POLICY IF EXISTS zoe_activity_read ON public.zoe_activity;
CREATE POLICY zoe_activity_read ON public.zoe_activity FOR SELECT TO authenticated USING (student_id=auth.uid() OR public.zoe_has_role(ARRAY['admin','super_admin']));
DROP POLICY IF EXISTS zoe_settings_read ON public.zoe_settings;
CREATE POLICY zoe_settings_read ON public.zoe_settings FOR SELECT TO authenticated USING (public.zoe_has_role(ARRAY['super_admin']));
DROP POLICY IF EXISTS zoe_settings_manage ON public.zoe_settings;
CREATE POLICY zoe_settings_manage ON public.zoe_settings FOR ALL TO authenticated USING (public.zoe_has_role(ARRAY['super_admin'])) WITH CHECK (public.zoe_has_role(ARRAY['super_admin']));

GRANT USAGE ON SCHEMA public TO anon,authenticated;
GRANT SELECT ON public.zoe_subjects,public.zoe_topics,public.zoe_lessons TO anon;
GRANT SELECT ON public.zoe_profiles,public.zoe_subjects,public.zoe_student_subjects,public.zoe_topics,public.zoe_lessons,public.zoe_resources,public.zoe_quizzes,public.zoe_attempts,public.zoe_responses,public.zoe_lesson_progress,public.zoe_live_classes,public.zoe_class_participants,public.zoe_messages,public.zoe_message_recipients,public.zoe_notifications,public.zoe_activity,public.zoe_settings TO authenticated;
GRANT UPDATE(full_name,intended_course,intended_institution,avatar_url) ON public.zoe_profiles TO authenticated;
GRANT UPDATE(read_at) ON public.zoe_notifications TO authenticated;
GRANT SELECT(id,quiz_id,topic_id,text,difficulty,position) ON public.zoe_questions TO authenticated;
GRANT SELECT(id,question_id,label,text,position) ON public.zoe_question_options TO authenticated;
GRANT INSERT,UPDATE,DELETE ON public.zoe_subjects,public.zoe_topics,public.zoe_lessons,public.zoe_resources,public.zoe_quizzes TO authenticated;
GRANT INSERT,UPDATE,DELETE ON public.zoe_settings TO authenticated;
GRANT EXECUTE ON FUNCTION public.zoe_has_role(text[]),public.zoe_is_active() TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.zoe_complete_onboarding(p_name text,p_target integer,p_course text,p_institution text,p_subjects text[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_user uuid:=auth.uid(); v_slug text; v_count integer;
BEGIN
  IF v_user IS NULL OR NOT public.zoe_is_active() THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF length(trim(p_name))<2 OR length(p_name)>100 THEN RAISE EXCEPTION 'Enter a valid full name'; END IF;
  IF p_target IS NULL OR p_target NOT IN (240,260,280,300,320) THEN RAISE EXCEPTION 'Choose a valid target score'; END IF;
  IF cardinality(p_subjects)<>4 OR (SELECT count(DISTINCT x) FROM unnest(p_subjects) x)<>4 OR NOT ('english'=ANY(p_subjects)) THEN RAISE EXCEPTION 'Choose English and three distinct additional subjects'; END IF;
  SELECT count(*) INTO v_count FROM public.zoe_subjects WHERE slug=ANY(p_subjects);
  IF v_count<>4 THEN RAISE EXCEPTION 'Invalid subject selection'; END IF;
  UPDATE public.zoe_profiles SET full_name=trim(p_name),target_score=p_target,intended_course=nullif(trim(p_course),''),intended_institution=nullif(trim(p_institution),''),onboarding_complete=true,updated_at=now() WHERE id=v_user;
  DELETE FROM public.zoe_student_subjects WHERE student_id=v_user;
  FOREACH v_slug IN ARRAY p_subjects LOOP INSERT INTO public.zoe_student_subjects(student_id,subject_id) SELECT v_user,id FROM public.zoe_subjects WHERE slug=v_slug ON CONFLICT DO NOTHING; END LOOP;
  INSERT INTO public.zoe_activity(student_id,type) VALUES(v_user,'onboarding');
END; $$;
CREATE OR REPLACE FUNCTION public.zoe_record_login() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF; UPDATE public.zoe_profiles SET last_login_at=now(),last_activity_at=now() WHERE id=auth.uid() AND (last_login_at IS NULL OR last_login_at<now()-interval '15 minutes'); END; $$;
CREATE OR REPLACE FUNCTION public.zoe_set_lesson_progress(p_lesson uuid,p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_user uuid:=auth.uid(); v_old text;
BEGIN
  IF v_user IS NULL OR NOT public.zoe_is_active() THEN RAISE EXCEPTION 'Active student account required'; END IF;
  IF p_status NOT IN ('in_progress','completed') THEN RAISE EXCEPTION 'Invalid lesson status'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.zoe_lessons WHERE id=p_lesson AND status='published') THEN RAISE EXCEPTION 'Published lesson not found'; END IF;
  SELECT status INTO v_old FROM public.zoe_lesson_progress WHERE student_id=v_user AND lesson_id=p_lesson;
  INSERT INTO public.zoe_lesson_progress(student_id,lesson_id,status,opened_at,completed_at) VALUES(v_user,p_lesson,p_status,now(),CASE WHEN p_status='completed' THEN now() END)
  ON CONFLICT(student_id,lesson_id) DO UPDATE SET status=CASE WHEN zoe_lesson_progress.status='completed' THEN 'completed' ELSE excluded.status END,opened_at=coalesce(zoe_lesson_progress.opened_at,now()),completed_at=coalesce(zoe_lesson_progress.completed_at,excluded.completed_at),updated_at=now();
  UPDATE public.zoe_profiles SET last_activity_at=now(),last_lesson_opened_at=now(),last_lesson_completed_at=CASE WHEN p_status='completed' THEN now() ELSE last_lesson_completed_at END WHERE id=v_user;
  IF v_old IS DISTINCT FROM p_status THEN INSERT INTO public.zoe_activity(student_id,type,reference_id) VALUES(v_user,CASE WHEN p_status='completed' THEN 'lesson_completed' ELSE 'lesson_opened' END,p_lesson); END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.zoe_submit_quiz(p_quiz uuid,p_answers jsonb,p_client_attempt uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_user uuid:=auth.uid(); v_attempt uuid; v_quiz record; v_question record; v_option uuid; v_correct uuid; v_correct_count integer:=0; v_total integer:=0; v_options jsonb; v_explanation text; v_result jsonb; v_key text;
BEGIN
  IF v_user IS NULL OR NOT public.zoe_is_active() THEN RAISE EXCEPTION 'Active student account required'; END IF;
  IF p_client_attempt IS NULL OR coalesce(jsonb_typeof(p_answers),'')<>'object' THEN RAISE EXCEPTION 'Invalid quiz submission'; END IF;
  SELECT * INTO v_quiz FROM public.zoe_quizzes WHERE id=p_quiz AND status='published'; IF NOT FOUND THEN RAISE EXCEPTION 'Published quiz not found'; END IF;
  SELECT id INTO v_attempt FROM public.zoe_attempts WHERE student_id=v_user AND client_attempt_id=p_client_attempt;
  IF FOUND THEN IF NOT EXISTS(SELECT 1 FROM public.zoe_attempts WHERE id=v_attempt AND quiz_id=p_quiz) THEN RAISE EXCEPTION 'Attempt identifier already used for another quiz'; END IF; SELECT jsonb_build_object('attempt_id',v_attempt,'total',total,'correct',correct,'incorrect',incorrect,'percentage',percentage) INTO v_result FROM public.zoe_attempts WHERE id=v_attempt; RETURN v_result; END IF;
  FOR v_key IN SELECT jsonb_object_keys(p_answers) LOOP IF NOT EXISTS(SELECT 1 FROM public.zoe_questions WHERE id::text=v_key AND quiz_id=p_quiz) THEN RAISE EXCEPTION 'Invalid question in submission'; END IF; END LOOP;
  SELECT count(*) INTO v_total FROM public.zoe_questions WHERE quiz_id=p_quiz; IF v_total=0 THEN RAISE EXCEPTION 'This quiz has no questions'; END IF;
  FOR v_question IN SELECT * FROM public.zoe_questions WHERE quiz_id=p_quiz ORDER BY position LOOP
    SELECT id INTO v_correct FROM public.zoe_question_options WHERE question_id=v_question.id AND is_correct;
    IF v_correct IS NULL THEN RAISE EXCEPTION 'Quiz has an invalid question'; END IF;
    v_option:=nullif(p_answers->>v_question.id::text,'')::uuid;
    IF v_option IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.zoe_question_options WHERE id=v_option AND question_id=v_question.id) THEN RAISE EXCEPTION 'Invalid option for question'; END IF;
    IF v_option=v_correct THEN v_correct_count:=v_correct_count+1; END IF;
  END LOOP;
  INSERT INTO public.zoe_attempts(client_attempt_id,student_id,quiz_id,subject_id,topic_id,total,correct,incorrect,percentage) VALUES(p_client_attempt,v_user,p_quiz,v_quiz.subject_id,v_quiz.topic_id,v_total,v_correct_count,v_total-v_correct_count,round(v_correct_count::numeric/v_total*100)) RETURNING id INTO v_attempt;
  FOR v_question IN SELECT * FROM public.zoe_questions WHERE quiz_id=p_quiz ORDER BY position LOOP
    SELECT id INTO v_correct FROM public.zoe_question_options WHERE question_id=v_question.id AND is_correct;
    SELECT jsonb_agg(jsonb_build_object('id',id,'label',label,'text',text) ORDER BY position) INTO v_options FROM public.zoe_question_options WHERE question_id=v_question.id;
    v_option:=nullif(p_answers->>v_question.id::text,'')::uuid;
    INSERT INTO public.zoe_responses(attempt_id,question_id,selected_option_id,correct_option_id,is_correct,question_text,explanation,options_snapshot) VALUES(v_attempt,v_question.id,v_option,v_correct,coalesce(v_option=v_correct,false),v_question.text,v_question.explanation,coalesce(v_options,'[]'::jsonb));
  END LOOP;
  UPDATE public.zoe_profiles SET last_activity_at=now(),last_quiz_attempted_at=now() WHERE id=v_user;
  INSERT INTO public.zoe_activity(student_id,type,reference_id) VALUES(v_user,'quiz_attempted',p_quiz);
  SELECT jsonb_build_object('attempt_id',v_attempt,'total',total,'correct',correct,'incorrect',incorrect,'percentage',percentage) INTO v_result FROM public.zoe_attempts WHERE id=v_attempt; RETURN v_result;
END; $$;

CREATE OR REPLACE FUNCTION public.zoe_content_questions(p_quiz uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN IF NOT public.zoe_has_role(ARRAY['content_manager','super_admin']) THEN RAISE EXCEPTION 'Content permission required'; END IF; RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',q.id,'text',q.text,'explanation',q.explanation,'difficulty',q.difficulty,'topic_id',q.topic_id,'options',(SELECT jsonb_agg(jsonb_build_object('id',o.id,'label',o.label,'text',o.text,'is_correct',o.is_correct) ORDER BY o.position) FROM public.zoe_question_options o WHERE o.question_id=q.id)) ORDER BY q.position) FROM public.zoe_questions q WHERE q.quiz_id=p_quiz),'[]'::jsonb); END; $$;
CREATE OR REPLACE FUNCTION public.zoe_save_question(p_quiz uuid,p_question uuid,p_text text,p_explanation text,p_difficulty text,p_options jsonb,p_correct text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid:=coalesce(p_question,gen_random_uuid()); v_option jsonb; v_pos integer:=0; v_labels text[]; v_existing boolean;
BEGIN
  IF NOT public.zoe_has_role(ARRAY['content_manager','super_admin']) THEN RAISE EXCEPTION 'Content permission required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.zoe_quizzes WHERE id=p_quiz) THEN RAISE EXCEPTION 'Quiz not found'; END IF;
  IF length(trim(p_text))<3 OR jsonb_typeof(p_options)<>'array' OR jsonb_array_length(p_options)<>4 OR p_correct NOT IN ('A','B','C','D') THEN RAISE EXCEPTION 'Provide a question, four options and a correct answer'; END IF;
  SELECT array_agg(value->>'label') INTO v_labels FROM jsonb_array_elements(p_options); IF (SELECT count(DISTINCT x) FROM unnest(v_labels) x)<>4 OR array_length(v_labels,1)<>4 THEN RAISE EXCEPTION 'Option labels must be unique'; END IF;
  IF p_question IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.zoe_questions WHERE id=p_question AND quiz_id=p_quiz) THEN RAISE EXCEPTION 'Question does not belong to quiz'; END IF;
  SELECT EXISTS(SELECT 1 FROM public.zoe_responses WHERE question_id=v_id) INTO v_existing; IF v_existing THEN RAISE EXCEPTION 'Questions with assessment history cannot be edited; archive the quiz and create a new version'; END IF;
  INSERT INTO public.zoe_questions(id,quiz_id,text,explanation,difficulty,position) VALUES(v_id,p_quiz,p_text,p_explanation,coalesce(p_difficulty,'standard'),coalesce((SELECT max(position)+1 FROM public.zoe_questions WHERE quiz_id=p_quiz),0)) ON CONFLICT(id) DO UPDATE SET text=excluded.text,explanation=excluded.explanation,difficulty=excluded.difficulty;
  DELETE FROM public.zoe_question_options WHERE question_id=v_id;
  FOR v_option IN SELECT value FROM jsonb_array_elements(p_options) LOOP IF (v_option->>'label') NOT IN ('A','B','C','D') OR length(trim(v_option->>'text'))=0 THEN RAISE EXCEPTION 'Each option needs a label A-D and text'; END IF; INSERT INTO public.zoe_question_options(question_id,label,text,is_correct,position) VALUES(v_id,v_option->>'label',v_option->>'text',(v_option->>'label')=p_correct,v_pos); v_pos:=v_pos+1; END LOOP;
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.zoe_set_role(p_user uuid,p_role text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN IF NOT public.zoe_has_role(ARRAY['super_admin']) THEN RAISE EXCEPTION 'Super administrator permission required'; END IF; IF p_role NOT IN ('student','admin','content_manager','super_admin') THEN RAISE EXCEPTION 'Invalid role'; END IF; IF p_user=auth.uid() AND p_role<>'super_admin' AND (SELECT count(*) FROM public.zoe_profiles WHERE role='super_admin' AND status='active')<=1 THEN RAISE EXCEPTION 'Cannot remove the last active super administrator'; END IF; UPDATE public.zoe_profiles SET role=p_role,updated_at=now() WHERE id=p_user; IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF; END; $$;
CREATE OR REPLACE FUNCTION public.zoe_set_account_status(p_user uuid,p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN IF NOT public.zoe_has_role(ARRAY['super_admin']) THEN RAISE EXCEPTION 'Super administrator permission required'; END IF; IF p_user=auth.uid() THEN RAISE EXCEPTION 'Cannot deactivate your own account'; END IF; IF p_status NOT IN ('active','deactivated') THEN RAISE EXCEPTION 'Invalid status'; END IF; UPDATE public.zoe_profiles SET status=p_status,updated_at=now() WHERE id=p_user; IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF; UPDATE auth.users SET banned_until=CASE WHEN p_status='deactivated' THEN 'infinity'::timestamptz ELSE NULL END WHERE id=p_user; END; $$;
CREATE OR REPLACE FUNCTION public.zoe_delete_account(p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN IF NOT public.zoe_has_role(ARRAY['super_admin']) THEN RAISE EXCEPTION 'Super administrator permission required'; END IF; IF p_user=auth.uid() THEN RAISE EXCEPTION 'Cannot delete your own account'; END IF; DELETE FROM auth.users WHERE id=p_user; IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF; END; $$;

CREATE OR REPLACE FUNCTION public.zoe_send_message(p_title text,p_message text,p_audience text,p_recipients uuid[],p_destination text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_message uuid; v_user uuid:=auth.uid();
BEGIN IF NOT public.zoe_has_role(ARRAY['admin','super_admin']) THEN RAISE EXCEPTION 'Messaging permission required'; END IF; IF length(trim(p_title))<2 OR length(trim(p_message))<2 OR p_audience NOT IN ('all','selected','individual') THEN RAISE EXCEPTION 'Invalid message'; END IF; IF p_audience<>'all' AND (p_recipients IS NULL OR cardinality(p_recipients)=0 OR (p_audience='individual' AND cardinality(p_recipients)<>1)) THEN RAISE EXCEPTION 'Choose recipients'; END IF; INSERT INTO public.zoe_messages(sender_id,title,message,audience,destination) VALUES(v_user,p_title,p_message,p_audience,p_destination) RETURNING id INTO v_message; INSERT INTO public.zoe_message_recipients(message_id,student_id) SELECT v_message,id FROM public.zoe_profiles WHERE role='student' AND status='active' AND (p_audience='all' OR id=ANY(p_recipients)); INSERT INTO public.zoe_notifications(student_id,title,message,destination) SELECT student_id,p_title,p_message,p_destination FROM public.zoe_message_recipients WHERE message_id=v_message; RETURN v_message; END; $$;
CREATE OR REPLACE FUNCTION public.zoe_save_class(p_id uuid,p_title text,p_subject uuid,p_description text,p_starts timestamptz,p_ends timestamptz,p_url text,p_audience text,p_recipients uuid[],p_status text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid:=coalesce(p_id,gen_random_uuid()); v_user uuid:=auth.uid(); v_old boolean:=p_id IS NOT NULL; v_title text;
BEGIN IF NOT public.zoe_has_role(ARRAY['admin','super_admin']) THEN RAISE EXCEPTION 'Live class permission required'; END IF; IF length(trim(p_title))<2 OR p_ends<=p_starts OR p_url !~ '^https?://' OR p_audience NOT IN ('all','selected') OR p_status NOT IN ('upcoming','ongoing','completed','cancelled') THEN RAISE EXCEPTION 'Invalid class details'; END IF; IF p_audience='selected' AND (p_recipients IS NULL OR cardinality(p_recipients)=0) THEN RAISE EXCEPTION 'Choose participants'; END IF; INSERT INTO public.zoe_live_classes(id,title,subject_id,description,starts_at,ends_at,meeting_url,audience,status,created_by) VALUES(v_id,p_title,p_subject,p_description,p_starts,p_ends,p_url,p_audience,p_status,v_user) ON CONFLICT(id) DO UPDATE SET title=excluded.title,subject_id=excluded.subject_id,description=excluded.description,starts_at=excluded.starts_at,ends_at=excluded.ends_at,meeting_url=excluded.meeting_url,audience=excluded.audience,status=excluded.status,updated_at=now(); DELETE FROM public.zoe_class_participants WHERE class_id=v_id; IF p_audience='selected' THEN INSERT INTO public.zoe_class_participants(class_id,student_id) SELECT v_id,id FROM public.zoe_profiles WHERE role='student' AND id=ANY(p_recipients); END IF; v_title:=CASE WHEN p_status='cancelled' THEN 'Live class cancelled' WHEN v_old THEN 'Live class updated' ELSE 'New live class scheduled' END; INSERT INTO public.zoe_notifications(student_id,title,message,destination) SELECT id,v_title,p_title||' — '||to_char(p_starts AT TIME ZONE 'Africa/Lagos','DD Mon YYYY HH24:MI')||' WAT','/live-classes' FROM public.zoe_profiles WHERE role='student' AND status='active' AND (p_audience='all' OR id=ANY(p_recipients)); RETURN v_id; END; $$;

GRANT EXECUTE ON FUNCTION public.zoe_complete_onboarding(text,integer,text,text,text[]),public.zoe_record_login(),public.zoe_set_lesson_progress(uuid,text),public.zoe_submit_quiz(uuid,jsonb,uuid),public.zoe_content_questions(uuid),public.zoe_save_question(uuid,uuid,text,text,text,jsonb,text),public.zoe_set_role(uuid,text),public.zoe_set_account_status(uuid,text),public.zoe_delete_account(uuid),public.zoe_send_message(text,text,text,uuid[],text),public.zoe_save_class(uuid,text,uuid,text,timestamptz,timestamptz,text,text,uuid[],text) TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('zoe-learning-resources','zoe-learning-resources',false,52428800,ARRAY['application/pdf']) ON CONFLICT(id) DO NOTHING;
DROP POLICY IF EXISTS zoe_storage_content_write ON storage.objects;
CREATE POLICY zoe_storage_content_write ON storage.objects FOR ALL TO authenticated USING (bucket_id='zoe-learning-resources' AND public.zoe_has_role(ARRAY['content_manager','super_admin'])) WITH CHECK (bucket_id='zoe-learning-resources' AND public.zoe_has_role(ARRAY['content_manager','super_admin']));
DROP POLICY IF EXISTS zoe_storage_read ON storage.objects;
CREATE POLICY zoe_storage_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='zoe-learning-resources' AND public.zoe_is_active() AND EXISTS(SELECT 1 FROM public.zoe_resources r JOIN public.zoe_lessons l ON l.id=r.lesson_id WHERE l.status='published' AND r.url='storage://zoe-learning-resources/'||name));

COMMIT;

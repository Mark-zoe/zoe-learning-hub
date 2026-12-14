-- Notifications, publication validation and safe updates. No destructive changes.
BEGIN;
CREATE OR REPLACE FUNCTION public.zoe_notify_published_lesson() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NEW.status='published' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    INSERT INTO public.zoe_notifications(student_id,title,message,destination)
    SELECT p.id,'New lesson published',NEW.title||' is now available in your learning library.','/lessons/'||NEW.id::text
    FROM public.zoe_profiles p JOIN public.zoe_student_subjects ss ON ss.student_id=p.id
    WHERE p.role='student' AND p.status='active' AND ss.subject_id=NEW.subject_id;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS zoe_lesson_published ON public.zoe_lessons;
CREATE TRIGGER zoe_lesson_published AFTER INSERT OR UPDATE OF status ON public.zoe_lessons FOR EACH ROW EXECUTE FUNCTION public.zoe_notify_published_lesson();

CREATE OR REPLACE FUNCTION public.zoe_validate_quiz_publish() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NEW.status='published' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    IF NOT EXISTS(SELECT 1 FROM public.zoe_questions WHERE quiz_id=NEW.id) THEN RAISE EXCEPTION 'Add at least one question before publishing a quiz'; END IF;
    IF EXISTS(SELECT 1 FROM public.zoe_questions q WHERE q.quiz_id=NEW.id AND ((SELECT count(*) FROM public.zoe_question_options o WHERE o.question_id=q.id)<>4 OR (SELECT count(*) FROM public.zoe_question_options o WHERE o.question_id=q.id AND o.is_correct)<>1)) THEN RAISE EXCEPTION 'Every question needs four options and exactly one correct answer'; END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS zoe_quiz_publish_check ON public.zoe_quizzes;
CREATE TRIGGER zoe_quiz_publish_check BEFORE INSERT OR UPDATE OF status ON public.zoe_quizzes FOR EACH ROW EXECUTE FUNCTION public.zoe_validate_quiz_publish();

CREATE OR REPLACE FUNCTION public.zoe_save_class(p_id uuid,p_title text,p_subject uuid,p_description text,p_starts timestamptz,p_ends timestamptz,p_url text,p_audience text,p_recipients uuid[],p_status text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid:=coalesce(p_id,gen_random_uuid()); v_user uuid:=auth.uid(); v_old boolean:=p_id IS NOT NULL; v_title text;
BEGIN
  IF NOT public.zoe_has_role(ARRAY['admin','super_admin']) THEN RAISE EXCEPTION 'Live class permission required'; END IF;
  IF length(trim(p_title))<2 OR p_ends<=p_starts OR p_url !~ '^https?://' OR p_audience NOT IN ('all','selected') OR p_status NOT IN ('upcoming','ongoing','completed','cancelled') THEN RAISE EXCEPTION 'Invalid class details'; END IF;
  IF p_audience='selected' AND (p_recipients IS NULL OR cardinality(p_recipients)=0) AND (NOT v_old OR NOT EXISTS(SELECT 1 FROM public.zoe_class_participants WHERE class_id=v_id)) THEN RAISE EXCEPTION 'Choose participants'; END IF;
  INSERT INTO public.zoe_live_classes(id,title,subject_id,description,starts_at,ends_at,meeting_url,audience,status,created_by) VALUES(v_id,p_title,p_subject,p_description,p_starts,p_ends,p_url,p_audience,p_status,v_user)
  ON CONFLICT(id) DO UPDATE SET title=excluded.title,subject_id=excluded.subject_id,description=excluded.description,starts_at=excluded.starts_at,ends_at=excluded.ends_at,meeting_url=excluded.meeting_url,audience=excluded.audience,status=excluded.status,updated_at=now();
  IF p_recipients IS NOT NULL AND cardinality(p_recipients)>0 THEN DELETE FROM public.zoe_class_participants WHERE class_id=v_id; IF p_audience='selected' THEN INSERT INTO public.zoe_class_participants(class_id,student_id) SELECT v_id,id FROM public.zoe_profiles WHERE role='student' AND id=ANY(p_recipients); END IF; END IF;
  IF p_audience='all' THEN DELETE FROM public.zoe_class_participants WHERE class_id=v_id; END IF;
  v_title:=CASE WHEN p_status='cancelled' THEN 'Live class cancelled' WHEN v_old THEN 'Live class updated' ELSE 'New live class scheduled' END;
  INSERT INTO public.zoe_notifications(student_id,title,message,destination) SELECT p.id,v_title,p_title||' — '||to_char(p_starts AT TIME ZONE 'Africa/Lagos','DD Mon YYYY HH24:MI')||' WAT','/live-classes' FROM public.zoe_profiles p WHERE p.role='student' AND p.status='active' AND (p_audience='all' OR EXISTS(SELECT 1 FROM public.zoe_class_participants cp WHERE cp.class_id=v_id AND cp.student_id=p.id));
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.zoe_record_login() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN IF auth.uid() IS NULL OR NOT public.zoe_is_active() THEN RAISE EXCEPTION 'Active account required'; END IF; UPDATE public.zoe_profiles SET last_login_at=now(),last_activity_at=now() WHERE id=auth.uid() AND (last_login_at IS NULL OR last_login_at<now()-interval '15 minutes'); END; $$;

REVOKE EXECUTE ON FUNCTION public.zoe_complete_onboarding(text,integer,text,text,text[]),public.zoe_record_login(),public.zoe_set_lesson_progress(uuid,text),public.zoe_submit_quiz(uuid,jsonb,uuid),public.zoe_content_questions(uuid),public.zoe_save_question(uuid,uuid,text,text,text,jsonb,text),public.zoe_set_role(uuid,text),public.zoe_set_account_status(uuid,text),public.zoe_delete_account(uuid),public.zoe_send_message(text,text,text,uuid[],text),public.zoe_save_class(uuid,text,uuid,text,timestamptz,timestamptz,text,text,uuid[],text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.zoe_complete_onboarding(text,integer,text,text,text[]),public.zoe_record_login(),public.zoe_set_lesson_progress(uuid,text),public.zoe_submit_quiz(uuid,jsonb,uuid),public.zoe_content_questions(uuid),public.zoe_save_question(uuid,uuid,text,text,text,jsonb,text),public.zoe_set_role(uuid,text),public.zoe_set_account_status(uuid,text),public.zoe_delete_account(uuid),public.zoe_send_message(text,text,text,uuid[],text),public.zoe_save_class(uuid,text,uuid,text,timestamptz,timestamptz,text,text,uuid[],text) TO authenticated;
COMMIT;

-- Topic deletion with content guards. No changes to other tables.
BEGIN;

CREATE OR REPLACE FUNCTION public.zoe_delete_topic(p_topic uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NOT public.zoe_has_role(ARRAY['content_manager','super_admin']) THEN RAISE EXCEPTION 'Content permission required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.zoe_topics WHERE id = p_topic) THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.zoe_lessons WHERE topic_id = p_topic) THEN RAISE EXCEPTION 'This topic has lessons and cannot be deleted. Archive it instead.'; END IF;
  IF EXISTS (SELECT 1 FROM public.zoe_quizzes WHERE topic_id = p_topic) THEN RAISE EXCEPTION 'This topic has quizzes attached and cannot be deleted. Archive it instead.'; END IF;
  IF EXISTS (SELECT 1 FROM public.zoe_attempts WHERE topic_id = p_topic) THEN RAISE EXCEPTION 'This topic has quiz history and cannot be deleted.'; END IF;
  DELETE FROM public.zoe_topics WHERE id = p_topic;
END; $$;

REVOKE EXECUTE ON FUNCTION public.zoe_delete_topic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.zoe_delete_topic(uuid) TO authenticated;

COMMIT;

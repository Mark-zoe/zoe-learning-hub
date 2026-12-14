import { notFound, redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { QuizRunner } from '@/components/quiz-runner';
import { getProfile } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Question, Quiz } from '@/lib/types';
export const dynamic = 'force-dynamic';
export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const profile = await getProfile(); if (!profile) redirect(`/login?next=/quizzes/${id}`); if (profile.status==='deactivated') redirect('/deactivated'); if (!profile.onboarding_complete) redirect('/onboarding'); const db = await createClient(); if (!db) return notFound(); const { data: quiz } = await db.from('zoe_quizzes').select('*').eq('id',id).eq('status','published').maybeSingle(); if (!quiz) notFound(); const { data: questions } = await db.from('zoe_questions').select('id,quiz_id,text,difficulty,topic_id,position,options:zoe_question_options(id,question_id,label,text,position)').eq('quiz_id',id).order('position'); return <Shell profile={profile}><PageHeading eyebrow="PRACTICE QUIZ" title="Check your understanding." description="Read carefully, select an answer and review before submitting."/><QuizRunner quiz={quiz as Quiz} questions={(questions || []) as Question[]}/></Shell>; }

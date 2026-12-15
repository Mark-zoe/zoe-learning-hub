import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { QuizManager } from '@/components/quiz-manager';
import { getProfile, getSubjects, getTopics } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Lesson, Quiz } from '@/lib/types';
export const dynamic='force-dynamic';
export default async function QuizzesAdmin(){const profile=await getProfile();if(!profile||!['content_manager','super_admin'].includes(profile.role))redirect('/admin');const db=await createClient();const [subjects,topics,lessons,quizzes]=await Promise.all([getSubjects(),getTopics(),db?db.from('zoe_lessons').select('*'):Promise.resolve({data:[]}),db?db.from('zoe_quizzes').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]})]);return <Shell profile={profile} admin><PageHeading eyebrow="ASSESSMENT CONTENT" title="Build better practice." description="Create quizzes with an optional timer, then add, view, edit and re-edit questions any time."/><QuizManager subjects={subjects} topics={topics} lessons={(lessons.data||[]) as Lesson[]} quizzes={(quizzes.data||[]) as Quiz[]}/></Shell>;}

import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { ContentManager } from '@/components/content-manager';
import { getProfile, getSubjects, getTopics } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Lesson, Resource } from '@/lib/types';
export const dynamic='force-dynamic';
export default async function ContentPage(){const profile=await getProfile();if(!profile||!['content_manager','super_admin'].includes(profile.role))redirect('/admin');const db=await createClient();const [subjects,topics,lessons,resources]=await Promise.all([getSubjects(),getTopics(),db?db.from('zoe_lessons').select('*').order('position'):Promise.resolve({data:[]}),db?db.from('zoe_resources').select('*').order('position'):Promise.resolve({data:[]})]);return <Shell profile={profile} admin><PageHeading eyebrow="CONTENT MANAGEMENT" title="Create learning that matters." description="Draft, publish and archive subjects, topics, lessons and resources."/><ContentManager subjects={subjects} topics={topics} lessons={(lessons.data||[]) as Lesson[]} resources={(resources.data||[]) as Resource[]}/></Shell>;}

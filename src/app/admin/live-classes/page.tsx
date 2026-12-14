import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { ClassManager } from '@/components/class-manager';
import { getClasses, getProfile, getSubjects } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/lib/types';
export const dynamic='force-dynamic';
export default async function ClassesAdmin(){const profile=await getProfile();if(!profile||!['admin','super_admin'].includes(profile.role))redirect('/admin');const db=await createClient();const [subjects,classes,students]=await Promise.all([getSubjects(),getClasses(),db?db.from('zoe_profiles').select('*').eq('role','student'):Promise.resolve({data:[]})]);return <Shell profile={profile} admin><PageHeading eyebrow="LIVE CLASSES" title="Bring learners together." description="Schedule classes for all students, selected students or one learner."/><ClassManager subjects={subjects} students={(students.data||[]) as Profile[]} classes={classes}/></Shell>;}

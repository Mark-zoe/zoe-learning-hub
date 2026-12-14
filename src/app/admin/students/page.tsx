import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { StudentDirectory } from '@/components/student-directory';
import { getProfile } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/lib/types';
export const dynamic='force-dynamic';
export default async function Students(){const profile=await getProfile();if(!profile||!['admin','super_admin'].includes(profile.role))redirect('/admin');const db=await createClient();const {data}=db?await db.from('zoe_profiles').select('*').eq('role','student').order('created_at',{ascending:false}):{data:[]};return <Shell profile={profile} admin><PageHeading eyebrow="STUDENT MONITORING" title="Every learner matters." description="Search and monitor students according to your permissions."/><StudentDirectory students={(data||[]) as Profile[]}/></Shell>;}

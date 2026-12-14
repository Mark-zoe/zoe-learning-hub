import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { MessageForm } from '@/components/message-form';
import { getProfile } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/lib/types';
export const dynamic='force-dynamic';
export default async function Messages(){const profile=await getProfile();if(!profile||!['admin','super_admin'].includes(profile.role))redirect('/admin');const db=await createClient();const {data}=db?await db.from('zoe_profiles').select('*').eq('role','student').eq('status','active'):{data:[]};return <Shell profile={profile} admin><PageHeading eyebrow="COMMUNICATION" title="Stay connected to your learners." description="Send announcements, support messages and study reminders."/><MessageForm students={(data||[]) as Profile[]}/></Shell>;}

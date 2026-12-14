import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { SettingsForm } from '@/components/settings-form';
import { getProfile } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export default async function Settings(){const profile=await getProfile();if(!profile||profile.role!=='super_admin')redirect('/admin');const db=await createClient();const {data}=db?await db.from('zoe_settings').select('value').eq('key','platform').maybeSingle():{data:null};return <Shell profile={profile} admin><PageHeading eyebrow="PLATFORM SETTINGS" title="Configure your learning hub." description="Only super administrators can change platform-wide settings."/><SettingsForm value={data?.value||{}}/></Shell>;}

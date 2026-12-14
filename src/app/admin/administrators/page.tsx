import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { AccountActions } from '@/components/account-actions';
import { getProfile } from '@/lib/data';
import { createClient } from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export default async function Administrators(){const profile=await getProfile();if(!profile||profile.role!=='super_admin')redirect('/admin');const db=await createClient();const {data}=db?await db.from('zoe_profiles').select('*').neq('role','student').order('created_at'):{data:[]};return <Shell profile={profile} admin><PageHeading eyebrow="ROLE MANAGEMENT" title="The right access for the right people." description="Only super administrators can promote or demote staff."/><div className="lesson-list">{(data||[]).map((s)=><section className="panel" key={s.id}><h3>{s.full_name||s.email}</h3><p className="muted" style={{margin:'5px 0 13px'}}>{s.email}</p><AccountActions id={s.id} status={s.status} role={s.role}/></section>)}</div></Shell>;}

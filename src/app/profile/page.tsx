import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { ProfileForm } from '@/components/profile-form';
import { getProfile } from '@/lib/data';
export const dynamic = 'force-dynamic';
export default async function ProfilePage(){const profile=await getProfile();if(!profile)redirect('/login?next=/profile');if(profile.status==='deactivated')redirect('/deactivated');return <Shell profile={profile}><PageHeading eyebrow="MY PROFILE" title="Your learning identity." description="Manage your personal information and academic goals."/><ProfileForm profile={profile}/><section className="panel" style={{marginTop:18,maxWidth:760}}><h3>Academic goals</h3><p className="muted" style={{margin:'8px 0 13px',fontSize:13}}>Target score: <strong>{profile.target_score===320?'320+':profile.target_score||'Not set'}</strong>. Changing your target or subjects will not erase historical records.</p><Link className="text-link" href="/onboarding">Update target and subjects <ArrowRight size={15}/></Link></section></Shell>;}

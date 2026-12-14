import { redirect } from 'next/navigation';
import { CalendarDays, ExternalLink } from 'lucide-react';
import { Shell } from '@/components/shell';
import { PageHeading, Empty } from '@/components/ui';
import { getClasses, getProfile, getSubjects } from '@/lib/data';
import { formatDateTime, safeUrl } from '@/lib/utils';
export const dynamic='force-dynamic';
export default async function LiveClasses(){const profile=await getProfile();if(!profile)redirect('/login?next=/live-classes');if(profile.status==='deactivated')redirect('/deactivated');const [classes,subjects]=await Promise.all([getClasses(),getSubjects()]);return <Shell profile={profile}><PageHeading eyebrow="LEARN TOGETHER" title="Live classes." description="Join scheduled sessions relevant to you. All times are shown in West Africa Time (WAT)."/>{classes.length?<div className="lesson-list">{classes.map((c)=><article className="lesson-row" key={c.id}><span className="lesson-number"><CalendarDays size={20}/></span><div><h3>{c.title}</h3><p>{subjects.find((s)=>s.id===c.subject_id)?.name||'All subjects'} · {formatDateTime(c.starts_at)} – {formatDateTime(c.ends_at)}</p><p>{c.description}</p></div><span className={`pill ${c.status==='cancelled'?'danger':'neutral'}`}>{c.status}</span>{c.status!=='cancelled'&&safeUrl(c.meeting_url)&&<a className="button primary" href={safeUrl(c.meeting_url)!} target="_blank" rel="noreferrer">Join <ExternalLink size={15}/></a>}</article>)}</div>:<Empty title="No live classes scheduled" description="Relevant classes will appear here when an administrator schedules them."/>}</Shell>;}

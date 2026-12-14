import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { SubjectsBrowser } from '@/components/subjects-browser';
import { getLessons, getProfile, getSelections, getSubjects } from '@/lib/data';
export const dynamic = 'force-dynamic';
export default async function Subjects() { const [profile, subjects, lessons] = await Promise.all([getProfile(), getSubjects(), getLessons()]); const selections = profile ? await getSelections(profile.id) : []; const counts: Record<string, number> = {}; subjects.forEach((s) => { counts[s.slug] = lessons.filter((l) => l.subject_id === s.id).length; }); return <Shell profile={profile}><PageHeading eyebrow="YOUR SUBJECTS" title="Find your focus." description="Use of English is compulsory. Explore all 25 JAMB subjects, regardless of current lesson availability."/><SubjectsBrowser selected={subjects.filter((s) => selections.includes(s.id)).map((s) => s.slug)} counts={counts} explore={!profile}/></Shell>; }

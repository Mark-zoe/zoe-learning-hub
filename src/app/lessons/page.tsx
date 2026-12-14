import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Shell } from '@/components/shell';
import { PageHeading, Empty } from '@/components/ui';
import { getLessons, getProfile, getSubjects } from '@/lib/data';
export const dynamic = 'force-dynamic';
export default async function Lessons() { const [profile, lessons, subjects] = await Promise.all([getProfile(), getLessons(), getSubjects()]); return <Shell profile={profile}><PageHeading eyebrow="LEARNING LIBRARY" title="A little learning, every day." description="Structured lessons with clear explanations, examples and revision notes."/>{lessons.length ? <div className="lesson-list">{lessons.map((lesson, index) => <Link key={lesson.id} className="lesson-row" href={`/lessons/${lesson.id}`}><span className="lesson-number">{String(index+1).padStart(2,'0')}</span><div><h3>{lesson.title}</h3><p>{subjects.find((s)=>s.id===lesson.subject_id)?.name} · {lesson.duration_minutes} minutes</p></div><BookOpen size={18}/><ArrowRight size={17}/></Link>)}</div> : <Empty title="No published lessons yet" description="Published lessons will appear here. You can still explore the full JAMB subject catalogue." href="/subjects"/>}</Shell>; }

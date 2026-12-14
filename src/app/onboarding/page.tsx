import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { OnboardingForm } from '@/components/onboarding-form';
import { getProfile, getSelections, getSubjects } from '@/lib/data';
export const dynamic = 'force-dynamic';
export default async function Onboarding() { const profile = await getProfile(); if (!profile) redirect('/login?next=/onboarding'); if (profile.status === 'deactivated') redirect('/deactivated'); const [ids, subjects] = await Promise.all([getSelections(profile.id), getSubjects()]); return <Shell profile={profile}><PageHeading eyebrow="LET’S GET TO KNOW YOU" title="A plan built around you." description="Your subjects and target score shape your learning dashboard."/><OnboardingForm profile={profile} selected={subjects.filter((s) => ids.includes(s.id)).map((s) => s.slug)}/></Shell>; }

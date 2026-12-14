import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PageHeading } from '@/components/ui';
import { Notifications } from '@/components/notifications';
import { getNotifications, getProfile } from '@/lib/data';
export const dynamic='force-dynamic';
export default async function NotificationsPage(){const profile=await getProfile();if(!profile)redirect('/login?next=/notifications');if(profile.status==='deactivated')redirect('/deactivated');const notifications=await getNotifications(profile.id);return <Shell profile={profile} unread={notifications.filter((n)=>!n.read_at).length}><PageHeading eyebrow="STAY IN THE LOOP" title="Your notifications." description="Relevant learning updates, class changes and announcements."/><Notifications initial={notifications}/></Shell>;}

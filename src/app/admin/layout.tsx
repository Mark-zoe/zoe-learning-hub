import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/data';
export default async function AdminLayout({children}:{children:React.ReactNode}){const profile=await getProfile();if(!profile)redirect('/login?next=/admin');if(profile.status==='deactivated')redirect('/deactivated');if(profile.role==='student')redirect('/dashboard');return children;}

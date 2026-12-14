import { AuthLayout } from '@/components/auth-layout';
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) { const { next } = await searchParams; return <AuthLayout mode="login" next={next}/>; }

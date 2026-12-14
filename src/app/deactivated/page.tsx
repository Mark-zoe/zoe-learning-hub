import Link from 'next/link';
import { Shell } from '@/components/shell';
export default function Deactivated() { return <Shell><div className="error-page"><div><h1>Your account is currently deactivated.</h1><p>Your learning history is preserved. Contact your learning administrator to restore access.</p><Link href="/help" className="button primary">Help & support</Link></div></div></Shell>; }

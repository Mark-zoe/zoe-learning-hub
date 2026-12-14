import Link from 'next/link';
import { Shell } from '@/components/shell';
export default function NotFound() { return <Shell><div className="error-page"><div><p className="eyebrow">404</p><h1>That page wandered off.</h1><p>The page may have moved or is not available.</p><Link href="/" className="button primary">Back to Zoe</Link></div></div></Shell>; }

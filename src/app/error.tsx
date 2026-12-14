'use client';
import { Shell } from '@/components/shell';
export default function ErrorPage({ reset }: { reset: () => void }) { return <Shell><div className="error-page"><div><p className="eyebrow">SOMETHING WENT WRONG</p><h1>Let’s try that again.</h1><p>We couldn’t load this page. Your saved learning records have not been changed.</p><button className="button primary" onClick={reset}>Try again</button></div></div></Shell>; }

import type { ReactNode } from 'react';
import { ArrowRight, CircleHelp, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) { return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="muted">{description}</p>}</div>{action}</div>; }
export function Empty({ title, description, href, action }: { title: string; description: string; href?: string; action?: string }) { return <div className="empty"><span className="empty-icon"><CircleHelp size={28}/></span><h3>{title}</h3><p>{description}</p>{href && <Link className="button primary" href={href}>{action || 'Explore subjects'}<ArrowRight size={16}/></Link>}</div>; }
export function Loading({ label = 'Loading your learning space…' }: { label?: string }) { return <div className="loading"><LoaderCircle className="spin" size={26}/><span>{label}</span></div>; }
export function Alert({ children, kind = 'info' }: { children: ReactNode; kind?: 'info' | 'error' | 'success' }) { return <div className={`alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>; }

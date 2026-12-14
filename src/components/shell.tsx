'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Bell, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronDown, CircleHelp, GraduationCap, LayoutDashboard, LibraryBig, LogIn, Menu, Search, ShieldCheck, Sparkles, UserRound, X } from 'lucide-react';
import { Logo } from './logo';
import { initials } from '@/lib/utils';
import type { Profile } from '@/lib/types';

const navigation = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/subjects', label: 'My Subjects', icon: LibraryBig },
  { href: '/lessons', label: 'Lessons', icon: BookOpen },
  { href: '/quizzes', label: 'Quizzes', icon: GraduationCap },
  { href: '/progress', label: 'My Progress', icon: ChartNoAxesCombined },
  { href: '/live-classes', label: 'Live Classes', icon: CalendarDays },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/profile', label: 'My Profile', icon: UserRound },
];
export function Shell({ children, profile = null, admin = false, unread = 0 }: { children: ReactNode; profile?: Profile | null; admin?: boolean; unread?: number }) {
  const pathname = usePathname(); const [open, setOpen] = useState(false);
  const active = pathname === '/' ? '/dashboard' : pathname;
  return <div className="app-shell"><aside className={`sidebar ${open ? 'open' : ''}`}><div className="sidebar-brand"><Logo/><button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setOpen(false)}><X size={20}/></button></div><div className="workspace-label">{admin ? 'ADMIN WORKSPACE' : 'YOUR LEARNING SPACE'}</div><nav className="nav-list" aria-label="Main navigation">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href === '/dashboard' && !profile ? '/' : href} className={`nav-item ${active === href || (href !== '/dashboard' && active.startsWith(href)) ? 'active' : ''}`} onClick={() => setOpen(false)}><Icon size={19}/><span>{label}</span>{href === '/notifications' && unread > 0 && <span className="nav-count">{unread}</span>}</Link>)}</nav><div className="sidebar-bottom"><div className="mentor-card"><span className="mentor-icon"><Sparkles size={20}/></span><strong>Small steps. Big scores.</strong><p>Consistency is your superpower.</p><Link href={profile ? '/progress' : '/register'}>Keep moving forward <span>→</span></Link></div>{profile && profile.role !== 'student' && <Link className="nav-item" href="/admin"><ShieldCheck size={19}/><span>Administration</span></Link>}<Link className="nav-item" href="/help"><CircleHelp size={19}/><span>Help & support</span></Link><div className="sidebar-footer"><span className="status-dot"/> Made for Nigerian learners <span>🇳🇬</span></div></div></aside>{open && <button className="sidebar-backdrop" onClick={() => setOpen(false)} aria-label="Close navigation"/>}<div className="main-shell"><header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={22}/></button><div className="breadcrumb"><span>Zoe Learning Hub</span><span>/</span><strong>{admin ? 'Administration' : pathname === '/' ? 'Overview' : navigation.find((n) => active.startsWith(n.href))?.label || 'Learning'}</strong></div></div><div className="topbar-actions"><Link href="/subjects" className="search-shortcut" aria-label="Search subjects"><Search size={17}/><span>Search anything…</span><kbd>⌘ K</kbd></Link><Link href="/notifications" className="icon-button notification-button" aria-label="Notifications"><Bell size={20}/>{unread > 0 && <i/>}</Link><span className="topbar-divider"/>{profile ? <Link className="user-menu" href="/profile"><span className="avatar">{initials(profile.full_name)}</span><span><strong>{profile.full_name.split(' ')[0]}</strong><small>{profile.role === 'student' ? 'Student account' : profile.role.replace('_', ' ')}</small></span><ChevronDown size={15}/></Link> : <Link className="user-menu" href="/login"><span className="avatar"><UserRound size={20}/></span><span><strong>Welcome, learner</strong><small>Sign in to your account</small></span><LogIn size={17}/></Link>}</div></header><main className="main-content">{children}</main><footer className="main-footer"><span>© {new Date().getFullYear()} Zoe Learning Hub</span><span>Learn with purpose. Score with confidence.</span><Link href="/help">Need help?</Link></footer></div></div>;
}

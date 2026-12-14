'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/browser';
import { formatDateTime, errorMessage } from '@/lib/utils';
import type { Notification } from '@/lib/types';
import { Empty, Alert } from './ui';
export function Notifications({ initial }: { initial: Notification[] }) { const [items,setItems]=useState(initial);const [error,setError]=useState('');async function read(id:string){try{const {error}=await createClient().from('zoe_notifications').update({read_at:new Date().toISOString()}).eq('id',id);if(error)throw error;setItems(items.map((n)=>n.id===id?{...n,read_at:new Date().toISOString()}:n));}catch(e){setError(errorMessage(e));}}return <>{error&&<Alert kind="error">{error}</Alert>}{items.length?items.map((n)=><article className={`notification-row ${!n.read_at?'unread':''}`} key={n.id}><span className="stat-icon orange"><Bell size={19}/></span><div><h3>{n.title}</h3><p>{n.message}</p><small>{formatDateTime(n.created_at)}</small>{n.destination&&<div style={{marginTop:7}}><Link className="text-link" href={n.destination}>View update →</Link></div>}</div>{!n.read_at&&<button className="icon-button" aria-label="Mark notification as read" onClick={()=>read(n.id)}><Check size={18}/></button>}</article>):<Empty title="You’re all caught up" description="New lessons, live classes and administrative announcements will appear here."/>}</>;}

'use client';
import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/browser';
export function RecordLogin() { useEffect(() => { void createClient().rpc('zoe_record_login'); }, []); return null; }

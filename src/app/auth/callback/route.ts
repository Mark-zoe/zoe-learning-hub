import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeDestination } from '@/lib/utils';
export async function GET(request: Request) { const url = new URL(request.url); const code = url.searchParams.get('code'); const next = safeDestination(url.searchParams.get('next')); if (code) { const db = await createClient(); if (db) { const { error } = await db.auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(next, request.url)); } } return NextResponse.redirect(new URL('/login?error=auth', request.url)); }

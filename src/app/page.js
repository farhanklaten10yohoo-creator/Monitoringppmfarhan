'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import LoginScreen from '@/components/LoginScreen';
import AppShell from '@/components/AppShell';

export default function Home() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [hold, setHold] = useState(false); // true selama animasi login berjalan

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!ready) return null;
  // sesi sudah ada tapi animasi masuk belum selesai -> tetap di halaman login
  return session && !hold ? <AppShell session={session} /> : <LoginScreen onHold={setHold} />;
}

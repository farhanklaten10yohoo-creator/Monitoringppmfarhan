'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Eye, EyeOff, LogIn, Loader2, Check, CircleAlert } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import ThemeSwitcher from '@/components/ThemeSwitcher';
import BrandMark from '@/components/BrandMark';

const SIDEBAR_W = 222; // harus sama dengan lebar sidebar di AppShell
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * onHold(true)  -> page.js menahan halaman login tetap tampil sampai animasi masuk selesai
 * onHold(false) -> animasi selesai (atau login gagal), page.js boleh menampilkan aplikasi
 */
export default function LoginScreen({ onHold = () => {} }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const passRef = useRef(null);
  const [phase, setPhase] = useState('idle'); // idle | loading | success
  const root = useRef(null);

  // animasi muncul saat halaman dibuka
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.lg-brand', { y: -14, opacity: 0, duration: 0.6, ease: 'power3.out' });
      gsap.from('.lg-hero > *', { y: 26, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.12, delay: 0.15 });
      gsap.from('.lg-panel', { x: 40, opacity: 0, duration: 0.8, ease: 'power3.out' });
      gsap.from('.lg-form > *', { y: 16, opacity: 0, duration: 0.5, ease: 'power2.out', stagger: 0.07, delay: 0.3 });
    }, root);
    return () => ctx.revert();
  }, []);

  // password salah -> kotak input & tulisan error bergoyang kiri-kanan
  useEffect(() => {
    if (!shakeKey || !root.current) return;
    const targets = root.current.querySelectorAll('.lg-fields, .lg-error');
    gsap.killTweensOf(targets);
    gsap.fromTo(targets, { x: 0 }, {
      keyframes: { x: [-12, 11, -9, 7, -4, 2, 0], easeEach: 'power1.inOut' },
      duration: 0.6,
      clearProps: 'transform',
    });
  }, [shakeKey]);

  /** Animasi masuk: teks & form memudar, panel kiri mengecil menjadi sidebar */
  function playEnter() {
    return new Promise((resolve) => {
      const el = root.current;
      const q = gsap.utils.selector(el);
      const side = q('.lg-side')[0];
      const small = window.innerWidth <= 820;
      el.classList.add('is-leaving');

      const tl = gsap.timeline({ onComplete: resolve, defaults: { overwrite: 'auto' } });
      tl.to(q('.lg-hero > *'), { opacity: 0, y: -10, duration: 0.28, stagger: 0.04, ease: 'power2.in' }, 0)
        .to(q('.lg-form, .theme-dots'), { opacity: 0, y: -8, duration: 0.3, ease: 'power2.in' }, 0);

      if (small) {
        tl.to(el, { opacity: 0, duration: 0.35, ease: 'power1.in' }, 0.25);
      } else {
        gsap.set(side, { flex: '0 0 auto', width: side.offsetWidth, willChange: 'width' });
        tl.to(side, { width: SIDEBAR_W, duration: 0.75, ease: 'power3.inOut' }, 0.1)
          .to(q('.lg-brand'), { marginLeft: 17, marginTop: 12, duration: 0.75, ease: 'power3.inOut' }, 0.1);
      }
    });
  }

  async function submit(e) {
    e.preventDefault();
    if (phase !== 'idle') return;
    setError('');
    setPhase('loading');
    onHold(true); // jangan pindah ke aplikasi dulu walau sesi sudah terbentuk

    const [res] = await Promise.all([
      fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      }).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
        .catch(() => ({ ok: false, data: { error: 'Gagal menghubungi server. Coba lagi.' } })),
      sleep(450), // spinner tampil sebentar supaya terasa prosesnya
    ]);

    if (!res.ok || !res.data?.access_token || !res.data?.refresh_token) {
      setPhase('idle');
      setError(res.data?.error || 'Akses ditolak. Username atau password salah.');
      setShakeKey((k) => k + 1);
      setTimeout(() => { passRef.current?.focus(); passRef.current?.select(); }, 60);
      onHold(false);
      return;
    }

    const { error: sessError } = await supabase.auth.setSession({
      access_token: res.data.access_token,
      refresh_token: res.data.refresh_token,
    });
    if (sessError) {
      setPhase('idle');
      setError('Gagal memulai sesi login. Coba lagi.');
      setShakeKey((k) => k + 1);
      onHold(false);
      return;
    }

    setPhase('success');
    await sleep(380); // centang hijau terlihat dulu
    await playEnter();
    onHold(false);
  }

  const busy = phase !== 'idle';
  const bad = Boolean(error);

  return (
    <div className="login2" ref={root}>
      <aside className="lg-side">
        <BrandMark className="lg-brand" />
        <div className="lg-hero">
          <h2>Selamat Datang Kembali</h2>
          <p>Masuk untuk melakukan monitoring order pemasaran</p>
        </div>
        <ThemeSwitcher variant="dots" />
      </aside>

      <main className="lg-panel">
        <form className="lg-form" onSubmit={submit} noValidate>
          <h1>Masuk</h1>
          <p className="lg-sub">Gunakan username dan password yang sudah terdaftar.</p>

          <div className="lg-fields">
            <div className={`lg-field ${bad ? 'bad' : ''}`}>
              <input
                id="lg-user" value={username}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); passRef.current?.focus(); } }} placeholder=" " autoComplete="username" required disabled={busy}
                onChange={(e) => { setUsername(e.target.value); if (error) setError(''); }}
              />
              <label htmlFor="lg-user">Username</label>
            </div>

            <div className={`lg-field ${bad ? 'bad' : ''}`}>
              <input
                ref={passRef} id="lg-pass" type={show ? 'text' : 'password'} value={password} placeholder=" "
                autoComplete="current-password" required disabled={busy}
                onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
              />
              <label htmlFor="lg-pass">Password</label>
              <button type="button" className="lg-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} tabIndex={-1}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="lg-error" key={`e${shakeKey}`} role="alert">
              <CircleAlert size={16} /> <span>{error}</span>
            </div>
          )}

          <button className={`lg-btn ${phase}`} type="submit" disabled={busy}>
            {phase === 'loading' ? <Loader2 size={18} className="lg-spin" />
              : phase === 'success' ? <Check size={20} strokeWidth={3} className="lg-check" />
              : <>MASUK <LogIn size={16} /></>}
          </button>
        </form>
      </main>
    </div>
  );
}

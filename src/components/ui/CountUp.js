'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';

// Angka yang "menghitung naik/turun" dengan halus (GSAP) setiap nilainya berubah
export default function CountUp({ value, duration = 0.6 }) {
  const ref = useRef(null);
  const state = useRef({ v: 0 });

  useEffect(() => {
    const target = Number(value) || 0;
    const tween = gsap.to(state.current, {
      v: target,
      duration,
      ease: 'power2.out',
      onUpdate: () => { if (ref.current) ref.current.textContent = Math.round(state.current.v).toLocaleString('id-ID'); },
    });
    return () => tween.kill();
  }, [value, duration]);

  return <span ref={ref}>0</span>;
}
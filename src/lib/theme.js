'use client';
import { useCallback, useEffect, useState } from 'react';

/**
 * Daftar tema warna. Mau tambah tema baru:
 *  1) tambah satu objek di THEMES (key harus sama dengan data-theme di CSS)
 *  2) salin blok `html[data-theme="rose"] { ... }` di globals.css, ganti key & warnanya
 */
export const THEMES = [
  { key: 'biru', label: 'Biru Langit', swatch: ['#78C6FF', '#9DD7FF', '#BCE7FF', '#EAF7FF'] },
  { key: 'navy', label: 'Navy Malam', swatch: ['#06141B', '#253745', '#4A5C6A', '#9BA8AB'] },
  { key: 'rose', label: 'Rose & Teal', swatch: ['#F7CBCA', '#B0D7D8', '#D5E5E5', '#5D6B6B'] },
  { key: 'hijau', label: 'Hijau Hutan', swatch: ['#0F2A1D', '#375534', '#6B9071', '#AEC3B0'] },
];

export const DEFAULT_THEME = 'biru';
export const THEME_STORAGE_KEY = 'app-theme';
const EVENT = 'app-theme-change';

function readTheme() {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    if (THEMES.some((x) => x.key === t)) return t;
  } catch {}
  return DEFAULT_THEME;
}

export function useTheme() {
  const [theme, setTheme] = useState(DEFAULT_THEME);

  useEffect(() => {
    const sync = () => setTheme(readTheme());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const choose = useCallback((key) => {
    if (!THEMES.some((x) => x.key === key)) return;
    document.documentElement.setAttribute('data-theme', key);
    try { localStorage.setItem(THEME_STORAGE_KEY, key); } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { theme, choose };
}

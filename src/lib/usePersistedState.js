import { useEffect, useState } from 'react';

/**
 * Seperti useState, tapi nilainya disimpan di localStorage browser.
 * Dipakai supaya filter tidak hilang saat pindah halaman / menu atau refresh.
 */
export function usePersistedState(key, initial, { toJSON = (v) => v, fromJSON = (v) => v } = {}) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return fromJSON(JSON.parse(raw));
    } catch {}
    return typeof initial === 'function' ? initial() : initial;
  });

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(toJSON(value))); } catch {}
  }, [key, value]); // eslint-disable-line react-hooks/exhaustive-deps

  return [value, setValue];
}
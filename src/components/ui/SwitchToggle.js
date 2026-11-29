'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Switch dua sisi dengan posisi tengah (= tidak ada pilihan).
 *   kiri  = options[0], kanan = options[1], tengah = value kosong
 * Klik sisi yang sedang aktif akan mengembalikan ke tengah.
 */
export default function SwitchToggle({ options, value, onChange }) {
  const [a, b] = options;
  const pos = value === a.value ? 'a' : value === b.value ? 'b' : 'none';
  const pick = (v) => onChange(value === v ? '' : v);

  // efek "melar" pada bulatan setiap kali posisi berubah
  const [moving, setMoving] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 440);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <div className="sw3" role="group" aria-label={`${a.label} atau ${b.label}`}>
      <button type="button" className={`sw3-label ${pos === 'a' ? 'on' : ''}`} aria-pressed={pos === 'a'} onClick={() => pick(a.value)}>{a.label}</button>

      <div className={`sw3-track ${pos === 'none' ? '' : 'on'}`} data-pos={pos}>
        <button type="button" className="sw3-hit l" tabIndex={-1} aria-label={a.label} onClick={() => pick(a.value)} />
        <button type="button" className="sw3-hit r" tabIndex={-1} aria-label={b.label} onClick={() => pick(b.value)} />
        <span className={`sw3-knob ${moving ? 'moving' : ''}`} />
      </div>

      <button type="button" className={`sw3-label ${pos === 'b' ? 'on' : ''}`} aria-pressed={pos === 'b'} onClick={() => pick(b.value)}>{b.label}</button>
    </div>
  );
}

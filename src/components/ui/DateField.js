'use client';
import { useRef } from 'react';
import { CalendarDays } from 'lucide-react';
import { fmtLong } from '@/lib/utils';

export default function DateField({ value, onChange, placeholder = 'Pilih tanggal' }) {
  const ref = useRef(null);
  const open = () => { try { ref.current.showPicker(); } catch { ref.current.focus(); } };
  return (
    <div className="datef" onClick={open} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <span className={value ? '' : 'ph'}>{value ? fmtLong(value) : placeholder}</span>
      <CalendarDays size={12} />
      <input ref={ref} type="date" value={value} onChange={(e) => onChange(e.target.value)} tabIndex={-1} />
    </div>
  );
}

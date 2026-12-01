'use client';
import './spo.css';
import { ChevronDown, Eye, Plus, RefreshCw, Search, SquarePen } from 'lucide-react';
import Dropdown from '@/components/ui/Dropdown';
import FilterDropdown from '@/components/ui/FilterDropdown';
import DateField from '@/components/ui/DateField';
import CountUp from '@/components/ui/CountUp';
import { AREA_OPTIONS } from '@/lib/config';

// kolom yang sama di semua halaman (diambil dari data file 1)
export const BASE_COLS = [
  { key: 'no_spo', label: 'NO SPO' },
  { key: 'tgl_spo', label: 'TGL SPO', type: 'date' },
  { key: 'nama_pemesan', label: 'NAMA PEMESAN', align: 'left', truncate: 200 },
  { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 280 },
  { key: 'oplah', label: 'OPLAH', type: 'num' },
  { key: 'deadline', label: 'DEADLINE', type: 'date' },
];

const OK = ['AMAN', 'CUKUP', 'COMPLETE', 'STOCK ROLL AMAN'];

export function StatusText({ value }) {
  if (!value) return null;
  return <span className={`stx ${OK.includes(value) ? 'ok' : 'bad'}`}>{value}</span>;
}

export function StatusEye({ value, onEye }) {
  return (
    <div className="st-eye">
      <StatusText value={value} />
      <button className="eye-btn" onClick={(e) => { e.stopPropagation(); onEye(); }} aria-label="Lihat detail" title="Lihat detail"><Eye size={13} /></button>
    </div>
  );
}

export function NoteCell({ text, placeholder, onEdit }) {
  return (
    <div className="cp-cell">
      <button className="icon-edit" onClick={(e) => { e.stopPropagation(); onEdit(); }} aria-label="Edit" title="Edit"><SquarePen size={16} /></button>
      {text ? <span className="cp-text" title={text}>{text}</span> : placeholder ? <span className="cell-ph">{placeholder}</span> : null}
    </div>
  );
}

export function SpoStatCard({ tone, title, sub, count, unit = 'SPO', Icon, active, onClick, loading }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`card ${tone} ${active ? 'on' : ''}`} onClick={onClick} aria-pressed={onClick ? !!active : undefined}>
      <div className="card-title">{title}</div>
      <div className="card-main">
        {loading ? <span className="sk sk-num" /> : <span className="card-num"><CountUp value={count} /> {unit}</span>}
        <Icon size={34} strokeWidth={1.4} />
      </div>
      <div className="card-sub">{sub}</div>
    </Tag>
  );
}

/** Bar filter yang sama di semua halaman SPO. row1Extra / row2Extra = kontrol tambahan khusus halaman. */
export function SpoFilterBar({ f, set, onReset, pemesanOpts, columns, cols, toggleCol, onUpload, row1Extra, row2Extra }) {
  const periodActive = !!(f.from || f.to);
  const resetBtn = <button className="reset" onClick={onReset}><RefreshCw size={14} /> RESET FILTER</button>;
  return (
    <div className="filterbar">
      <label className="search narrow">
        <Search size={16} />
        <input placeholder="No Spo, Nama Order, Pemesan,..." value={f.q} onChange={(e) => set({ q: e.target.value })} />
      </label>
      <div className="fgrid">
        <div className="frow">
          <FilterDropdown label="PEMESAN" options={pemesanOpts} value={f.pemesan} onChange={(v) => set({ pemesan: v })} minWidth={280} />
          <FilterDropdown label="AREA SALES" options={AREA_OPTIONS} value={f.area} onChange={(v) => set({ area: v })} />
          <Dropdown
            renderTrigger={({ open, toggle }) => (
              <button className={`fbtn ${open ? 'open' : ''}`} onClick={toggle}>PILIH KOLOM <ChevronDown size={14} /></button>
            )}
          >
            {() => (
              <div className="col-grid">
                {columns.map((c) => (
                  <button key={c.key} className={`pill ${cols.has(c.key) ? 'sel' : 'off'}`} onClick={() => toggleCol(c.key)}>{c.label}</button>
                ))}
              </div>
            )}
          </Dropdown>
          {row1Extra}
          {onUpload ? (
            <button className="btn-green" onClick={onUpload}><Plus size={15} /> UPLOAD DATA</button>
          ) : resetBtn}
        </div>
        <div className="frow">
          {row2Extra}
          {onUpload && resetBtn}
          <span className="period-label">{periodActive && <i className="dot" />}PERIODE SPO</span>
          <DateField value={f.from} onChange={(v) => set({ from: v })} />
          <span className="sd">s/d</span>
          <DateField value={f.to} onChange={(v) => set({ to: v })} />
        </div>
      </div>
    </div>
  );
}
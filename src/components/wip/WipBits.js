'use client';
import './wip.css';
import { Check, ChevronDown, Flame, RefreshCw, Search } from 'lucide-react';
import Dropdown from '@/components/ui/Dropdown';
import FilterDropdown from '@/components/ui/FilterDropdown';
import DateField from '@/components/ui/DateField';
import CountUp from '@/components/ui/CountUp';
import { AREA_OPTIONS, FINISHING_OPTIONS } from '@/lib/config';
import { TIER_USIA_OPTIONS } from '@/lib/wip';
import { fmtDate, fmtNum, todayISO } from '@/lib/utils';

/** Kartu KPI (klik untuk menyaring tabel). Satuan default: SPO */
export function WipStatCard({ tone = 'blue', title, sub, count, unit = 'SPO', Icon, active, onClick, loading }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`card ${tone} ${active ? 'on' : ''}`} onClick={onClick} aria-pressed={onClick ? !!active : undefined}>
      <div className="card-title">{title}</div>
      <div className="card-main">
        {loading ? <span className="sk sk-num" /> : <span className="card-num"><CountUp value={count} /> {unit}</span>}
        <Icon size={32} strokeWidth={1.4} />
      </div>
      <div className="card-sub" title={sub}>{sub}</div>
    </Tag>
  );
}

/** Angka umur WIP (hari) + penanda RP bila dihitung dari TGL. RP */
export function WipAgeBadge({ row }) {
  const days = Number(row.umur_wip ?? 0);
  const tone = days > 365 ? 'extreme' : days > 90 ? 'high' : days >= 60 ? 'warn' : 'ok';
  const tip = row.sumber_umur === 'RP'
    ? `Umur (hari) dihitung dari TGL. RP ${fmtDate(row.tgl_rp)} karena kertas pertama belum keluar`
    : row.tgl_kertas_pertama ? `Umur (hari) dihitung dari kertas pertama ${fmtDate(row.tgl_kertas_pertama)}` : '';
  return (
    <span className="wip-age-wrap" title={tip}>
      <span className={`wip-age ${tone}`}>{fmtNum(days)}</span>
      {row.sumber_umur === 'RP' && <span className="wip-age-src">RP</span>}
    </span>
  );
}

export function WipKategoriBadge({ value }) {
  if (!value || value === '?') return <span className="wip-kat empty">{value || '-'}</span>;
  const up = String(value).toUpperCase();
  let cls = 'prod';
  if (up === 'BATAL SPO') cls = 'batal';
  else if (up === 'CLOSE') cls = 'close';
  else if (up === 'PARAMITHA') cls = 'paramitha';
  else if (up.includes('TGG') || up.includes('RETUR') || up.includes('JAKET') || up.includes('ANTRI')) cls = 'wait';
  return <span className={`wip-kat ${cls}`}>{value}</span>;
}

/** Status komponen: -, PROSES, V */
export function WipPartBadge({ value, off }) {
  if (off || !value || value === '-') return <span className="wip-part dash">-</span>;
  const up = String(value).toUpperCase();
  if (up === 'V' || up === 'SELESAI') return <span className="wip-part done">V</span>;
  return <span className="wip-part proc">{value}</span>;
}

export function WipKurangCell({ value, persen }) {
  const n = Number(value ?? 0);
  if (n >= 0) return <span className="wip-kurang zero">0</span>;
  return <span className={`wip-kurang ${Number(persen ?? 0) <= 2 ? 'tiny' : ''}`}>{fmtNum(n)}</span>;
}

export function WipTargetCell({ row }) {
  if (row.target_selesai) {
    return <span className={`wip-target-date ${row.target_selesai < todayISO() ? 'late' : ''}`}>{fmtDate(row.target_selesai)}</span>;
  }
  if (row.target_ket) return <span className="wip-target-ket" title={row.target_ket}>{row.target_ket}</span>;
  return <span className="wip-part dash">-</span>;
}

/** Tombol penanda di tabel (Urgent / Pengajuan Close) */
export function WipFlagButton({ kind = 'urgent', checked, onClick, disabled }) {
  const isUrgent = kind === 'urgent';
  return (
    <button
      type="button"
      className={`wip-flag ${kind} ${checked ? 'on' : ''}`}
      disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={checked ? 'Klik untuk membatalkan' : isUrgent ? 'Tandai SPO Urgent' : 'Tandai Pengajuan Close'}
    >
      {isUrgent
        ? <><Flame size={12} /> {checked ? 'URGENT' : 'Urgent'}</>
        : checked ? <><Check size={12} strokeWidth={2.6} /> V</> : 'Ajukan'}
    </button>
  );
}

/** Filter progres utama: pilih beberapa, lalu tampilkan saja / sembunyikan */
export function ProgresFilter({ options, mode = 'show', values = [], onChange }) {
  const active = values.length > 0;
  const toggle = (v) => onChange({ progMode: mode, progVals: values.includes(v) ? values.filter((x) => x !== v) : [...values, v] });
  return (
    <Dropdown
      renderTrigger={({ open, toggle: tg }) => (
        <button
          type="button"
          className={`fbtn ${open ? 'open' : ''}`}
          onClick={tg}
          title={active ? `Progres: ${mode === 'hide' ? 'Sembunyikan' : 'Tampilkan'} ${values.length}` : undefined}
        >
          {active && <i className="dot" />}
          <span className="fbtn-text">PROGRES</span>
          <ChevronDown size={14} />
        </button>
      )}
    >
      {() => (
        <div className="wip-prog-panel">
          <div className="seg wip-prog-seg">
            <button type="button" className={mode === 'show' ? 'on ok' : ''} onClick={() => onChange({ progMode: 'show', progVals: values })}>TAMPILKAN</button>
            <button type="button" className={mode === 'hide' ? 'on bad' : ''} onClick={() => onChange({ progMode: 'hide', progVals: values })}>SEMBUNYIKAN</button>
          </div>
          <div className="wip-prog-list">
            {options.length === 0 && <div className="empty">Belum ada data</div>}
            {options.map((o) => {
              const on = values.includes(o);
              return (
                <button type="button" key={o} className={`wip-prog-item ${on ? 'on' : ''} ${mode}`} onClick={() => toggle(o)}>
                  <span className="box">{on && <Check size={11} strokeWidth={3} />}</span>
                  {o}
                </button>
              );
            })}
          </div>
          {active && <button type="button" className="wip-prog-clear" onClick={() => onChange({ progMode: mode, progVals: [] })}>Bersihkan pilihan</button>}
        </div>
      )}
    </Dropdown>
  );
}

/**
 * Filter bar halaman WIP. Bagian yang tidak diberi props tidak ditampilkan.
 * showTier, showPeriod: true/false;  kategoriOpts: dropdown progres (pilih satu);  progresSlot: kontrol progres custom
 */
export function WipFilterBar({
  f, set, onReset, pemesanOpts, columns, cols, toggleCol,
  showTier = false, showFinishing = false, showPeriod = false, kategoriOpts, progresSlot, row1Extra, row2Extra,
}) {
  const periodActive = !!(f.from || f.to);
  const hasRow2 = showPeriod || row2Extra;
  const finishingDrop = showFinishing ? (
    <FilterDropdown label="FINISHING" options={FINISHING_OPTIONS} value={f.finishing} onChange={(v) => set({ finishing: v })} />
  ) : null;
  return (
    <div className="filterbar">
      <label className="search narrow">
        <Search size={16} />
        <input placeholder="No. SUBRPO, No SPO, Nama Order, Pemesan..." value={f.q} onChange={(e) => set({ q: e.target.value })} />
      </label>

      <div className="fgrid">
        <div className="frow">
          {showTier && <FilterDropdown label="USIA WIP" options={TIER_USIA_OPTIONS} value={f.tier} onChange={(v) => set({ tier: v })} />}
          {kategoriOpts && <FilterDropdown label="PROGRES" options={kategoriOpts} value={f.kategori} onChange={(v) => set({ kategori: v })} minWidth={230} />}
          {progresSlot}
          <FilterDropdown label="AREA SALES" options={AREA_OPTIONS} value={f.area} onChange={(v) => set({ area: v })} />
          {!hasRow2 && finishingDrop}
          <FilterDropdown label="PEMESAN" options={pemesanOpts} value={f.pemesan} onChange={(v) => set({ pemesan: v })} minWidth={260} />
          <Dropdown
            align="right"
            renderTrigger={({ open, toggle }) => (
              <button type="button" className={`fbtn ${open ? 'open' : ''}`} onClick={toggle}>PILIH KOLOM <ChevronDown size={14} /></button>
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
          <button className="reset" onClick={onReset}><RefreshCw size={14} /> RESET</button>
        </div>

        {hasRow2 && (
          <div className="frow">
            {row2Extra}
            {finishingDrop}
            {showPeriod && (
              <>
                <span className="period-label">{periodActive && <i className="dot" />}PERIODE RP</span>
                <DateField value={f.from} onChange={(v) => set({ from: v })} />
                <span className="sd">s/d</span>
                <DateField value={f.to} onChange={(v) => set({ to: v })} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

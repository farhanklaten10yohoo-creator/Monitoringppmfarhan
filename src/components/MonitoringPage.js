'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, RefreshCw, ChevronDown, CircleX, CircleAlert, CircleCheck, Pencil, EyeOff, X, Trash2, RefreshCcw, Package, ArrowUp, ArrowDown, ArrowUpDown, FileSpreadsheet } from 'lucide-react';
import SwitchToggle from '@/components/ui/SwitchToggle';
import { loadMonitoringData, deleteProgress, getOrderExtraInfo } from '@/lib/data';
import { enrich, fmtDate, fmtNum, fmtUpdate, todayISO } from '@/lib/utils';
import { exportToExcel } from '@/lib/exportExcel';
import { useSmoothScroll } from '@/lib/useSmoothScroll';
import CountUp from '@/components/ui/CountUp';
import { AREA_OPTIONS, FINISHING_OPTIONS, JENIS_OPTIONS, TABLE_COLUMNS } from '@/lib/config';
import { usePersistedState } from '@/lib/usePersistedState';
import Dropdown from '@/components/ui/Dropdown';
import DateField from '@/components/ui/DateField';
import ProgressModal from '@/components/modals/ProgressModal';

// Aturan kartu: dipakai untuk menghitung jumlah SPO sekaligus untuk memfilter tabel
const isLate = (r) => (r.barang_jadi || 0) === 0 && r.diff !== null && r.diff < 0 && r.keterangan !== 'B';
const isToday = (r) => r.diff === 0 && r.keterangan !== 'B';
const isSent = (r) => (r.kirim || 0) > 0;
const CARD_RULES = { late: isLate, today: isToday, sent: isSent };

const SKELETON_ROWS = Array.from({ length: 12 }, (_, i) => i);
const SK_W = { nama_order: 230, pemesan: 150, no_spo: 100, status_dl: 90, progress: 110 };

const EMPTY = { q: '', area: '', finishing: '', jenis: '', from: '', to: '', fisik: '', hideH: false, hideB: false, stock: false, card: '' };

function FilterDropdown({ label, options, value, onChange }) {
  return (
    <Dropdown
      renderTrigger={({ open, toggle }) => (
        <button className={`fbtn ${open ? 'open' : ''}`} onClick={toggle}>
          {value && <i className="dot" />}
          {value || label}
          <ChevronDown size={14} />
        </button>
      )}
    >
      {({ close }) => (
        <div className="pill-list">
          {options.map((o) => (
            <button key={o} className={`pill ${value === o ? 'sel' : ''}`} onClick={() => { onChange(value === o ? '' : o); close(); }}>
              {o}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  );
}

function StatCard({ tone, title, sub, count, Icon, active, onClick, loading }) {
  return (
    <button className={`card ${tone} ${active ? 'on' : ''}`} onClick={onClick} aria-pressed={active}>
      <div className="card-title">{title}</div>
      <div className="card-main">
        {loading ? <span className="sk sk-num" /> : <span className="card-num"><CountUp value={count} /> SPO</span>}
        <Icon size={34} strokeWidth={1.4} />
      </div>
      <div className="card-sub">{sub}</div>
    </button>
  );
}

const SPO_OK = new Set(['AMAN', 'CUKUP']);

function InfoCard({ row, extra, extraLoading, onClose, onDelete }) {
  if (!row) {
    return <div className="info-card empty">Klik salah satu baris SPO di tabel untuk melihat informasinya di sini</div>;
  }
  const ket = row.keterangan === 'H' ? 'HOLD' : row.keterangan === 'B' ? 'BATAL' : '';
  const stats = [
    ['Barang Jadi', row.barang_jadi],
    ['Kirim', row.kirim],
    ['KL Oplah', row.kl_oplah],
    ['Sisa Stock', row.sisa_stok],
  ];
  const spo = extra?.spo;
  const spoItems = [
    ['File', spo?.status_file],
    ['Bahan Kertas', spo?.status_kertas],
    ['Bahan Penunjang', spo?.status_bp],
  ];
  const btKategori = extra?.btKategori || [];
  return (
    <div className="info-card">
      <div className="info-top">
        <div className="info-id">
          <div className="info-spo-row">
            <div className="info-spo">{row.no_spo}</div>
            <span className={`info-prog-hl ${row.progress ? '' : 'empty'}`} title={row.progress || 'Belum ada progres'}>
              {row.progress || 'Belum ada progres'}
            </span>
          </div>
          <div className="info-name" title={row.nama_order}>{row.nama_order}</div>
        </div>
        <div className="info-oplah"><small>OPLAH</small><b>{fmtNum(row.oplah ?? 0)}</b></div>
        <button className="info-x" onClick={onClose} aria-label="Tutup info"><X size={14} /></button>
      </div>
      <div className="info-stats dyn">
        {stats.map(([label, v]) => (
          <div key={label}><small>{label}</small><b>{fmtNum(v ?? 0)}</b></div>
        ))}
        {spoItems.map(([label, val]) => {
          const text = extraLoading ? '…' : (val || '-');
          const cls = val ? (SPO_OK.has(val) ? 'ok' : 'bad') : 'muted';
          return (
            <div key={label}>
              <small>{label}</small>
              <b className={cls}>{text}</b>
            </div>
          );
        })}
      </div>
      {(row.status_dl || ket || btKategori.length > 0) && (
        <div className="info-foot">
          {row.status_dl && <span className={`st ${row.tone}`}>{row.status_dl}</span>}
          {ket && <span className={`badge ${row.keterangan}`}>{ket}</span>}
          {btKategori.map((kat) => (
            <span key={kat} className="info-bt">
              <Package size={11} /> {kat} sudah datang
            </span>
          ))}
        </div>
      )}
      {(row.progress || row.keterangan) && (
        <div className="info-meta">
          {row.progress_updated_at && (
            <span className="info-upd"><RefreshCcw size={10} /> Last Update on {fmtUpdate(row.progress_updated_at)}</span>
          )}
          <button className="info-del" onClick={onDelete} title="Hapus progres dan keterangan SPO ini">
            <Trash2 size={12} /> Hapus progres
          </button>
        </div>
      )}
    </div>
  );
}

function renderCell(r, c) {
  const v = r[c.key];
  switch (c.type) {
    case 'date': return fmtDate(v);
    case 'num': return fmtNum(v);
    case 'status': return r.status_dl ? <span className={`st ${r.tone}`}>{r.status_dl}</span> : '';
    case 'ket': return v === 'H' ? 'HOLD' : v === 'B' ? 'BATAL' : '';
    default: return v ?? '';
  }
}

export default function MonitoringPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [f, setF] = usePersistedState('mon.filters', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('mon.cols', () => new Set(TABLE_COLUMNS.map((c) => c.key)), {
    toJSON: (v) => [...v],
    fromJSON: (v) => new Set(v),
  });
  const [page, setPage] = useState(1);
  const [size, setSize] = usePersistedState('mon.size', 25);
  const [sort, setSort] = usePersistedState('mon.sort', { key: '', dir: '' });
  const [showProg, setShowProg] = useState(false);
  const [selected, setSelected] = useState('');
  const [extraInfo, setExtraInfo] = useState(null);
  const [extraLoading, setExtraLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const scrollRef = useRef(null);
  useSmoothScroll(scrollRef);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setRows(await loadMonitoringData()); } catch (e) { setError(e.message || 'Gagal memuat data.'); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [f, size, sort]);

  async function removeProgress(row) {
    if (!window.confirm(`Hapus progres dan keterangan untuk SPO ${row.no_spo}?`)) return;
    try { await deleteProgress(row.no_spo); await load(); }
    catch (e) { window.alert(e.message || 'Gagal menghapus progres.'); }
  }

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  // klik judul kolom: naik -> turun -> kembali normal
  const toggleSort = (key) => setSort((p) => (p.key !== key ? { key, dir: 'asc' } : p.dir === 'asc' ? { key, dir: 'desc' } : { key: '', dir: '' }));
  const toggleCard = (k) => setF((p) => ({ ...p, card: p.card === k ? '' : k }));
  const data = useMemo(() => rows.map(enrich), [rows]);
  const selectedRow = useMemo(() => data.find((r) => r.no_spo === selected) || null, [data, selected]);

  useEffect(() => {
    const noSpo = selectedRow?.no_spo;
    if (!noSpo) { setExtraInfo(null); setExtraLoading(false); return; }
    let cancelled = false;
    setExtraLoading(true);
    setExtraInfo(null);
    getOrderExtraInfo(noSpo)
      .then((res) => { if (!cancelled) { setExtraInfo(res); setExtraLoading(false); } })
      .catch(() => { if (!cancelled) { setExtraInfo(null); setExtraLoading(false); } });
    return () => { cancelled = true; };
  }, [selectedRow?.no_spo]);


  const baseFiltered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return data.filter((r) => {
      if (q && !`${r.no_spo} ${r.nama_order} ${r.pemesan}`.toLowerCase().includes(q)) return false;
      if (f.area && r.area !== f.area) return false;
      if (f.finishing && r.finishing !== f.finishing) return false;
      if (f.jenis && r.jenis !== f.jenis) return false;
      if (f.hideH && r.keterangan === 'H') return false;
      if (f.hideB && r.keterangan === 'B') return false;
      if (f.stock && !((r.sisa_stok || 0) > 0)) return false;
      if (f.from && (!r.deadline || r.deadline < f.from)) return false;
      if (f.to && (!r.deadline || r.deadline > f.to)) return false;
      if (f.fisik === 'nihil' && (r.barang_jadi || 0) > 0) return false;
      if (f.fisik === 'parsial' && !((r.barang_jadi || 0) > 0)) return false;
      return true;
    });
  }, [data, f]);

  // Kartu dinamis: dihitung dari data yang lolos SEMUA filter yang menyala (kecuali kartu itu sendiri)
  const lateList = useMemo(() => baseFiltered.filter(isLate), [baseFiltered]);
  const todayList = useMemo(() => baseFiltered.filter(isToday), [baseFiltered]);
  const sentList = useMemo(() => baseFiltered.filter(isSent), [baseFiltered]);
  const filtered = useMemo(() => (f.card ? baseFiltered.filter(CARD_RULES[f.card]) : baseFiltered), [baseFiltered, f.card]);

  const sorted = useMemo(() => {
    const col = TABLE_COLUMNS.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const dir = sort.dir === 'desc' ? -1 : 1;
    const val = (r) => {
      const v = col.type === 'status' ? r.diff : r[col.key];
      if (v === null || v === undefined || v === '') return null;
      return col.type === 'num' ? Number(v) : v;
    };
    return [...filtered].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;   // data kosong selalu di bawah
      if (y === null) return -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x).localeCompare(String(y), 'id', { numeric: true, sensitivity: 'base' }) * dir;
    });
  }, [filtered, sort]);

  const initialLoading = loading && rows.length === 0;
  const totalPages = Math.max(1, Math.ceil(sorted.length / size));
  const cur = Math.min(page, totalPages);
  const start = (cur - 1) * size;
  const view = sorted.slice(start, start + size);
  const visibleCols = TABLE_COLUMNS.filter((c) => cols.has(c.key));
  async function exportExcel() {
    setExporting(true);
    try {
      const desc = [];
      if (f.q.trim()) desc.push(`Pencarian: "${f.q.trim()}"`);
      if (f.area) desc.push(`Area Sales: ${f.area}`);
      if (f.finishing) desc.push(`Finishing: ${f.finishing}`);
      if (f.jenis) desc.push(`Jenis Order: ${f.jenis}`);
      if (f.fisik) desc.push(`Barang jadi: ${f.fisik === 'nihil' ? 'Nihil' : 'Parsial'}`);
      if (f.from || f.to) desc.push(`Periode DL: ${f.from ? fmtDate(f.from) : '...'} s/d ${f.to ? fmtDate(f.to) : '...'}`);
      if (f.hideH) desc.push('Tanpa Hold (H)');
      if (f.hideB) desc.push('Tanpa Batal (B)');
      if (f.stock) desc.push('Hanya yang ada Stock');
      if (f.card) desc.push({ late: 'Kartu: SPO Terlambat', today: 'Kartu: SPO Hari Ini', sent: 'Kartu: SPO Terkirim' }[f.card]);
      const sc = TABLE_COLUMNS.find((c) => c.key === sort.key);
      if (sc) desc.push(`Urutan: ${sc.label} (${sort.dir === 'asc' ? 'naik' : 'turun'})`);

      const WIDTH = { no_spo: 18, nama_order: 46, pemesan: 30, progress: 36, status_dl: 18, keterangan: 12 };
      const TONE = { late: 'FFE11D1D', today: 'FFB07A00', ok: 'FF139A00' };
      const columns = visibleCols.map((c) => ({
        header: c.label,
        type: c.type === 'date' ? 'date' : c.type === 'num' ? 'num' : 'text',
        align: c.align === 'left' ? 'left' : c.type === 'num' ? 'right' : 'center',
        width: WIDTH[c.key],
        value: (r) => (c.type === 'status' ? r.status_dl : c.type === 'ket' ? (r.keterangan === 'H' ? 'HOLD' : r.keterangan === 'B' ? 'BATAL' : '') : r[c.key]),
        color: c.type === 'status' ? (r) => TONE[r.tone] : undefined,
      }));
      await exportToExcel({ title: 'REKAP MONITORING ORDER', filters: desc, columns, rows: sorted, filename: `Monitoring-Order_${todayISO()}.xlsx`, sheetName: 'Monitoring Order' });
    } catch (e) {
      window.alert(`Gagal membuat Excel: ${e.message || e}`);
    }
    setExporting(false);
  }

  const periodActive = !!(f.from || f.to);

  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <div className="mon">
      {/* ===== FILTER BAR ===== */}
      <div className="filterbar">
        <div className="search">
          <Search size={16} />
          <input placeholder="No Spo, Nama Order, Pemesan" value={f.q} onChange={(e) => set({ q: e.target.value })} />
        </div>

        <div className="fgrid">
          <div className="frow">
            <button className={`fbtn ${f.hideH ? 'on' : ''}`} onClick={() => set({ hideH: !f.hideH })} title="Sembunyikan SPO berstatus Hold">
              {f.hideH && <i className="dot" />}<EyeOff size={13} /> HIDE H
            </button>
            <button className={`fbtn ${f.hideB ? 'on' : ''}`} onClick={() => set({ hideB: !f.hideB })} title="Sembunyikan SPO berstatus Batal">
              {f.hideB && <i className="dot" />}<EyeOff size={13} /> HIDE B
            </button>
            <FilterDropdown label="AREA SALES" options={AREA_OPTIONS} value={f.area} onChange={(v) => set({ area: v })} />
            <FilterDropdown label="FINISHING" options={FINISHING_OPTIONS} value={f.finishing} onChange={(v) => set({ finishing: v })} />
            <FilterDropdown label="JENIS ORDER" options={JENIS_OPTIONS} value={f.jenis} onChange={(v) => set({ jenis: v })} />
            <button className="reset" onClick={() => setF(EMPTY)}><RefreshCw size={14} /> RESET FILTER</button>
          </div>

          <div className="frow">
            <SwitchToggle
              value={f.fisik}
              onChange={(v) => set({ fisik: v })}
              options={[{ value: 'nihil', label: 'NIHIL' }, { value: 'parsial', label: 'PARSIAL' }]}
            />

            <button className={`fbtn ${f.stock ? 'on' : ''}`} onClick={() => set({ stock: !f.stock })} title="Tampilkan hanya SPO yang punya stock">
              {f.stock && <i className="dot" />}<Package size={13} /> STOCK
            </button>

            <Dropdown
              renderTrigger={({ open, toggle }) => (
                <button className={`fbtn ${open ? 'open' : ''}`} onClick={toggle}>PILIH KOLOM <ChevronDown size={14} /></button>
              )}
            >
              {() => (
                <div className="col-grid">
                  {TABLE_COLUMNS.map((c) => (
                    <button key={c.key} className={`pill ${cols.has(c.key) ? 'sel' : 'off'}`} onClick={() => toggleCol(c.key)}>{c.label}</button>
                  ))}
                </div>
              )}
            </Dropdown>

            <span className="period-label">{periodActive && <i className="dot" />}PERIODE DL</span>
            <DateField value={f.from} onChange={(v) => set({ from: v })} />
            <span className="sd">s/d</span>
            <DateField value={f.to} onChange={(v) => set({ to: v })} />
          </div>
        </div>
      </div>

      {/* ===== KARTU ===== */}
      <div className="cards mon-cards">
        <StatCard tone="red" title="SPO Terlambat" sub="Jumlah SPO terlambat hari ini" count={lateList.length} active={f.card === 'late'} onClick={() => toggleCard('late')} Icon={CircleX} loading={initialLoading} />
        <StatCard tone="yellow" title="SPO HARI INI" sub="Jumlah SPO deadline hari ini" count={todayList.length} active={f.card === 'today'} onClick={() => toggleCard('today')} Icon={CircleAlert} loading={initialLoading} />
        <StatCard tone="green" title="SPO TERKIRIM" sub="Jumlah SPO yang sudah terkirim" count={sentList.length} active={f.card === 'sent'} onClick={() => toggleCard('sent')} Icon={CircleCheck} loading={initialLoading} />
        <InfoCard key={selectedRow?.no_spo || 'none'} row={selectedRow} extra={extraInfo} extraLoading={extraLoading} onClose={() => setSelected('')} onDelete={() => removeProgress(selectedRow)} />
        <div className="side-actions icon-only">
          <button
            className="xl-btn"
            onClick={exportExcel}
            disabled={exporting || sorted.length === 0}
            title={exporting ? 'Membuat file Excel...' : 'Export Excel (sesuai filter & kolom yang tampil)'}
            aria-label="Export Excel"
          >
            <FileSpreadsheet size={18} />
          </button>
          <button
            className="input-prog"
            onClick={() => setShowProg(true)}
            title="Input Progres"
            aria-label="Input Progres"
          >
            <Pencil size={17} />
          </button>
        </div>
      </div>

      {/* ===== TABEL ===== */}
      <div className="table-card">
        <div ref={scrollRef} className={`table-scroll ${loading && rows.length > 0 ? 'refreshing' : ''}`}>
          <table>
            <thead>
              <tr>
                {visibleCols.map((c) => {
                  const active = sort.key === c.key;
                  return (
                    <th key={c.key} className={`sortable ${active ? 'sorted' : ''}`} onClick={() => toggleSort(c.key)}
                      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      {c.label}
                      <span className={`sort-ic ${active ? 'on' : ''}`}>
                        {active ? (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {initialLoading && !error && SKELETON_ROWS.map((i) => (
                <tr key={`sk${i}`} className="skel-row">
                  {visibleCols.map((c) => (
                    <td key={c.key} className={c.align === 'left' ? 'left' : ''}><span className="sk sk-bar" style={{ width: SK_W[c.key] || 60 }} /></td>
                  ))}
                </tr>
              ))}
              {error && <tr><td colSpan={visibleCols.length} className="state err">{error}</td></tr>}
              {!loading && !error && view.length === 0 && <tr><td colSpan={visibleCols.length} className="state">Tidak ada data. Upload file di menu Input Sumda.</td></tr>}
              {view.map((r) => (
                <tr key={r.no_spo} className={selected === r.no_spo ? 'sel' : ''} onClick={() => setSelected((cur) => (cur === r.no_spo ? '' : r.no_spo))}>
                  {visibleCols.map((c) => (
                    <td key={c.key} className={c.type === 'num' ? 'num' : c.align === 'left' ? 'left' : ''}>
                      {c.truncate ? (
                        <div className="trunc" style={selected === r.no_spo ? undefined : { maxWidth: c.truncate }} title={String(r[c.key] ?? '')}>
                          {renderCell(r, c)}
                        </div>
                      ) : renderCell(r, c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span>{initialLoading ? 'Memuat data...' : sorted.length ? `${start + 1}–${Math.min(start + size, sorted.length)} dari ${sorted.length}` : '0 data'}</span>
          <div className="pager-ctl">
            <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
              {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n} / halaman</option>)}
            </select>
            <button disabled={cur <= 1} onClick={() => setPage(cur - 1)}>‹</button>
            <span>{cur} / {totalPages}</span>
            <button disabled={cur >= totalPages} onClick={() => setPage(cur + 1)}>›</button>
          </div>
        </div>
      </div>

      <ProgressModal open={showProg} rows={rows} initialSpo={selected} onClose={() => setShowProg(false)} onSaved={load} />
    </div>
  );
}
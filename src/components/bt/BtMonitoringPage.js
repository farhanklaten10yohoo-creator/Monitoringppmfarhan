'use client';
import './bt.css';
import { useEffect, useMemo, useState } from 'react';
import { Search, RefreshCw, ChevronDown, ClipboardList, CircleAlert, CircleCheck, FileSpreadsheet } from 'lucide-react';
import Dropdown from '@/components/ui/Dropdown';
import FilterDropdown from '@/components/ui/FilterDropdown';
import DataTable from '@/components/ui/DataTable';
import BtStatCard from './BtStatCard';
import { listBtMonitoring, friendlyError } from '@/lib/bt';
import { fmtDate, fmtNum, todayISO } from '@/lib/utils';
import { exportToExcel } from '@/lib/exportExcel';
import { usePersistedState } from '@/lib/usePersistedState';

const COLUMNS = [
  { key: 'no_spo', label: 'NO SPO' },
  { key: 'pemesan', label: 'PEMESAN', align: 'left', truncate: 180 },
  { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 280 },
  { key: 'oplah', label: 'OPLAH', type: 'num' },
  { key: 'kode_barang', label: 'KODE BARANG' },
  { key: 'nama_barang', label: 'NAMA BARANG', align: 'left', truncate: 240 },
  { key: 'jumlah_kedatangan', label: 'JUMLAH KEDATANGAN', type: 'num' },
  { key: 'digunakan', label: 'DIGUNAKAN', type: 'num' },
  {
    key: 'kekurangan', label: 'KEKURANGAN', type: 'num',
    render: (r) => (r.kekurangan === null || r.kekurangan === undefined ? '' : <span className={`st ${r.kekurangan > 0 ? 'late' : 'ok'}`}>{fmtNum(r.kekurangan)}</span>),
  },
  { key: 'sisa_barang', label: 'SISA BARANG', type: 'num' },
  { key: 'jenis_barang', label: 'JENIS BARANG' },
];

const EMPTY = { q: '', pemesan: '', jenis: '', card: '' };
const rowKey = (r) => `${r.no_spo}|${r.kode_barang}`;

export default function BtMonitoringPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [exporting, setExporting] = useState(false);
  const [f, setF] = usePersistedState('bt.mon.filters', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('bt.mon.cols', () => new Set(COLUMNS.map((c) => c.key)), {
    toJSON: (v) => [...v],
    fromJSON: (v) => new Set(v),
  });

  useEffect(() => {
    (async () => {
      try { setRows(await listBtMonitoring()); setError(''); } catch (e) { setError(friendlyError(e)); }
      setLoading(false);
    })();
  }, []);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleCard = (k) => setF((p) => ({ ...p, card: p.card === k ? '' : k }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  // dropdown terisi otomatis dari data
  const pemesanOpts = useMemo(() => [...new Set(rows.map((r) => r.pemesan).filter(Boolean))].sort(), [rows]);
  const jenisOpts = useMemo(() => [...new Set(rows.map((r) => r.jenis_barang).filter(Boolean))].sort(), [rows]);

  // hitungan kartu (per SPO)
  const stat = useMemo(() => {
    const m = new Map();
    for (const r of rows) {
      const s = m.get(r.no_spo) || { kurang: false, unknown: false };
      if (r.kekurangan === null || r.kekurangan === undefined) s.unknown = true;
      else if (r.kekurangan > 0) s.kurang = true;
      m.set(r.no_spo, s);
    }
    const kurang = new Set();
    const lengkap = new Set();
    m.forEach((s, k) => { if (s.kurang) kurang.add(k); else if (!s.unknown) lengkap.add(k); });
    return { total: m.size, kurang, lengkap };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !`${r.no_spo} ${r.nama_order} ${r.pemesan} ${r.kode_barang} ${r.nama_barang}`.toLowerCase().includes(q)) return false;
      if (f.pemesan && r.pemesan !== f.pemesan) return false;
      if (f.jenis && r.jenis_barang !== f.jenis) return false;
      if (f.card === 'kurang' && !stat.kurang.has(r.no_spo)) return false;
      if (f.card === 'lengkap' && !stat.lengkap.has(r.no_spo)) return false;
      return true;
    });
  }, [rows, f, stat]);

  const visibleCols = COLUMNS.filter((c) => cols.has(c.key));
  const initialLoading = loading && rows.length === 0;

  async function exportExcel() {
    setExporting(true);
    try {
      const desc = [];
      if (f.q.trim()) desc.push(`Pencarian: "${f.q.trim()}"`);
      if (f.pemesan) desc.push(`Pemesan: ${f.pemesan}`);
      if (f.jenis) desc.push(`Jenis Bahan: ${f.jenis}`);
      if (f.card) desc.push({ kurang: 'Kartu: Bahan Kurang', lengkap: 'Kartu: Bahan Lengkap' }[f.card]);

      const WIDTH = { no_spo: 18, pemesan: 30, nama_order: 46, nama_barang: 36, kode_barang: 16, jenis_barang: 18 };
      const columns = visibleCols.map((c) => ({
        header: c.label,
        type: c.type === 'num' ? 'num' : 'text',
        align: c.align === 'left' ? 'left' : c.type === 'num' ? 'right' : 'center',
        width: WIDTH[c.key],
        value: (r) => r[c.key],
        color: c.key === 'kekurangan' ? (r) => (r.kekurangan === null || r.kekurangan === undefined ? null : r.kekurangan > 0 ? 'FFE11D1D' : 'FF139A00') : undefined,
      }));
      await exportToExcel({ title: 'REKAP MONITORING BAHAN TITIP (BT)', filters: desc, columns, rows: filtered, filename: `Monitoring-BT_${todayISO()}.xlsx`, sheetName: 'Monitoring BT' });
    } catch (e) {
      window.alert(`Gagal membuat Excel: ${e.message || e}`);
    }
    setExporting(false);
  }

  return (
    <div className="mon">
      <div className="filterbar">
        <label className="search narrow">
          <Search size={16} />
          <input placeholder="No Spo, Nama Order, Pemesan,..." value={f.q} onChange={(e) => set({ q: e.target.value })} />
        </label>
        <div className="fgrid">
          <div className="frow">
            <FilterDropdown label="PEMESAN" options={pemesanOpts} value={f.pemesan} onChange={(v) => set({ pemesan: v })} minWidth={280} />
            <FilterDropdown label="JENIS BAHAN" options={jenisOpts} value={f.jenis} onChange={(v) => set({ jenis: v })} />
            <Dropdown
              renderTrigger={({ open, toggle }) => (
                <button className={`fbtn ${open ? 'open' : ''}`} onClick={toggle}>PILIH KOLOM <ChevronDown size={14} /></button>
              )}
            >
              {() => (
                <div className="col-grid">
                  {COLUMNS.map((c) => (
                    <button key={c.key} className={`pill ${cols.has(c.key) ? 'sel' : 'off'}`} onClick={() => toggleCol(c.key)}>{c.label}</button>
                  ))}
                </div>
              )}
            </Dropdown>
            <button className="reset" onClick={() => setF(EMPTY)}><RefreshCw size={14} /> RESET FILTER</button>
            <button className="xl-btn" onClick={exportExcel} disabled={exporting || filtered.length === 0} title="Unduh tabel (sesuai filter & kolom yang tampil) sebagai Excel">
              <FileSpreadsheet size={14} /> {exporting ? 'MEMBUAT...' : 'EXCEL'}
            </button>
          </div>
        </div>
      </div>

      <div className="cards">
        <BtStatCard tone="blue" title="TOTAL SPO" sub="Jumlah SPO yang memakai barang titipan" count={stat.total} Icon={ClipboardList} loading={initialLoading} />
        <BtStatCard tone="yellow" title="BAHAN KURANG" sub="Jumlah SPO kedatangan bahan masih kurang" count={stat.kurang.size} Icon={CircleAlert}
          active={f.card === 'kurang'} onClick={() => toggleCard('kurang')} loading={initialLoading} />
        <BtStatCard tone="green" title="BAHAN LENGKAP" sub="Jumlah SPO kedatangan bahan sudah lengkap" count={stat.lengkap.size} Icon={CircleCheck}
          active={f.card === 'lengkap'} onClick={() => toggleCard('lengkap')} loading={initialLoading} />
      </div>

      <DataTable sizeKey="bt.mon" columns={visibleCols} rows={filtered} loading={loading} error={error}
        rowKey={rowKey} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === rowKey(r) ? '' : rowKey(r)))}
        emptyText="Belum ada data. Input barang masuk di menu Input Barang." />
    </div>
  );
}
'use client';
import './spo.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, ClipboardList } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import { usePersistedState } from '@/lib/usePersistedState';
import { commonFilter, friendlyError, listSpoDashboard, uniqueSorted } from '@/lib/spo';
import { BASE_COLS, SpoFilterBar, SpoStatCard, StatusEye, StatusText } from './SpoBits';
import { SpoPreviewModal, SpoUploadModal } from './SpoModals';
import SpoInfoCard from './SpoInfoCard';

const EMPTY = { q: '', pemesan: '', area: '', from: '', to: '', status: '' };
const KEYS = [...BASE_COLS.map((c) => c.key), 'status_file', 'status_kertas', 'status_bp', 'critical_point', 'status_total'];

export default function SpoDashboardPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [preview, setPreview] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [f, setF] = usePersistedState('spo.dash.f', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('spo.dash.cols', () => new Set(KEYS), { toJSON: (v) => [...v], fromJSON: (v) => new Set(v) });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listSpoDashboard()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleStatus = (k) => setF((p) => ({ ...p, status: p.status === k ? '' : k }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const pemesanOpts = useMemo(() => uniqueSorted(rows, 'nama_pemesan'), [rows]);
  const base = useMemo(() => commonFilter(rows, f), [rows, f]); // kartu dinamis: ikut semua filter kecuali kartu itu sendiri
  const nComplete = useMemo(() => base.filter((r) => r.status_total === 'COMPLETE').length, [base]);
  const filtered = useMemo(() => {
    if (!f.status) return base;
    return base.filter((r) => r.status_total === (f.status === 'complete' ? 'COMPLETE' : 'INCOMPLETE'));
  }, [base, f.status]);

  const selectedRow = useMemo(() => rows.find((r) => r.no_spo === selected) || null, [rows, selected]);

  const open = (kind, r) => setPreview({ kind, no_spo: r.no_spo });
  const all = [
    ...BASE_COLS,
    { key: 'status_file', label: 'FILE', render: (r) => <StatusEye value={r.status_file} onEye={() => open('file', r)} /> },
    { key: 'status_kertas', label: 'BAHAN KERTAS', render: (r) => <StatusEye value={r.status_kertas} onEye={() => open('kertas', r)} /> },
    { key: 'status_bp', label: 'BAHAN PENUNJANG', render: (r) => <StatusEye value={r.status_bp} onEye={() => open('bp', r)} /> },
    { key: 'critical_point', label: 'CRITICAL POINT', align: 'left', truncate: 220 },
    { key: 'status_total', label: 'STATUS', render: (r) => <StatusText value={r.status_total} /> },
  ];
  const visible = all.filter((c) => cols.has(c.key));
  const initialLoading = loading && rows.length === 0;

  return (
    <div className="mon">
      <SpoFilterBar f={f} set={set} onReset={() => setF(EMPTY)} pemesanOpts={pemesanOpts} columns={all} cols={cols} toggleCol={toggleCol} onUpload={() => setShowUpload(true)} />

      <div className="cards">
        <SpoStatCard tone="blue" title="TOTAL SPO" sub="Jumlah SPO terpantau" count={base.length} Icon={ClipboardList} loading={initialLoading} />
        <SpoStatCard tone="green" title="TOTAL SPO COMPLETE" sub="Total SPO yang sudah lengkap" count={nComplete} Icon={CircleCheck}
          active={f.status === 'complete'} onClick={() => toggleStatus('complete')} loading={initialLoading} />
        <SpoStatCard tone="red" title="TOTAL SPO INCOMPLETE" sub="Total SPO yang masih kurang" count={base.length - nComplete} Icon={CircleAlert}
          active={f.status === 'incomplete'} onClick={() => toggleStatus('incomplete')} loading={initialLoading} />
        <SpoInfoCard key={selectedRow?.no_spo || 'none'} row={selectedRow} onClose={() => setSelected('')} />
      </div>

      <DataTable sizeKey="spo.dash" columns={visible} rows={filtered} loading={loading} error={error}
        rowKey={(r) => r.no_spo} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === r.no_spo ? '' : r.no_spo))}
        emptyText="Belum ada data. Klik UPLOAD DATA untuk mengunggah data SPO." />

      {preview && <SpoPreviewModal kind={preview.kind} no_spo={preview.no_spo} onClose={() => setPreview(null)} />}
      {showUpload && <SpoUploadModal kind="spo_data" onClose={() => setShowUpload(false)} onDone={load} />}
    </div>
  );
}
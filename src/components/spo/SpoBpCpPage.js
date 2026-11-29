'use client';
import './spo.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, SquarePen } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import { usePersistedState } from '@/lib/usePersistedState';
import { commonFilter, friendlyError, listSpoBpcp, saveCp, uniqueSorted } from '@/lib/spo';
import { BASE_COLS, NoteCell, SpoFilterBar } from './SpoBits';
import { BpAddModal, BpListModal, SpoNoteModal } from './SpoModals';

const EMPTY = { q: '', pemesan: '', area: '', from: '', to: '' };
const KEYS = [...BASE_COLS.map((c) => c.key), 'bp', 'critical_point'];

export default function SpoBpCpPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [bpAdd, setBpAdd] = useState(null);
  const [bpList, setBpList] = useState(null);
  const [cp, setCp] = useState(null);
  const [f, setF] = usePersistedState('spo.bpcp.f', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('spo.bpcp.cols', () => new Set(KEYS), { toJSON: (v) => [...v], fromJSON: (v) => new Set(v) });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listSpoBpcp()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const pemesanOpts = useMemo(() => uniqueSorted(rows, 'nama_pemesan'), [rows]);
  const filtered = useMemo(() => commonFilter(rows, f, (r) => r.critical_point || ''), [rows, f]);

  const summary = (r) => {
    if (r.bp_tidak_butuh) return <span className="cell-ph">Tidak butuh</span>;
    if (r.bp_total > 0) return <span className="cp-text">{r.bp_total} item · {r.bp_diusulkan} diusulkan</span>;
    return <span className="cell-ph">(Input Bahan penunjang )</span>;
  };

  const all = [
    ...BASE_COLS,
    {
      key: 'bp', label: 'BAHAN PENUNJANG', sortValue: (r) => r.bp_total,
      render: (r) => (
        <div className="bp-cell">
          <button className="icon-edit" onClick={(e) => { e.stopPropagation(); setBpAdd(r); }} aria-label="Tambah bahan penunjang" title="Tambah bahan penunjang"><SquarePen size={16} /></button>
          {summary(r)}
          <button className="eye-btn" onClick={(e) => { e.stopPropagation(); setBpList(r); }} aria-label="Lihat daftar" title="Lihat daftar"><Eye size={13} /></button>
        </div>
      ),
    },
    {
      key: 'critical_point', label: 'CRITICAL POINT', align: 'left', truncate: 260,
      render: (r) => <NoteCell text={r.critical_point} placeholder="Input Critical Point" onEdit={() => setCp(r)} />,
    },
  ];
  const visible = all.filter((c) => cols.has(c.key));

  return (
    <div className="mon">
      <SpoFilterBar f={f} set={set} onReset={() => setF(EMPTY)} pemesanOpts={pemesanOpts} columns={all} cols={cols} toggleCol={toggleCol} />

      <DataTable sizeKey="spo.bpcp" columns={visible} rows={filtered} loading={loading} error={error}
        rowKey={(r) => r.no_spo} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === r.no_spo ? '' : r.no_spo))}
        emptyText="Belum ada data. Upload data SPO di Dashboard." />

      {bpAdd && <BpAddModal row={bpAdd} onClose={() => setBpAdd(null)} onSaved={load} />}
      {bpList && <BpListModal row={bpList} onClose={() => setBpList(null)} onChanged={load} />}
      {cp && (
        <SpoNoteModal title="INPUT CRITICAL POINT" subtitle={cp.no_spo} placeholder="Tambah catatan keterangan...." initial={cp.critical_point || ''}
          onClose={() => setCp(null)}
          onSave={async (text) => { await saveCp({ no_spo: cp.no_spo, catatan: text }); await load(); }} />
      )}
    </div>
  );
}
'use client';
import './spo.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import DataTable from '@/components/ui/DataTable';
import FilterDropdown from '@/components/ui/FilterDropdown';
import { usePersistedState } from '@/lib/usePersistedState';
import { commonFilter, friendlyError, listSpoFile, saveKetFile, uniqueSorted } from '@/lib/spo';
import { BASE_COLS, NoteCell, SpoFilterBar } from './SpoBits';
import { SpoNoteModal, SpoUploadModal } from './SpoModals';

const EMPTY = { q: '', pemesan: '', area: '', from: '', to: '', statusFile: '' };
const KEYS = [...BASE_COLS.map((c) => c.key), 'pekerjaan', 'jenis_order', 'batas_materi', 'status_file', 'keterangan'];
const rowKey = (r) => `${r.no_spo}|${r.pekerjaan}`;

export default function SpoFilePage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [note, setNote] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [f, setF] = usePersistedState('spo.file.f', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('spo.file.cols', () => new Set(KEYS), { toJSON: (v) => [...v], fromJSON: (v) => new Set(v) });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listSpoFile()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const pemesanOpts = useMemo(() => uniqueSorted(rows, 'nama_pemesan'), [rows]);
  const statusOpts = useMemo(() => [...uniqueSorted(rows, 'status_file'), 'KOSONG'], [rows]);
  const filtered = useMemo(() => commonFilter(rows, f, (r) => r.pekerjaan).filter((r) => {
    if (!f.statusFile) return true;
    return f.statusFile === 'KOSONG' ? !r.status_file : r.status_file === f.statusFile;
  }), [rows, f]);

  const all = [
    ...BASE_COLS,
    { key: 'pekerjaan', label: 'PEKERJAAN' },
    { key: 'jenis_order', label: 'JENIS ORDER' },
    { key: 'batas_materi', label: 'BATAS MATERI', type: 'date' },
    { key: 'status_file', label: 'STATUS FILE' },
    {
      key: 'keterangan', label: 'KETERANGAN', align: 'left', truncate: 240,
      render: (r) => <NoteCell text={r.keterangan} onEdit={() => setNote(r)} />,
    },
  ];
  const visible = all.filter((c) => cols.has(c.key));

  return (
    <div className="mon">
      <SpoFilterBar f={f} set={set} onReset={() => setF(EMPTY)} pemesanOpts={pemesanOpts} columns={all} cols={cols} toggleCol={toggleCol}
        onUpload={() => setShowUpload(true)}
        row2Extra={<FilterDropdown label="STATUS FILE" options={statusOpts} value={f.statusFile} onChange={(v) => set({ statusFile: v })} />} />

      <DataTable sizeKey="spo.file" columns={visible} rows={filtered} loading={loading} error={error}
        rowKey={rowKey} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === rowKey(r) ? '' : rowKey(r)))}
        emptyText="Belum ada data. Upload data SPO di Dashboard dan data file di sini." />

      {note && (
        <SpoNoteModal title="KETERANGAN" subtitle={`${note.no_spo} · ${note.pekerjaan}`} placeholder="Tambah catatan keterangan...." initial={note.keterangan || ''}
          onClose={() => setNote(null)}
          onSave={async (text) => { await saveKetFile({ no_spo: note.no_spo, pekerjaan: note.pekerjaan, catatan: text }); await load(); }} />
      )}
      {showUpload && <SpoUploadModal kind="spo_file" onClose={() => setShowUpload(false)} onDone={load} />}
    </div>
  );
}
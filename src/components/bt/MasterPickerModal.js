'use client';
import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import SearchInput from '@/components/ui/SearchInput';
import { listMaster, friendlyError } from '@/lib/bt';
import MasterAddModal from './MasterAddModal';

const COLUMNS = [
  { key: 'pick', label: 'PILIH', type: 'pick' },
  { key: 'kategori', label: 'KATEGORI BARANG' },
  { key: 'kode_barang', label: 'KODE BARANG' },
  { key: 'nama_barang', label: 'NAMA BARANG', align: 'left', truncate: 220 },
];

export default function MasterPickerModal({ onClose, onPick }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  async function load() {
    setLoading(true);
    try { setRows(await listMaster()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? rows.filter((r) => `${r.kategori} ${r.kode_barang} ${r.nama_barang}`.toLowerCase().includes(s)) : rows;
  }, [rows, q]);

  return (
    <>
      <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal wide">
          <div className="modal-head">
            <h3>INPUT MASTER BARANG</h3>
            <button className="x-btn" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
          </div>

          <div className="m-head-row">
            <button className="btn-green big" onClick={() => setShowAdd(true)}><Plus size={18} /> TAMBAH</button>
            <SearchInput className="m-search" iconSize={18} placeholder="Pencarian kode barang" value={q} onChange={setQ} />
          </div>

          <DataTable plain fixedSize={8} columns={COLUMNS} rows={filtered} loading={loading} error={error}
            rowKey={(r) => r.id} pickedKey={picked?.id} onPick={(r) => setPicked((p) => (p?.id === r.id ? null : r))}
            emptyText="Belum ada master barang. Klik TAMBAH." />

          <div className="modal-actions">
            <button className="btn-cancel" onClick={onClose}>Batal</button>
            <button className="btn-grad btn-ok" disabled={!picked} onClick={() => { onPick(picked); onClose(); }}>Simpan</button>
          </div>
        </div>
      </div>

      {showAdd && (
        <MasterAddModal masterRows={rows} onClose={() => setShowAdd(false)} onSaved={async () => { await load(); }} />
      )}
    </>
  );
}

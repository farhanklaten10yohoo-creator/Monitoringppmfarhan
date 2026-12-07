'use client';
import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import SearchInput from '@/components/ui/SearchInput';
import { listKategori, friendlyError } from '@/lib/bt';
import KategoriAddModal from './KategoriAddModal';

const COLUMNS = [
  { key: 'pick', label: 'PILIH', type: 'pick' },
  { key: 'kode', label: 'KODE KATEGORI' },
  { key: 'nama', label: 'NAMA KATEGORI' },
];

export default function KategoriPickerModal({ onClose, onPick }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  async function load() {
    setLoading(true);
    try { setRows(await listKategori()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? rows.filter((r) => `${r.kode} ${r.nama}`.toLowerCase().includes(s)) : rows;
  }, [rows, q]);

  return (
    <>
      <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal wide">
          <div className="modal-head">
            <h3>INPUT KATEGORI BARANG</h3>
            <button className="x-btn" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
          </div>

          <div className="m-head-row">
            <button className="btn-green big" onClick={() => setShowAdd(true)}><Plus size={18} /> TAMBAH</button>
            <SearchInput className="m-search" iconSize={18} placeholder="Pencarian kategori" value={q} onChange={setQ} />
          </div>

          <DataTable plain fixedSize={8} columns={COLUMNS} rows={filtered} loading={loading} error={error}
            rowKey={(r) => r.id} pickedKey={picked?.id} onPick={(r) => setPicked((p) => (p?.id === r.id ? null : r))}
            emptyText="Belum ada kategori. Klik TAMBAH." />

          <div className="modal-actions">
            <button className="btn-cancel" onClick={onClose}>Batal</button>
            <button className="btn-grad btn-ok" disabled={!picked} onClick={() => { onPick(picked); onClose(); }}>Simpan</button>
          </div>
        </div>
      </div>

      {showAdd && (
        <KategoriAddModal onClose={() => setShowAdd(false)} onSaved={async (k) => { await load(); setPicked(k); }} />
      )}
    </>
  );
}

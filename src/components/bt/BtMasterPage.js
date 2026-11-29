'use client';
import './bt.css';
import { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import { deleteMaster, listMaster, friendlyError } from '@/lib/bt';
import { usePersistedState } from '@/lib/usePersistedState';
import MasterAddModal from './MasterAddModal';
import RowActions from './RowActions';

const COLUMNS = [
  { key: 'kategori', label: 'KATEGORI BARANG' },
  { key: 'kode_barang', label: 'KODE BARANG' },
  { key: 'nama_barang', label: 'NAMA BARANG', align: 'left', truncate: 300 },
  { key: 'satuan', label: 'SATUAN' },
  { key: 'ukuran', label: 'UKURAN' },
];

export default function BtMasterPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = usePersistedState('bt.master.q', '');
  const [selected, setSelected] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);

  async function load() {
    setLoading(true);
    try { setRows(await listMaster()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function remove(r) {
    if (!window.confirm(`Hapus master barang ${r.kode_barang} - ${r.nama_barang}?`)) return;
    try {
      await deleteMaster(r.id);
      setSelected((s) => (s === r.id ? '' : s));
      await load();
    } catch (e) {
      window.alert(e.code === '23503'
        ? 'Master barang ini sudah dipakai di Input Barang, jadi tidak bisa dihapus. Hapus dulu data barang masuknya.'
        : friendlyError(e));
    }
  }

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? rows.filter((r) => `${r.kategori} ${r.kode_barang} ${r.nama_barang}`.toLowerCase().includes(s)) : rows;
  }, [rows, q]);

  const columns = [...COLUMNS, { key: 'aksi', label: 'AKSI', render: (r) => <RowActions onEdit={() => setEditing(r)} onDelete={() => remove(r)} /> }];

  return (
    <div className="mon">
      <div className="filterbar">
        <label className="search narrow"><Search size={16} /><input placeholder="Kategori, Kode, Nama Barang.." value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button className="btn-green right" onClick={() => setShowAdd(true)}><Plus size={18} /> TAMBAH<br />MASTER</button>
      </div>

      <DataTable sizeKey="bt.master" columns={columns} rows={filtered} loading={loading} error={error}
        rowKey={(r) => r.id} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === r.id ? '' : r.id))}
        emptyText="Belum ada master barang. Klik TAMBAH MASTER." />

      {(showAdd || editing) && (
        <MasterAddModal masterRows={rows} edit={editing} onClose={() => { setShowAdd(false); setEditing(null); }} onSaved={load} />
      )}
    </div>
  );
}

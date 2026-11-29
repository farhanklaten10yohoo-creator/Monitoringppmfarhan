'use client';
import './bt.css';
import { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import { deleteBarangMasuk, listBarangMasuk, friendlyError } from '@/lib/bt';
import { usePersistedState } from '@/lib/usePersistedState';
import BarangMasukModal from './BarangMasukModal';
import RowActions from './RowActions';

const COLUMNS = [
  { key: 'tanggal', label: 'TANGGAL KEDATANGAN', type: 'date' },
  { key: 'no_inputan', label: 'NO INPUTAN' },
  { key: 'no_spo', label: 'NO SPO' },
  { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 280 },
  { key: 'pemesan', label: 'PEMESAN', align: 'left', truncate: 180 },
  { key: 'kode_barang', label: 'KODE BARANG' },
  { key: 'nama_barang', label: 'NAMA BARANG', align: 'left', truncate: 240 },
  { key: 'satuan', label: 'SATUAN' },
  { key: 'jumlah', label: 'JUMLAH KEDATANGAN', type: 'num' },
];

export default function BtInputPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = usePersistedState('bt.input.q', '');
  const [selected, setSelected] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);

  async function load() {
    setLoading(true);
    try { setRows(await listBarangMasuk()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function remove(r) {
    if (!window.confirm(`Hapus input barang ${r.no_inputan} (${r.no_spo} - ${r.nama_barang})?\nJumlah kedatangan di Monitoring BT akan ikut berkurang.`)) return;
    try {
      await deleteBarangMasuk(r.id);
      setSelected((s) => (s === r.id ? '' : s));
      await load();
    } catch (e) { window.alert(friendlyError(e)); }
  }

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? rows.filter((r) => `${r.no_inputan} ${r.no_spo} ${r.nama_order} ${r.pemesan} ${r.kode_barang} ${r.nama_barang}`.toLowerCase().includes(s)) : rows;
  }, [rows, q]);

  const columns = [...COLUMNS, { key: 'aksi', label: 'AKSI', render: (r) => <RowActions onEdit={() => setEditing(r)} onDelete={() => remove(r)} /> }];

  return (
    <div className="mon">
      <div className="filterbar">
        <label className="search narrow"><Search size={16} /><input placeholder="No SPO, Pemesan, Kode, Nama Barang.." value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button className="btn-green right" onClick={() => setShowAdd(true)}><Plus size={18} /> INPUT BARANG<br />MASUK</button>
      </div>

      <DataTable sizeKey="bt.input" columns={columns} rows={filtered} loading={loading} error={error}
        rowKey={(r) => r.id} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === r.id ? '' : r.id))}
        emptyText="Belum ada barang masuk. Klik INPUT BARANG MASUK." />

      {(showAdd || editing) && (
        <BarangMasukModal existing={rows} edit={editing} onClose={() => { setShowAdd(false); setEditing(null); }} onSaved={load} />
      )}
    </div>
  );
}

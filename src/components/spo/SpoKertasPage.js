'use client';
import './spo.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, ClipboardList, Plus } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import { usePersistedState } from '@/lib/usePersistedState';
import { fmtNum } from '@/lib/utils';
import { commonFilter, friendlyError, listSpoKertas, saveKetKertas, uniqueSorted } from '@/lib/spo';
import { BASE_COLS, NoteCell, SpoFilterBar, SpoStatCard, StatusText } from './SpoBits';
import { SpoNoteModal, SpoStockAddModal, SpoUploadModal } from './SpoModals';

const EMPTY = { q: '', pemesan: '', area: '', from: '', to: '', status: '' };
const KEYS = [...BASE_COLS.map((c) => c.key), 'pekerjaan', 'kode_bahan', 'nama_kertas', 'kebutuhan', 'stock', 'bayangan', 'status_kertas', 'keterangan'];
const rowKey = (r) => `${r.no_spo}|${r.pekerjaan}|${r.kode_bahan}`;

export default function SpoKertasPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [note, setNote] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [stockModal, setStockModal] = useState(null);
  const [f, setF] = usePersistedState('spo.kertas.f', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('spo.kertas.cols.v2', () => new Set(KEYS), { toJSON: (v) => [...v], fromJSON: (v) => new Set(v) });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listSpoKertas()); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleStatus = (k) => setF((p) => ({ ...p, status: p.status === k ? '' : k }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const pemesanOpts = useMemo(() => uniqueSorted(rows, 'nama_pemesan'), [rows]);
  const { missingKodes, existingMap } = useMemo(() => {
    const miss = new Map();
    const exist = {};
    for (const r of rows) {
      if (!r.kode_bahan) continue;
      if (!exist[r.kode_bahan]) exist[r.kode_bahan] = { nama_kertas: r.nama_kertas || '', stock: r.stock };
      if (!r.nama_kertas) {
        const cur = miss.get(r.kode_bahan) || { kode_bahan: r.kode_bahan, sampleOrder: r.nama_order || '', count: 0 };
        cur.count += 1;
        miss.set(r.kode_bahan, cur);
      }
    }
    return {
      missingKodes: [...miss.values()].sort((a, b) => a.kode_bahan.localeCompare(b.kode_bahan)),
      existingMap: exist,
    };
  }, [rows]);
  const base = useMemo(() => commonFilter(rows, f, (r) => `${r.kode_bahan} ${r.nama_kertas} ${r.pekerjaan}`), [rows, f]);

  // kartu menghitung KODE BAHAN (bukan baris); ikut semua filter kecuali status
  const kode = useMemo(() => {
    const m = new Map();
    for (const r of base) {
      const s = m.get(r.kode_bahan) || { kurang: false };
      if (r.status_kertas === 'KURANG') s.kurang = true;
      m.set(r.kode_bahan, s);
    }
    let kurang = 0;
    m.forEach((s) => { if (s.kurang) kurang += 1; });
    return { total: m.size, kurang, cukup: m.size - kurang };
  }, [base]);

  const filtered = useMemo(() => {
    if (f.status === 'aman') return base.filter((r) => r.status_kertas !== 'KURANG');
    if (f.status === 'kurang') return base.filter((r) => r.status_kertas === 'KURANG');
    return base;
  }, [base, f.status]);

  const all = [
    ...BASE_COLS,
    { key: 'pekerjaan', label: 'PEKERJAAN' },
    { key: 'kode_bahan', label: 'KODE BAHAN' },
    {
      key: 'nama_kertas', label: 'NAMA KERTAS', align: 'left', truncate: 240,
      render: (r) => r.nama_kertas || (
        <button
          type="button"
          className="add-inline"
          onClick={(e) => { e.stopPropagation(); setStockModal({ kode: r.kode_bahan }); }}
          title="Tambahkan kode bahan & nama kertas secara manual"
        >
          <Plus size={12} /> Tambah nama
        </button>
      ),
    },
    { key: 'kebutuhan', label: 'KEBUTUHAN', type: 'num' },
    { key: 'stock', label: 'STOCK', type: 'num' },
    {
      key: 'bayangan', label: 'BAYANGAN', type: 'num',
      render: (r) => (r.bayangan === null || r.bayangan === undefined ? '' : (
        Number(r.bayangan) < 0 ? <span className="stx bad">{fmtNum(r.bayangan)}</span> : fmtNum(r.bayangan)
      )),
    },
    { key: 'status_kertas', label: 'STATUS', render: (r) => <StatusText value={r.status_kertas} /> },
    {
      key: 'keterangan', label: 'KETERANGAN', align: 'left', truncate: 240,
      render: (r) => <NoteCell text={r.keterangan} onEdit={() => setNote(r)} />,
    },
  ];
  const visible = all.filter((c) => cols.has(c.key));
  const initialLoading = loading && rows.length === 0;

  const addBtn = (
    <button
      type="button"
      className="btn-spo-add"
      onClick={() => setStockModal({ kode: '' })}
      title="Tambahkan kode bahan dan nama kertas secara manual"
    >
      <Plus size={15} /> TAMBAH KODE BAHAN
      {missingKodes.length > 0 && <span className="spo-add-badge">{missingKodes.length}</span>}
    </button>
  );

  return (
    <div className="mon">
      <SpoFilterBar f={f} set={set} onReset={() => setF(EMPTY)} pemesanOpts={pemesanOpts} columns={all} cols={cols} toggleCol={toggleCol}
        onUpload={() => setShowUpload(true)} row1Extra={addBtn} />

      <div className="cards">
        <SpoStatCard tone="blue" title="TOTAL KODE BAHAN" sub="Jumlah kode bahan digunakan" count={kode.total} unit="KODE" Icon={ClipboardList} loading={initialLoading} />
        <SpoStatCard tone="yellow" title="STOK BAHAN KURANG" sub="Jumlah stock kode bahan kurang" count={kode.kurang} unit="KODE" Icon={CircleAlert}
          active={f.status === 'kurang'} onClick={() => toggleStatus('kurang')} loading={initialLoading} />
        <SpoStatCard tone="green" title="STOCK BAHAN TERCUKUPI" sub="Jumlah stock kode bahan aman" count={kode.cukup} unit="KODE" Icon={CircleCheck}
          active={f.status === 'aman'} onClick={() => toggleStatus('aman')} loading={initialLoading} />
      </div>

      <DataTable sizeKey="spo.kertas" columns={visible} rows={filtered} loading={loading} error={error}
        rowKey={rowKey} selectedKey={selected} onSelect={(r) => setSelected((s) => (s === rowKey(r) ? '' : rowKey(r)))}
        emptyText="Belum ada data. Upload data SPO di Dashboard dan data stock di sini." />

      {note && (
        <SpoNoteModal title="KETERANGAN" subtitle={`${note.no_spo} · ${note.pekerjaan} · ${note.kode_bahan}`} placeholder="Tambah catatan keterangan...." initial={note.keterangan || ''}
          onClose={() => setNote(null)}
          onSave={async (text) => { await saveKetKertas({ no_spo: note.no_spo, pekerjaan: note.pekerjaan, kode_bahan: note.kode_bahan, catatan: text }); await load(); }} />
      )}
      {stockModal && (
        <SpoStockAddModal
          initialKode={stockModal.kode}
          missingKodes={missingKodes}
          existingMap={existingMap}
          onClose={() => setStockModal(null)}
          onSaved={load}
        />
      )}
      {showUpload && <SpoUploadModal kind="spo_stock" onClose={() => setShowUpload(false)} onDone={load} />}
    </div>
  );
}
'use client';
import './wip.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, FileSpreadsheet, Flame, Layers, Pencil, SquarePen } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import SwitchToggle from '@/components/ui/SwitchToggle';
import { usePersistedState } from '@/lib/usePersistedState';
import { exportToExcel } from '@/lib/exportExcel';
import { fmtDate, todayISO } from '@/lib/utils';
import {
  filterWipRows,
  friendlyWipError,
  isKomponenSiap,
  listWipMonitoring,
  progresOptions,
  setWipFlag,
  uniqueWipSorted,
} from '@/lib/wip';
import {
  ProgresFilter,
  WipAgeBadge,
  WipFilterBar,
  WipFlagButton,
  WipKategoriBadge,
  WipKurangCell,
  WipPartBadge,
  WipStatCard,
  WipTargetCell,
} from './WipBits';
import { WipProgressModal } from './WipModals';

const EMPTY = { q: '', pemesan: '', area: '', finishing: '', tier: '', progMode: 'show', progVals: [], spoMode: '', hideTanpaKertas: false, kurang5: false, from: '', to: '', card: '' };

const DEFAULT_KEYS = [
  'aksi', 'urgent', 'no_subrpo', 'no_spo', 'nama_order', 'umur_wip', 'kekurangan_bj', 'persen_kurang',
  'kategori_progres', 'target_selesai', 'detail_progres', 'pic', 'bm_diusulkan',
  'status_cover', 'status_shbd', 'status_isi', 'mesin_cetak_bm', 'catatan', 'pengajuan_close', 'status_closing',
];

/**
 * Halaman Pemenuhan Oplah. urgentOnly = true -> sub modul Pemenuhan Oplah Urgent
 * (hanya SPO yang ditandai Urgent, filter: search, area, pemesan, pilih kolom).
 */
export default function WipBmPage({ urgentOnly = false }) {
  const ns = urgentOnly ? 'wip.urgent' : 'wip.bm';
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [modalRow, setModalRow] = useState(null);
  const [busy, setBusy] = useState('');
  const [exporting, setExporting] = useState(false);

  const [f, setF] = usePersistedState(`${ns}.f`, EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState(`${ns}.cols`, () => new Set(DEFAULT_KEYS), {
    toJSON: (v) => [...v],
    fromJSON: (v) => new Set(v),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listWipMonitoring()); setError(''); } catch (e) { setError(friendlyWipError(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleCard = (k) => setF((p) => ({ ...p, card: p.card === k ? '' : k }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const scoped = useMemo(() => (urgentOnly ? rows.filter((r) => r.urgent) : rows), [rows, urgentOnly]);

  // halaman urgent memakai search, area, finishing, pemesan
  const fEff = useMemo(
    () => (urgentOnly ? { q: f.q, area: f.area, finishing: f.finishing, pemesan: f.pemesan } : f),
    [f, urgentOnly]
  );

  const pemesanOpts = useMemo(() => uniqueWipSorted(scoped, 'pemesan'), [scoped]);
  const progOpts = useMemo(() => progresOptions(scoped), [scoped]);

  const base = useMemo(() => filterWipRows(scoped, fEff), [scoped, fEff]);
  const siapList = useMemo(() => base.filter(isKomponenSiap), [base]);
  const tungguList = useMemo(() => base.filter((r) => !isKomponenSiap(r)), [base]);

  const filtered = f.card === 'wait' ? tungguList : f.card === 'ready' ? siapList : base;

  async function toggleFlag(r, field) {
    const next = !r[field];
    setBusy(`${r.no_subrpo}:${field}`);
    setRows((prev) => prev.map((x) => (x.no_subrpo === r.no_subrpo ? { ...x, [field]: next } : x)));
    try { await setWipFlag(r.no_subrpo, field, next); } catch (e) { setError(friendlyWipError(e)); await load(); }
    setBusy('');
  }

  const allCols = [
    {
      key: 'aksi', label: 'EDIT', sortable: false,
      render: (r) => (
        <button type="button" className="wip-row-edit" title="Input progres" onClick={(e) => { e.stopPropagation(); setModalRow(r.no_subrpo); }}>
          <SquarePen size={14} />
        </button>
      ),
    },
    {
      key: 'urgent', label: 'URGENT', sortValue: (r) => (r.urgent ? 1 : 0),
      render: (r) => <WipFlagButton kind="urgent" checked={!!r.urgent} disabled={busy === `${r.no_subrpo}:urgent`} onClick={() => toggleFlag(r, 'urgent')} />,
    },
    { key: 'no_subrpo', label: 'NO. SUBRPO' },
    { key: 'no_spo', label: 'NO SPO' },
    { key: 'pemesan', label: 'PEMESAN', align: 'left', truncate: 170 },
    { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 250 },
    { key: 'oplah', label: 'OPLAH', type: 'num' },
    { key: 'umur_wip', label: 'UMUR WIP', type: 'num', render: (r) => <WipAgeBadge row={r} /> },
    { key: 'kekurangan_bj', label: 'KURANG BJ', type: 'num', render: (r) => <WipKurangCell value={r.kekurangan_bj} persen={r.persen_kurang} /> },
    { key: 'persen_kurang', label: '%', type: 'num', render: (r) => `${Number(r.persen_kurang || 0).toFixed(1)}%` },
    { key: 'kategori_progres', label: 'PROGRES UTAMA', render: (r) => <WipKategoriBadge value={r.kategori_progres} /> },
    { key: 'target_selesai', label: 'TARGET SELESAI', sortValue: (r) => r.target_selesai || r.target_ket || '', render: (r) => <WipTargetCell row={r} /> },
    { key: 'detail_progres', label: 'DETAIL POSISI', align: 'left', truncate: 190 },
    { key: 'pic', label: 'PIC', align: 'left', truncate: 150 },
    { key: 'bm_diusulkan', label: 'USUL BM', sortValue: (r) => (r.bm_diusulkan ? 1 : 0), render: (r) => (r.bm_diusulkan ? <span className="wip-usul-cell">V</span> : <span className="wip-part dash">-</span>) },
    { key: 'status_cover', label: 'PELAPIS/COVER', render: (r) => <WipPartBadge value={r.status_cover} off={!r.bm_diusulkan} /> },
    { key: 'status_shbd', label: 'SHBD', render: (r) => <WipPartBadge value={r.status_shbd} off={!r.bm_diusulkan} /> },
    { key: 'status_isi', label: 'ISI', render: (r) => <WipPartBadge value={r.status_isi} off={!r.bm_diusulkan} /> },
    { key: 'mesin_cetak_bm', label: 'MESIN CETAK BM', align: 'left', truncate: 150 },
    { key: 'catatan', label: 'NOTE', align: 'left', truncate: 220 },
    {
      key: 'pengajuan_close', label: 'PENGAJUAN CLOSE', sortValue: (r) => (r.pengajuan_close ? 1 : 0),
      render: (r) => <WipFlagButton kind="close" checked={!!r.pengajuan_close} disabled={busy === `${r.no_subrpo}:pengajuan_close`} onClick={() => toggleFlag(r, 'pengajuan_close')} />,
    },
    { key: 'status_closing', label: 'STATUS CLOSING' },
  ];

  const visibleCols = allCols.filter((c) => cols.has(c.key));
  const initialLoading = loading && rows.length === 0;

  async function handleExport() {
    setExporting(true);
    try {
      const filters = [];
      if (f.card === 'wait') filters.push('Kartu: Tunggu Komponen');
      if (f.card === 'ready') filters.push('Kartu: Komponen Siap');
      if (!urgentOnly) {
        if (f.hideTanpaKertas) filters.push('Sembunyikan Kertas Pertama Kosong');
        if (f.spoMode === 'lengkap') filters.push('No SPO: Hanya Lengkap');
        if (f.spoMode === 'tidak') filters.push('No SPO: Hanya Tidak Lengkap (OL/EKS/dll)');
        if (f.tier) filters.push(`Usia: ${f.tier}`);
        if (f.progVals.length) filters.push(`Progres ${f.progMode === 'hide' ? 'disembunyikan' : 'ditampilkan'}: ${f.progVals.join(', ')}`);
        if (f.kurang5) filters.push('Kurang <= 5%');
      }
      if (f.area) filters.push(`Area: ${f.area}`);
      if (f.finishing) filters.push(`Finishing: ${f.finishing}`);
      if (f.pemesan) filters.push(`Pemesan: ${f.pemesan}`);
      if (f.q) filters.push(`Cari: "${f.q}"`);

      const columns = visibleCols.filter((c) => c.key !== 'aksi').map((c) => ({
        header: c.label,
        type: c.type === 'num' && c.key !== 'persen_kurang' ? 'num' : 'text',
        align: c.type === 'num' ? 'right' : c.align || 'center',
        value: (r) => {
          if (c.key === 'persen_kurang') return `${Number(r.persen_kurang || 0).toFixed(2)}%`;
          if (c.key === 'target_selesai') return r.target_selesai ? fmtDate(r.target_selesai) : r.target_ket || '';
          if (['urgent', 'pengajuan_close', 'bm_diusulkan'].includes(c.key)) return r[c.key] ? 'V' : '';
          if (['status_cover', 'status_shbd', 'status_isi'].includes(c.key)) return r.bm_diusulkan ? r[c.key] || '-' : '-';
          return r[c.key] ?? '';
        },
        color: (r) => (c.key === 'umur_wip' && Number(r.umur_wip || 0) > 90 ? 'FFC23535' : null),
      }));

      await exportToExcel({
        title: urgentOnly ? 'MONITORING USIA WIP — PEMENUHAN OPLAH URGENT' : 'MONITORING USIA WIP — PEMENUHAN OPLAH',
        filters,
        columns,
        rows: filtered,
        filename: `${urgentOnly ? 'WIP_Pemenuhan_Oplah_Urgent' : 'WIP_Pemenuhan_Oplah'}_${todayISO()}.xlsx`,
        sheetName: urgentOnly ? 'Oplah Urgent' : 'Pemenuhan Oplah',
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mon">
      {urgentOnly ? (
        <WipFilterBar
          f={f} set={set} onReset={() => setF(EMPTY)}
          pemesanOpts={pemesanOpts} columns={allCols} cols={cols} toggleCol={toggleCol}
          showFinishing
        />
      ) : (
        <WipFilterBar
          f={f} set={set} onReset={() => setF(EMPTY)}
          pemesanOpts={pemesanOpts} columns={allCols} cols={cols} toggleCol={toggleCol}
          showTier showFinishing showPeriod
          progresSlot={<ProgresFilter options={progOpts} mode={f.progMode} values={f.progVals} onChange={set} />}
          row1Extra={(
            <button type="button" className={`fbtn ${f.kurang5 ? 'on' : ''}`} onClick={() => set({ kurang5: !f.kurang5 })} title="Kekurangan oplah sampai 5%">
              KURANG &le; 5%
            </button>
          )}
          row2Extra={(
            <>
              <SwitchToggle
                value={f.spoMode}
                onChange={(v) => set({ spoMode: v })}
                options={[
                  { value: 'lengkap', label: 'SPO' },
                  { value: 'tidak', label: 'HANYA RP' },
                ]}
              />
              <button
                type="button"
                className={`fbtn ${f.hideTanpaKertas ? 'on' : ''}`}
                onClick={() => set({ hideTanpaKertas: !f.hideTanpaKertas })}
                title="Sembunyikan SPO yang kolom Kertas Pertama-nya kosong"
              >
                {f.hideTanpaKertas && <i className="dot" />}HIDE PKP: {f.hideTanpaKertas ? 'ON' : 'OFF'}
              </button>
            </>
          )}
        />
      )}

      <div className="cards">
        <WipStatCard
          tone={urgentOnly ? 'red' : 'blue'}
          title={urgentOnly ? 'TOTAL SPO URGENT' : 'TOTAL PEMENUHAN OPLAH'}
          sub={urgentOnly ? 'SPO yang ditandai urgent' : 'SPO aktif sesuai filter'}
          count={base.length}
          Icon={urgentOnly ? Flame : Layers}
          active={f.card === ''}
          onClick={() => set({ card: '' })}
          loading={initialLoading}
        />
        <WipStatCard
          tone="yellow" title="TUNGGU KOMPONEN" sub="BM belum diusulkan / komponen masih proses"
          count={tungguList.length} Icon={CircleAlert}
          active={f.card === 'wait'} onClick={() => toggleCard('wait')} loading={initialLoading}
        />
        <WipStatCard
          tone="green" title="KOMPONEN SIAP" sub="BM diusulkan & semua komponen V"
          count={siapList.length} Icon={CircleCheck}
          active={f.card === 'ready'} onClick={() => toggleCard('ready')} loading={initialLoading}
        />

        <div className="side-actions" style={{ marginLeft: 'auto' }}>
          <button className="xl-btn" onClick={handleExport} disabled={exporting || filtered.length === 0} title="Unduh tabel sesuai filter sebagai Excel">
            <FileSpreadsheet size={14} /> {exporting ? 'MEMBUAT...' : 'EXCEL'}
          </button>
          <button className="input-prog" onClick={() => setModalRow(selected || '')}>
            INPUT<br />PROGRES <Pencil size={15} />
          </button>
        </div>
      </div>

      <DataTable
        columns={visibleCols}
        rows={filtered}
        loading={loading}
        error={error}
        rowKey={(r) => r.no_subrpo}
        selectedKey={selected}
        onSelect={(r) => setSelected((cur) => (cur === r.no_subrpo ? '' : r.no_subrpo))}
        sizeKey={urgentOnly ? 'wip-urgent' : 'wip-bm'}
        emptyText={urgentOnly ? 'Belum ada SPO urgent. Tandai lewat tombol Urgent di Pemenuhan Oplah.' : 'Tidak ada data sesuai filter.'}
      />

      <WipProgressModal
        open={modalRow !== null}
        rows={rows}
        initialSubrpo={modalRow || ''}
        onClose={() => setModalRow(null)}
        onSaved={load}
      />
    </div>
  );
}

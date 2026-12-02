'use client';
import './wip.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleAlert, ClipboardList, Clock, FileSpreadsheet, Pencil, SquarePen } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import SwitchToggle from '@/components/ui/SwitchToggle';
import { usePersistedState } from '@/lib/usePersistedState';
import { exportToExcel } from '@/lib/exportExcel';
import { fmtDate, todayISO } from '@/lib/utils';
import {
  clearWipProgress,
  filterWipRows,
  friendlyWipError,
  isClosedRow,
  listWipMonitoring,
  progresOptions,
  uniqueWipSorted,
} from '@/lib/wip';
import { ProgresFilter, WipAgeBadge, WipFilterBar, WipKategoriBadge, WipKurangCell, WipStatCard, WipTargetCell } from './WipBits';
import WipInfoCard from './WipInfoCard';
import { WipProgressModal } from './WipModals';

const EMPTY = { q: '', pemesan: '', area: '', tier: '', progMode: 'show', progVals: [], spoMode: '', hideTanpaKertas: false, from: '', to: '', hideBatal: false, showClosed: false, card: '' };

const DEFAULT_KEYS = [
  'aksi', 'no_subrpo', 'tgl_rp', 'no_spo', 'pemesan', 'nama_order',
  'oplah', 'tgl_kertas_pertama', 'umur_wip', 'total_barang_jadi', 'total_kirim',
  'kekurangan_bj', 'persen_kurang', 'kategori_progres', 'detail_progres', 'pic', 'target_selesai', 'catatan',
];

export default function WipDashboardPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [modalRow, setModalRow] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [f, setF] = usePersistedState('wip.dash.f', EMPTY, {
    fromJSON: (v) => ({ ...EMPTY, ...v, kategori: undefined, progVals: Array.isArray(v?.progVals) ? v.progVals : [] }),
  });
  const [cols, setCols] = usePersistedState('wip.dash.cols', () => new Set(DEFAULT_KEYS), {
    toJSON: (v) => [...v],
    fromJSON: (v) => new Set(v),
  });

  // termasuk SUBRPO yang sudah tidak ada di tarikan terbaru, supaya bisa ditampilkan lewat tombol CLOSED
  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listWipMonitoring({ includeArchived: true })); setError(''); } catch (e) { setError(friendlyWipError(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleCard = (k) => setF((p) => ({ ...p, card: p.card === k ? '' : k }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const scoped = useMemo(() => (f.showClosed ? rows.filter(isClosedRow) : rows.filter((r) => !isClosedRow(r))), [rows, f.showClosed]);
  const nClosed = useMemo(() => rows.filter(isClosedRow).length, [rows]);

  const pemesanOpts = useMemo(() => uniqueWipSorted(scoped, 'pemesan'), [scoped]);
  const progOpts = useMemo(() => progresOptions(scoped), [scoped]);

  const base = useMemo(() => filterWipRows(scoped, f), [scoped, f]);
  const over90List = useMemo(() => base.filter((r) => Number(r.umur_wip || 0) > 90), [base]);
  const warn60List = useMemo(() => base.filter((r) => Number(r.umur_wip || 0) >= 60 && Number(r.umur_wip || 0) <= 90), [base]);

  const filtered = f.card === 'over90' ? over90List : f.card === 'warn60' ? warn60List : base;
  const selectedRow = useMemo(() => rows.find((r) => r.no_subrpo === selected) || null, [rows, selected]);

  async function handleResetProgress(row) {
    if (!row || !window.confirm(`Reset semua isian progres untuk ${row.no_subrpo}?`)) return;
    try { await clearWipProgress(row.no_subrpo); await load(); } catch (e) { setError(friendlyWipError(e)); }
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
    { key: 'no_subrpo', label: 'NO. SUBRPO' },
    { key: 'tgl_rp', label: 'TGL. RP', type: 'date' },
    { key: 'no_spo', label: 'NO SPO' },
    { key: 'pemesan', label: 'PEMESAN', align: 'left', truncate: 180 },
    { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 280 },
    { key: 'oplah', label: 'OPLAH', type: 'num' },
    { key: 'dateline_awal', label: 'DATELINE AWAL', type: 'date' },
    { key: 'tgl_kertas_pertama', label: 'KERTAS PERTAMA', type: 'date' },
    { key: 'umur_wip', label: 'UMUR WIP', type: 'num', render: (r) => <WipAgeBadge row={r} /> },
    { key: 'siap_kirim', label: 'SIAP KIRIM', type: 'date' },
    { key: 'total_barang_jadi', label: 'BARANG JADI', type: 'num' },
    { key: 'total_kirim', label: 'TOTAL KIRIM', type: 'num' },
    { key: 'stok_belum_kirim', label: 'BELUM KIRIM', type: 'num' },
    { key: 'status_closing', label: 'STATUS CLOSING' },
    { key: 'kekurangan_bj', label: 'KURANG BJ', type: 'num', render: (r) => <WipKurangCell value={r.kekurangan_bj} persen={r.persen_kurang} /> },
    { key: 'persen_kurang', label: '% KURANG', type: 'num', render: (r) => `${Number(r.persen_kurang || 0).toFixed(2)}%` },
    { key: 'kategori_progres', label: 'PROGRES UTAMA', render: (r) => <WipKategoriBadge value={r.kategori_progres} /> },
    { key: 'detail_progres', label: 'DETAIL PROGRES', align: 'left', truncate: 180 },
    { key: 'pic', label: 'PIC', align: 'left', truncate: 150 },
    { key: 'target_selesai', label: 'TARGET SELESAI', sortValue: (r) => r.target_selesai || r.target_ket || '', render: (r) => <WipTargetCell row={r} /> },
    { key: 'catatan', label: 'NOTE', align: 'left', truncate: 220 },
  ];

  const visibleCols = allCols.filter((c) => cols.has(c.key));
  const initialLoading = loading && rows.length === 0;

  async function handleExport() {
    setExporting(true);
    try {
      const filters = [];
      if (f.card === 'over90') filters.push('Kartu: WIP > 90 Hari');
      if (f.card === 'warn60') filters.push('Kartu: Siaga 60–90 Hari');
      filters.push(f.showClosed ? 'Hanya SPO CLOSED' : 'Tanpa SPO CLOSED');
      if (f.hideBatal) filters.push('Tanpa Batal SPO');
      if (f.hideTanpaKertas) filters.push('Sembunyikan Kertas Pertama Kosong');
      if (f.spoMode === 'lengkap') filters.push('No SPO: Hanya Lengkap');
      if (f.spoMode === 'tidak') filters.push('No SPO: Hanya Tidak Lengkap (OL/EKS/dll)');
      if (f.tier) filters.push(`Usia: ${f.tier}`);
      if (f.progVals?.length) filters.push(`Progres ${f.progMode === 'hide' ? 'disembunyikan' : 'ditampilkan'}: ${f.progVals.join(', ')}`);
      if (f.area) filters.push(`Area: ${f.area}`);
      if (f.pemesan) filters.push(`Pemesan: ${f.pemesan}`);
      if (f.q) filters.push(`Cari: "${f.q}"`);

      const columns = visibleCols.filter((c) => c.key !== 'aksi').map((c) => ({
        header: c.label,
        type: c.type === 'date' ? 'date' : c.type === 'num' && c.key !== 'persen_kurang' ? 'num' : 'text',
        align: c.type === 'num' ? 'right' : c.align || 'center',
        value: (r) => {
          if (c.key === 'persen_kurang') return `${Number(r.persen_kurang || 0).toFixed(2)}%`;
          if (c.key === 'target_selesai') return r.target_selesai ? fmtDate(r.target_selesai) : r.target_ket || '';
          return r[c.key];
        },
        color: (r) => {
          if (c.key === 'umur_wip' && Number(r.umur_wip || 0) > 90) return 'FFC23535';
          if (c.key === 'kekurangan_bj' && Number(r.kekurangan_bj || 0) < 0) return 'FFC23535';
          return null;
        },
      }));

      await exportToExcel({
        title: 'MONITORING USIA WIP — DASHBOARD',
        filters,
        columns,
        rows: filtered,
        filename: `Monitoring_Usia_WIP_${todayISO()}.xlsx`,
        sheetName: 'Dashboard WIP',
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mon">
      <WipFilterBar
        f={f} set={set} onReset={() => setF(EMPTY)}
        pemesanOpts={pemesanOpts}
        columns={allCols} cols={cols} toggleCol={toggleCol}
        showTier showPeriod
        progresSlot={<ProgresFilter options={progOpts} mode={f.progMode} values={f.progVals} onChange={set} />}
        row1Extra={(
          <button type="button" className={`fbtn ${f.hideBatal ? 'on' : ''}`} onClick={() => set({ hideBatal: !f.hideBatal })} title="Sembunyikan BATAL SPO">
            HIDE BATAL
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
            <button
              type="button"
              className={`fbtn ${f.showClosed ? 'on' : ''}`}
              onClick={() => set({ showClosed: !f.showClosed })}
              title="Tampilkan SPO yang keterangannya CLOSED / CLOSE"
            >
              {f.showClosed && <i className="dot" />}CLOSED: {f.showClosed ? 'ON' : 'OFF'} ({nClosed})
            </button>
          </>
        )}
      />

      <div className="cards">
        <WipStatCard
          tone="blue" title="TOTAL WIP" sub="Semua SPO sesuai filter"
          count={base.length} Icon={ClipboardList}
          active={f.card === ''} onClick={() => set({ card: '' })} loading={initialLoading}
        />
        <WipStatCard
          tone="red" title="WIP > 90 HARI"
          sub={`Melewati 90 hari (${over90List.filter((x) => x.umur_wip > 365).length} lebih dari 1 tahun)`}
          count={over90List.length} Icon={CircleAlert}
          active={f.card === 'over90'} onClick={() => toggleCard('over90')} loading={initialLoading}
        />
        <WipStatCard
          tone="yellow" title="SIAGA 60–90 HARI" sub="Mendekati batas 90 hari"
          count={warn60List.length} Icon={Clock}
          active={f.card === 'warn60'} onClick={() => toggleCard('warn60')} loading={initialLoading}
        />

        <WipInfoCard
          row={selectedRow}
          onClose={() => setSelected('')}
          onEdit={(r) => setModalRow(r.no_subrpo)}
          onClearProgress={handleResetProgress}
        />

        <div className="side-actions">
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
        sizeKey="wip-dash"
        emptyText="Belum ada data WIP. Upload file di menu Input Data WIP."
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

'use client';
import './wip.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleCheck, CircleX, FileSpreadsheet, PauseCircle, Pencil, SquarePen } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import { usePersistedState } from '@/lib/usePersistedState';
import { exportToExcel } from '@/lib/exportExcel';
import { todayISO } from '@/lib/utils';
import {
  clearWipProgress,
  filterWipRows,
  friendlyWipError,
  isBatalSpo,
  isCloseOrHoldCandidate,
  isClosedLapangan,
  isTertahanEksternal,
  listWipMonitoring,
  toggleWipPengajuanClose,
  uniqueWipSorted,
} from '@/lib/wip';
import {
  WipAgeBadge,
  WipAjukanButton,
  WipFilterBar,
  WipKategoriBadge,
  WipKurangCell,
  WipStatCard,
} from './WipBits';
import WipInfoCard from './WipInfoCard';
import { WipProgressModal } from './WipModals';

const EMPTY = { q: '', pemesan: '', area: '', tier: '', kategori: '', from: '', to: '', showAll: false, toleransi2: false, card: '' };

const DEFAULT_KEYS = [
  'pengajuan_close', 'aksi', 'no_subrpo', 'tgl_rp', 'no_spo', 'pemesan', 'nama_order',
  'oplah', 'umur_wip', 'total_barang_jadi', 'total_kirim', 'kekurangan_bj', 'persen_kurang',
  'status_closing', 'kategori_progres', 'detail_progres', 'catatan',
];

export default function WipClosePage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [modalRow, setModalRow] = useState(null);
  const [busySubrpo, setBusySubrpo] = useState('');
  const [exporting, setExporting] = useState(false);

  const [f, setF] = usePersistedState('wip.close.f', EMPTY, { fromJSON: (v) => ({ ...EMPTY, ...v }) });
  const [cols, setCols] = usePersistedState('wip.close.cols', () => new Set(DEFAULT_KEYS), {
    toJSON: (v) => [...v],
    fromJSON: (v) => new Set(v),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listWipMonitoring());
      setError('');
    } catch (e) {
      setError(friendlyWipError(e));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const toggleCard = (k) => setF((p) => ({ ...p, card: p.card === k ? '' : k }));
  const toggleCol = (k) => setCols((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const scopedRows = useMemo(() => {
    let list = f.showAll ? rows : rows.filter((r) => isCloseOrHoldCandidate(r) || (Number(r.persen_kurang || 0) > 0 && Number(r.persen_kurang || 0) <= 2));
    if (f.toleransi2) {
      list = list.filter((r) => Number(r.persen_kurang || 0) <= 2 && Number(r.total_barang_jadi || 0) > 0);
    }
    return list;
  }, [rows, f.showAll, f.toleransi2]);

  const pemesanOpts = useMemo(() => uniqueWipSorted(scopedRows, 'pemesan'), [scopedRows]);
  const kategoriOpts = useMemo(() => {
    const list = uniqueWipSorted(scopedRows, 'kategori_progres').filter((x) => x !== '?');
    return ['(BELUM DIISI)', ...list];
  }, [scopedRows]);

  const base = useMemo(() => filterWipRows(scopedRows, f), [scopedRows, f]);
  const batalList = useMemo(() => base.filter((r) => isBatalSpo(r)), [base]);
  const holdList = useMemo(() => base.filter((r) => isTertahanEksternal(r)), [base]);
  const pengajuanList = useMemo(() => base.filter((r) => r.pengajuan_close || isClosedLapangan(r)), [base]);

  const filtered = useMemo(() => {
    if (f.card === 'batal') return batalList;
    if (f.card === 'hold') return holdList;
    if (f.card === 'pengajuan') return pengajuanList;
    return base;
  }, [base, f.card, batalList, holdList, pengajuanList]);

  const selectedRow = useMemo(() => rows.find((r) => r.no_subrpo === selected) || null, [rows, selected]);

  async function handleTogglePengajuan(r) {
    const nextVal = !r.pengajuan_close;
    setBusySubrpo(r.no_subrpo);
    setRows((prev) => prev.map((x) => (x.no_subrpo === r.no_subrpo ? { ...x, pengajuan_close: nextVal } : x)));
    try {
      await toggleWipPengajuanClose(r.no_subrpo, nextVal);
    } catch (e) {
      setError(friendlyWipError(e));
      await load();
    } finally {
      setBusySubrpo('');
    }
  }

  async function handleResetProgress(row) {
    if (!row || !window.confirm(`Reset semua isian progres manual untuk ${row.no_subrpo}?`)) return;
    try {
      await clearWipProgress(row.no_subrpo);
      await load();
    } catch (e) {
      setError(friendlyWipError(e));
    }
  }

  const allCols = useMemo(() => [
    {
      key: 'pengajuan_close',
      label: 'PENGAJUAN (V)',
      sortValue: (r) => (r.pengajuan_close ? 1 : 0),
      render: (r) => (
        <WipAjukanButton
          checked={!!r.pengajuan_close}
          disabled={busySubrpo === r.no_subrpo}
          onClick={() => handleTogglePengajuan(r)}
        />
      ),
    },
    {
      key: 'aksi', label: 'EDIT', sortable: false,
      render: (r) => (
        <button
          type="button"
          className="wip-row-edit"
          onClick={(e) => { e.stopPropagation(); setModalRow(r.no_subrpo); }}
          title="Update progres & catatan"
        >
          <SquarePen size={14} />
        </button>
      ),
    },
    { key: 'no_subrpo', label: 'NO. SUBRPO' },
    { key: 'tgl_rp', label: 'TGL. RP', type: 'date' },
    { key: 'no_spo', label: 'NO SPO' },
    { key: 'pemesan', label: 'PEMESAN', align: 'left', truncate: 180 },
    { key: 'nama_order', label: 'NAMA ORDER', align: 'left', truncate: 260 },
    { key: 'oplah', label: 'OPLAH', type: 'num' },
    { key: 'umur_wip', label: 'UMUR WIP', type: 'num', render: (r) => <WipAgeBadge row={r} /> },
    { key: 'total_barang_jadi', label: 'BARANG JADI', type: 'num' },
    { key: 'total_kirim', label: 'TOTAL KIRIM', type: 'num' },
    { key: 'kekurangan_bj', label: 'KURANG BJ', type: 'num', render: (r) => <WipKurangCell value={r.kekurangan_bj} persen={r.persen_kurang} /> },
    { key: 'persen_kurang', label: '% KURANG', type: 'num', render: (r) => `${Number(r.persen_kurang || 0).toFixed(2)}%` },
    { key: 'status_closing', label: 'STATUS ERP' },
    { key: 'kategori_progres', label: 'PROGRES UTAMA', render: (r) => <WipKategoriBadge value={r.kategori_progres} /> },
    { key: 'detail_progres', label: 'KETERANGAN / POSISI', align: 'left', truncate: 190 },
    { key: 'catatan', label: 'NOTE', align: 'left', truncate: 220 },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [busySubrpo]);

  const visibleCols = useMemo(() => allCols.filter((c) => cols.has(c.key)), [allCols, cols]);
  const initialLoading = loading && rows.length === 0;

  async function handleExport() {
    setExporting(true);
    try {
      const filters = [];
      if (f.card === 'batal') filters.push('Kartu: Batal SPO Masih Open');
      if (f.card === 'hold') filters.push('Kartu: Tertahan Pasar / Retur');
      if (f.card === 'pengajuan') filters.push('Kartu: Diajukan / Siap Close');
      if (f.toleransi2) filters.push('Filter: Kurang <= 2% (Kandidat Toleransi)');
      if (f.area) filters.push(`Area: ${f.area}`);
      if (f.pemesan) filters.push(`Pemesan: ${f.pemesan}`);

      const exportCols = visibleCols
        .filter((c) => c.key !== 'aksi')
        .map((c) => ({
          header: c.label,
          type: c.type === 'date' ? 'date' : c.type === 'num' && c.key !== 'persen_kurang' ? 'num' : 'text',
          align: c.type === 'num' ? 'right' : c.align || 'center',
          value: (r) => {
            if (c.key === 'pengajuan_close') return r.pengajuan_close ? 'V' : '';
            if (c.key === 'persen_kurang') return `${Number(r.persen_kurang || 0).toFixed(2)}%`;
            return r[c.key] ?? '';
          },
          color: (r) => {
            if (c.key === 'pengajuan_close' && r.pengajuan_close) return 'FF1F7A46';
            if (c.key === 'kategori_progres' && isBatalSpo(r)) return 'FFC23535';
            return null;
          },
        }));

      await exportToExcel({
        title: 'MONITORING USIA WIP — DAFTAR PENGAJUAN CLOSE & TERTAHAN',
        filters,
        columns: exportCols,
        rows: filtered,
        filename: `WIP_Pengajuan_Close_${todayISO()}.xlsx`,
        sheetName: 'Pengajuan Close',
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mon">
      <WipFilterBar
        f={f}
        set={set}
        onReset={() => setF(EMPTY)}
        pemesanOpts={pemesanOpts}
        kategoriOpts={kategoriOpts}
        columns={allCols}
        cols={cols}
        toggleCol={toggleCol}
        row1Extra={(
          <>
            <button
              type="button"
              className={`fbtn ${f.toleransi2 ? 'on' : ''}`}
              onClick={() => set({ toleransi2: !f.toleransi2 })}
              title="Tampilkan hanya order yang kekurangannya <= 2% (kandidat close toleransi)"
            >
              KURANG &le; 2%
            </button>
            <button
              type="button"
              className={`fbtn ${f.showAll ? 'on' : ''}`}
              onClick={() => set({ showAll: !f.showAll })}
              title="Tampilkan seluruh SUBRPO agar bisa dipilih manual untuk pengajuan close"
            >
              SEMUA ORDER
            </button>
          </>
        )}
      />

      <div className="cards">
        <WipStatCard
          tone="red"
          title="BATAL SPO (OPEN)"
          sub="Order batal tapi status sistem masih OPEN"
          count={batalList.length}
          Icon={CircleX}
          active={f.card === 'batal'}
          onClick={() => toggleCard('batal')}
          loading={initialLoading}
        />
        <WipStatCard
          tone="yellow"
          title="TERTAHAN PASAR / RETUR"
          sub="Tunggu PO Custom, info pasar, retur, jaket"
          count={holdList.length}
          Icon={PauseCircle}
          active={f.card === 'hold'}
          onClick={() => toggleCard('hold')}
          loading={initialLoading}
        />
        <WipStatCard
          tone="green"
          title="DIAJUKAN / SIAP CLOSE"
          sub="Ditandai Pengajuan (V) atau progres CLOSE"
          count={pengajuanList.length}
          Icon={CircleCheck}
          active={f.card === 'pengajuan'}
          onClick={() => toggleCard('pengajuan')}
          loading={initialLoading}
        />

        <WipInfoCard
          row={selectedRow}
          onClose={() => setSelected('')}
          onEdit={(r) => setModalRow(r.no_subrpo)}
          onClearProgress={handleResetProgress}
        />

        <div className="side-actions">
          <button
            className="xl-btn"
            onClick={handleExport}
            disabled={exporting || filtered.length === 0}
            title="Unduh daftar Pengajuan Close sebagai Excel"
          >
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
        sizeKey="wip-close"
        emptyText="Tidak ada kandidat pengajuan close sesuai filter saat ini."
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

'use client';
import { Pencil, Trash2, X } from 'lucide-react';
import { fmtNum, fmtUpdate } from '@/lib/utils';
import { WipAgeBadge, WipKategoriBadge, WipTargetCell } from './WipBits';

/** Kartu informasi SUBRPO terpilih (hanya dipakai di Dashboard) */
export default function WipInfoCard({ row, onClose, onEdit, onClearProgress }) {
  if (!row) {
    return <div className="info-card empty">Klik salah satu baris di tabel untuk melihat informasinya di sini</div>;
  }

  const kurang = Number(row.kekurangan_bj ?? 0);
  const hasManual = !!(row.kategori_progres || row.detail_progres || row.pic || row.target_selesai || row.target_ket || row.catatan || row.urgent || row.bm_diusulkan);

  return (
    <div className="info-card wip-info">
      <div className="info-top">
        <div className="info-id">
          <div className="wip-info-head">
            <span className="info-spo">{row.no_subrpo}</span>
            {row.no_spo && <span className="wip-spo-chip">SPO: {row.no_spo}</span>}
          </div>
          <div className="info-name" title={row.nama_order || ''}>{row.nama_order || '-'}</div>
          {row.pemesan && <div className="info-sub" title={row.pemesan}>{row.pemesan}</div>}
        </div>
        <div className="info-oplah"><small>OPLAH</small><b>{fmtNum(row.oplah ?? 0)}</b></div>
        <button className="info-x" onClick={onClose} aria-label="Tutup info"><X size={14} /></button>
      </div>

      <div className="info-stats">
        <div title="Kekurangan barang jadi terhadap oplah">
          <small>Kurang BJ</small>
          <b className={kurang < 0 ? 'bad' : 'ok'}>
            {kurang < 0 ? `${fmtNum(kurang)} (${Number(row.persen_kurang || 0).toFixed(1)}%)` : '0'}
          </b>
        </div>
        <div title={row.detail_progres || ''}>
          <small>Detail Posisi</small>
          <b>{row.detail_progres || '-'}</b>
        </div>
        <div title={row.target_selesai || row.target_ket || ''}>
          <small>Target Selesai</small>
          <b><WipTargetCell row={row} /></b>
        </div>
      </div>

      <div className="info-foot">
        <WipAgeBadge row={row} />
        <WipKategoriBadge value={row.kategori_progres} />
        <span className="info-cp" title={row.pic || ''}>
          <b>PIC:</b> {row.pic || '-'}
        </span>
        {onEdit && <button className="wip-info-edit" onClick={() => onEdit(row)}><Pencil size={11} /> Edit</button>}
        {onClearProgress && hasManual && (
          <button className="info-del" onClick={() => onClearProgress(row)} title={`Terakhir diubah: ${fmtUpdate(row.progress_updated_at)}`}>
            <Trash2 size={11} /> Reset
          </button>
        )}
      </div>
    </div>
  );
}

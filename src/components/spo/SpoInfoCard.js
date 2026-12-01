'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getSpoDetail } from '@/lib/spo';
import { diffDays, fmtDate, todayISO } from '@/lib/utils';
import { StatusText } from './SpoBits';

// sisa hari ke deadline (gaya sama dengan kolom Status DL di Monitoring Order)
function deadlineChip(deadline) {
  if (!deadline) return null;
  const d = diffDays(todayISO(), deadline);
  if (d < 0) return { text: `Terlewat ${-d} Hari`, tone: 'late' };
  if (d === 0) return { text: 'Hari ini', tone: 'today' };
  return { text: `${d} Hari lagi`, tone: 'ok' };
}

/** Kartu info SPO yang dipilih di Dashboard (mirip kartu info di Monitoring Order) */
export default function SpoInfoCard({ row, onClose }) {
  const no = row?.no_spo;
  const [det, setDet] = useState(null); // null = sedang memuat
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!no) return undefined;
    let dead = false;
    setDet(null); setFailed(false);
    getSpoDetail(no).then((d) => !dead && setDet(d)).catch(() => !dead && setFailed(true));
    return () => { dead = true; };
  }, [no, row?.status_file, row?.status_kertas, row?.status_bp]);

  if (!row) {
    return <div className="info-card empty">Klik salah satu baris SPO di tabel untuk melihat informasinya di sini</div>;
  }

  const wait = det === null && !failed;
  const tiles = [];
  if (det) {
    const nf = det.file.length, okf = det.file.filter((l) => l.status_file).length;
    const nk = det.kertas.length, kurang = det.kertas.filter((l) => l.status_kertas === 'KURANG').length;
    const nb = det.bp.length, okb = det.bp.filter((b) => b.status === 'diusulkan').length;
    tiles.push(
      ['File', `${okf}/${nf}`, okf >= nf, false, `${okf} dari ${nf} pekerjaan sudah terisi status file`],
      ['Kertas', `${nk - kurang}/${nk}`, kurang === 0, false, `${nk - kurang} dari ${nk} kode bahan kertas cukup`],
      det.bpTidakButuh
        ? ['BP', 'Tidak butuh', true, true, 'SPO ini tidak membutuhkan bahan penunjang']
        : ['BP', `${okb}/${nb}`, nb > 0 && okb === nb, false, `${okb} dari ${nb} bahan penunjang sudah diusulkan`],
    );
  } else {
    tiles.push(['File', wait ? '...' : '-'], ['Kertas', wait ? '...' : '-'], ['BP', wait ? '...' : '-']);
  }
  tiles.push(['Deadline', row.deadline ? fmtDate(row.deadline) : '-']);
  const chip = deadlineChip(row.deadline);

  return (
    <div className="info-card spo-info">
      <div className="info-top">
        <div className="info-id">
          <div className="info-spo">{row.no_spo}</div>
          <div className="info-name" title={row.nama_order}>{row.nama_order}</div>
          {row.nama_pemesan && <div className="info-sub" title={row.nama_pemesan}>{row.nama_pemesan}</div>}
        </div>
        <div className="info-oplah"><small>OPLAH</small><b>{row.oplah != null ? Number(row.oplah).toLocaleString('id-ID') : '0'}</b></div>
        <button className="info-x" onClick={onClose} aria-label="Tutup info"><X size={14} /></button>
      </div>
      <div className="info-stats">
        {tiles.map(([label, v, good, small, tip]) => (
          <div key={label} title={tip}>
            <small>{label}</small>
            <b className={`${good === undefined ? '' : good ? 'ok' : 'bad'} ${small ? 'small' : ''}`}>{v}</b>
          </div>
        ))}
      </div>
      <div className="info-foot">
        {chip && <span className={`st ${chip.tone}`}>{chip.text}</span>}
        <StatusText value={row.status_total} />
        <span className="info-cp" title={row.critical_point || ''}>
          {row.critical_point ? <><b>Critical Point:</b> {row.critical_point}</> : 'Tidak ada critical point'}
        </span>
      </div>
    </div>
  );
}

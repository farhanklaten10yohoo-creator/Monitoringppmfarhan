'use client';
import './wip.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudDownload, Loader2, RefreshCcw, Trash2 } from 'lucide-react';
import SaveButton from '@/components/ui/SaveButton';
import { getLastUpdate } from '@/lib/data';
import { fmtUpdate } from '@/lib/utils';
import { parseWipExcel } from '@/lib/wipExcel';
import { countArchivedWip, friendlyWipError, purgeArchivedWip, uploadWipRecords } from '@/lib/wip';

export default function WipUploadPage() {
  const [last, setLast] = useState(null);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [overwriteProgress, setOverwriteProgress] = useState(false);
  const [archiveMissing, setArchiveMissing] = useState(true);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [archivedCount, setArchivedCount] = useState(0);
  const [purging, setPurging] = useState(false);
  const inputRef = useRef(null);

  const refreshMeta = useCallback(async () => {
    try {
      const [lastUpd, archCnt] = await Promise.all([getLastUpdate('wip'), countArchivedWip()]);
      setLast(lastUpd);
      setArchivedCount(archCnt);
    } catch { /* abaikan bila tabel belum dibuat */ }
  }, []);

  useEffect(() => { refreshMeta(); }, [refreshMeta]);

  useEffect(() => {
    if (saveStatus !== 'success') return undefined;
    const t = window.setTimeout(() => setSaveStatus('idle'), 950);
    return () => window.clearTimeout(t);
  }, [saveStatus]);

  async function handleUpload() {
    if (!file) return setMsg({ type: 'err', text: 'Pilih file Excel (.xlsx/.xls) atau CSV (.csv) terlebih dahulu.' });
    setSaveStatus('saving');
    setMsg({ type: '', text: '' });
    try {
      const { records, warnings } = await parseWipExcel(file);
      if (!records.length) throw new Error('Tidak ada baris SUBRPO yang terbaca dari file.');
      const res = await uploadWipRecords(records, { overwriteProgress, archiveMissing });
      await refreshMeta();
      const parts = [
        `${res.updated.toLocaleString('id-ID')} SUBRPO diperbarui`,
        `${res.progSynced.toLocaleString('id-ID')} progres tersinkron`,
      ];
      if (res.archived > 0) parts.push(`${res.archived.toLocaleString('id-ID')} SUBRPO lama diarsipkan`);
      setMsg({
        type: 'ok',
        text: `Berhasil: ${parts.join(', ')}.` + (warnings.length ? ` (Kolom tidak ditemukan: ${warnings.join(', ')})` : ''),
      });
      setFile(null);
      setSaveStatus('success');
    } catch (e) {
      setMsg({ type: 'err', text: friendlyWipError(e) });
      setSaveStatus('idle');
    }
  }

  async function handlePurgeArchived() {
    if (!archivedCount || purging || saveStatus === 'saving') return;
    const ok = window.confirm(
      `Hapus permanen ${archivedCount.toLocaleString('id-ID')} SUBRPO terarsip (beserta progresnya) dari database?\n\nData aktif yang tampil di tabel tidak akan terpengaruh.`
    );
    if (!ok) return;
    setPurging(true);
    setMsg({ type: '', text: '' });
    try {
      const { deleted } = await purgeArchivedWip();
      await refreshMeta();
      setMsg({
        type: 'ok',
        text: `Berhasil menghapus permanen ${deleted.toLocaleString('id-ID')} SUBRPO terarsip dari database.`,
      });
    } catch (e) {
      setMsg({ type: 'err', text: friendlyWipError(e) });
    } finally {
      setPurging(false);
    }
  }

  return (
    <div className="upload-page wip-upload-page">
      <div className="last-update"><RefreshCcw size={12} /> Last Update on {fmtUpdate(last)}</div>

      <div className="wip-upload-card">
        <div className="wip-upload-title">Perbarui Data Monitoring Usia WIP</div>

        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            setFile(e.dataTransfer.files?.[0] || null);
            setMsg({ type: '', text: '' });
            setSaveStatus('idle');
          }}
        >
          <CloudDownload size={28} />
          {file ? (
            <p className="fname">{file.name}</p>
          ) : (
            <p>
              Tarik &amp; lepas file Excel/CSV ke sini atau{' '}
              <span className="browse" onClick={() => inputRef.current?.click()}>Pilih File</span>
            </p>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            hidden
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setMsg({ type: '', text: '' });
              setSaveStatus('idle');
            }}
          />
        </div>

        <label className="wip-label">MODE SINKRONISASI KOLOM PROGRES, KOMPONEN BM &amp; NOTE</label>
        <div className="wip-sync-modes">
          <label className={`wip-mode-opt ${!overwriteProgress ? 'on' : ''}`}>
            <input
              type="radio"
              name="wipSyncMode"
              checked={!overwriteProgress}
              onChange={() => setOverwriteProgress(false)}
            />
            <div>
              <b>Pertahankan Editan Web (Disarankan untuk harian)</b>
              <small>Angka Barang Jadi &amp; Kirim selalu diperbarui dari Excel, sedangkan progres/komponen di Web tetap aman (Excel hanya mengisi yang masih kosong).</small>
            </div>
          </label>

          <label className={`wip-mode-opt ${overwriteProgress ? 'on' : ''}`}>
            <input
              type="radio"
              name="wipSyncMode"
              checked={overwriteProgress}
              onChange={() => setOverwriteProgress(true)}
            />
            <div>
              <b>Timpa Progres Web sesuai isi Excel</b>
              <small>Menyalin ulang seluruh kolom Progres, Mesin BM, Target Selesai, Komponen &amp; Note persis mengikuti file Excel ini.</small>
            </div>
          </label>
        </div>

        <label className="check-line" style={{ marginTop: 0, marginBottom: 16 }}>
          <input
            type="checkbox"
            checked={archiveMissing}
            onChange={(e) => setArchiveMissing(e.target.checked)}
          />
          <span>Otomatis sembunyikan/arsipkan SUBRPO lama yang sudah tidak ada di file terbaru</span>
        </label>

        {msg.text && <div className={`msg ${msg.type}`}>{msg.text}</div>}

        <div className="modal-actions wip-upload-actions">
          {archivedCount > 0 && (
            <button
              type="button"
              className="wip-purge-btn"
              onClick={handlePurgeArchived}
              disabled={purging || saveStatus === 'saving'}
              title={`Hapus permanen ${archivedCount.toLocaleString('id-ID')} SUBRPO terarsip (tidak tampil di tabel) dari database`}
            >
              {purging ? <Loader2 size={13} className="lg-spin" /> : <Trash2 size={13} />}
              {purging ? 'Menghapus...' : `Bersihkan Arsip (${archivedCount.toLocaleString('id-ID')})`}
            </button>
          )}
          <div className="wip-upload-right">
            {file && (
              <button
                type="button"
                className="btn-soft"
                disabled={saveStatus === 'saving' || purging}
                onClick={() => { setFile(null); setMsg({ type: '', text: '' }); }}
              >
                Reset Pilihan
              </button>
            )}
            <SaveButton onClick={handleUpload} status={saveStatus} disabled={purging}>Upload</SaveButton>
          </div>
        </div>
      </div>
    </div>
  );
}

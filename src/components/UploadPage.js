'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudDownload, RefreshCcw } from 'lucide-react';
import SaveButton from '@/components/ui/SaveButton';
import { getLastUpdate, uploadRecords } from '@/lib/data';
import { parseExcel } from '@/lib/excel';
import { fmtUpdate } from '@/lib/utils';

const META = {
  sumda: {
    title: 'Perbarui Data Tarikan Harian (SUMDA)',
    sub: 'Unggah file Excel/CSV tarikan harian SUMDA untuk memperbarui data order, oplah, barang jadi, dan pengiriman.',
  },
  ppic: {
    title: 'Perbarui Data PPIC',
    sub: 'Unggah file Excel/CSV data PPIC untuk memperbarui revisi deadline, memo, dan keterangan order.',
  },
};

export default function UploadPage({ kind, label }) {
  const meta = META[kind] || { title: label || 'Perbarui Data Excel', sub: '' };
  const [last, setLast] = useState(null);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const inputRef = useRef(null);

  const refresh = useCallback(async () => {
    try { setLast(await getLastUpdate(kind)); } catch { /* abaikan */ }
  }, [kind]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    if (saveStatus !== 'success') return undefined;
    const t = window.setTimeout(() => setSaveStatus('idle'), 950);
    return () => window.clearTimeout(t);
  }, [saveStatus]);

  function pickFile(f) {
    setFile(f || null);
    setMsg({ type: '', text: '' });
    setSaveStatus('idle');
  }

  async function handleUpload() {
    if (!file) return setMsg({ type: 'err', text: 'Pilih file Excel (.xlsx/.xls) atau CSV (.csv) terlebih dahulu.' });
    setSaveStatus('saving');
    setMsg({ type: '', text: '' });
    try {
      const { records, warnings } = await parseExcel(file, kind);
      if (!records.length) throw new Error('Tidak ada baris data yang terbaca dari file.');
      await uploadRecords(kind, records);
      await refresh();
      setMsg({
        type: 'ok',
        text: `Berhasil: ${records.length.toLocaleString('id-ID')} SPO diperbarui.`
          + (warnings.length ? ` (Kolom tidak ditemukan: ${warnings.join(', ')})` : ''),
      });
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      setSaveStatus('success');
    } catch (e) {
      setMsg({ type: 'err', text: e.message || 'Upload gagal.' });
      setSaveStatus('idle');
    }
  }

  return (
    <div className="upload-page">
      <div className="last-update"><RefreshCcw size={12} /> Last Update on {fmtUpdate(last)}</div>

      <div className="upload-card">
        <div className="upload-card-title">{meta.title}</div>
        {meta.sub && <div className="upload-card-sub">{meta.sub}</div>}

        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pickFile(e.dataTransfer.files?.[0]);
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
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </div>

        {msg.text && <div className={`msg ${msg.type}`}>{msg.text}</div>}

        <div className="modal-actions">
          {file && (
            <button
              type="button"
              className="btn-soft"
              disabled={saveStatus === 'saving'}
              onClick={() => {
                setFile(null);
                if (inputRef.current) inputRef.current.value = '';
                setMsg({ type: '', text: '' });
              }}
            >
              Reset Pilihan
            </button>
          )}
          <SaveButton onClick={handleUpload} status={saveStatus}>Upload</SaveButton>
        </div>
      </div>
    </div>
  );
}

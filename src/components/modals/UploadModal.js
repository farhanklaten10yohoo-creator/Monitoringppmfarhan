'use client';
import { useEffect, useRef, useState } from 'react';
import { X, CloudDownload } from 'lucide-react';
import SaveButton from '@/components/ui/SaveButton';
import { parseExcel } from '@/lib/excel';
import { uploadRecords } from '@/lib/data';

export default function UploadModal({ open, kind, onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const inputRef = useRef(null);

  // Setelah sukses, popup "Berhasil" tampil sebentar lalu otomatis ditutup (sebelumnya status 'success' tidak pernah direset
  // sehingga popup menutupi layar terus dan halaman harus di-refresh).
  useEffect(() => {
    if (saveStatus !== 'success') return undefined;
    const t = window.setTimeout(() => setSaveStatus('idle'), 900);
    return () => window.clearTimeout(t);
  }, [saveStatus]);

  if (!open) return null;

  const close = () => { if (saveStatus === 'saving') return; setFile(null); setMsg({ type: '', text: '' }); setSaveStatus('idle'); onClose(); };

  async function upload() {
    if (!file) return setMsg({ type: 'err', text: 'Pilih file Excel dulu.' });
    setSaveStatus('saving'); setMsg({ type: '', text: '' });
    try {
      const { records, warnings } = await parseExcel(file, kind);
      if (!records.length) throw new Error('Tidak ada baris data yang terbaca.');
      await uploadRecords(kind, records);
      await onDone();
      setMsg({
        type: 'ok',
        text: `Berhasil: ${records.length} SPO diperbarui.` + (warnings.length ? ` Kolom tidak ditemukan: ${warnings.join(', ')}.` : ''),
      });
      setFile(null);
      setSaveStatus('success');
    } catch (e) {
      setMsg({ type: 'err', text: e.message || 'Upload gagal.' });
      setSaveStatus('idle');
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus !== 'saving' && close()}>
      <div className="modal">
        <div className="modal-head">
          <h3>Upload File</h3>
          <button className="x-btn" onClick={close} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>

        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); setFile(e.dataTransfer.files?.[0] || null); setMsg({ type: '', text: '' }); setSaveStatus('idle'); }}
        >
          <CloudDownload size={26} />
          {file ? <p className="fname">{file.name}</p> : (
            <p>Drag &amp; Drop your files or <span className="browse" onClick={() => inputRef.current?.click()}>Browse</span></p>
          )}
          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { setFile(e.target.files?.[0] || null); setMsg({ type: '', text: '' }); setSaveStatus('idle'); }} />
        </div>

        {msg.text && <div className={`msg ${msg.type}`}>{msg.text}</div>}

        <div className="modal-actions">
          <button className={msg.type === 'ok' ? 'btn-soft' : 'btn-cancel'} onClick={close}>{msg.type === 'ok' ? 'Tutup' : 'Batal'}</button>
          <SaveButton onClick={upload} status={saveStatus}>{'Upload'}</SaveButton>
        </div>
      </div>
    </div>
  );
}
'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import SaveButton from '@/components/ui/SaveButton';
import { saveProgress } from '@/lib/data';

export default function ProgressModal({ open, rows, initialSpo = '', onClose, onSaved }) {
  const [spo, setSpo] = useState('');
  const [text, setText] = useState('');
  const [ket, setKet] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  // Saat modal dibuka, No SPO terisi otomatis dari baris yang sedang dipilih di tabel
  useEffect(() => {
    if (open) { setSpo(initialSpo || ''); setText(''); setKet(''); setErr(''); setSaveStatus('idle'); }
  }, [open, initialSpo]);

  if (!open) return null;

  const match = rows.find((r) => r.no_spo.toLowerCase() === spo.trim().toLowerCase());
  const close = () => { if (saveStatus === 'saving') return; setSpo(''); setText(''); setKet(''); setErr(''); onClose(); };

  async function save() {
    const key = spo.trim().toLowerCase();
    if (!key) return setErr('No SPO wajib diisi.');
    if (!text.trim() && !ket) return setErr('Isi progres atau pilih B / H.');
    const found = rows.find((r) => r.no_spo.toLowerCase() === key);
    if (!found) return setErr('No SPO tidak ditemukan di data monitoring.');
    setSaveStatus('saving'); setErr('');
    try {
      await saveProgress({ no_spo: found.no_spo, progress: text.trim(), keterangan: ket });
      await onSaved();
      setSaveStatus('success');
      window.setTimeout(close, 720);
    } catch (e) {
      setErr(e.message || 'Gagal menyimpan.');
      setSaveStatus('idle');
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal">
        <div className="modal-head">
          <h3>Input Manual Progres Order</h3>
          <button className="x-btn" onClick={close} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>

        <input className="field" placeholder="Input No SPO di sini....." value={spo} onChange={(e) => setSpo(e.target.value)} />
        {spo.trim() && <div className={`spo-hint ${match ? '' : 'bad'}`}>{match ? match.nama_order : 'No SPO tidak ditemukan'}</div>}
        <textarea className="field area" placeholder="Ketik Progres di sini....... (opsional)" value={text} onChange={(e) => setText(e.target.value)} />

        <div className="radio-row">
          {['B', 'H'].map((v) => (
            <label key={v}>
              <input type="radio" name="ket" checked={ket === v} onChange={() => setKet(v)} onClick={() => ket === v && setKet('')} />
              {v}
            </label>
          ))}
          <small>(opsional: B = Batal, H = Hold, klik lagi untuk batal pilih)</small>
        </div>

        {err && <div className="msg err">{err}</div>}

        <div className="modal-actions">
          <button className="btn-cancel" onClick={close} disabled={saveStatus === 'saving'}>Batal</button>
          <SaveButton onClick={save} status={saveStatus} />
        </div>
      </div>
    </div>
  );
}
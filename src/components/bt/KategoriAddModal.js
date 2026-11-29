'use client';
import { useState } from 'react';
import { X } from 'lucide-react';
import { addKategori, friendlyError } from '@/lib/bt';
import SaveButton from '@/components/ui/SaveButton';

export default function KategoriAddModal({ onClose, onSaved }) {
  const [nama, setNama] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  async function save() {
    if (!nama.trim()) return setErr('Nama kategori wajib diisi.');
    setSaveStatus('saving'); setErr('');
    try {
      const k = await addKategori(nama.trim());
      await onSaved(k);
      setSaveStatus('success');
      window.setTimeout(onClose, 720);
    } catch (e) { setErr(friendlyError(e)); setSaveStatus('idle'); }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus !== 'saving' && onClose()}>
      <div className="modal wide">
        <div className="modal-head">
          <h3>TAMBAH KATEGORI BARANG</h3>
          <button className="x-btn" onClick={onClose} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>
        <div className="frow-m">
          <input className="field" style={{ margin: 0, flex: 1 }} autoFocus placeholder="Tambah kategori barang" value={nama}
            onChange={(e) => setNama(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <SaveButton onClick={save} status={saveStatus} aria-label="Simpan kategori">Tambah</SaveButton>
        </div>
        {err && <div className="msg err">{err}</div>}
      </div>
    </div>
  );
}

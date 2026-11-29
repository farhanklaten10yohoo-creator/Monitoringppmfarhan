'use client';
import { useMemo, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import Dropdown from '@/components/ui/Dropdown';
import { SATUAN_OPTIONS, addMaster, updateMaster, friendlyError, gabungNamaUkuran, previewKodeBarang, stripUkuran } from '@/lib/bt';
import KategoriPickerModal from './KategoriPickerModal';
import SaveButton from '@/components/ui/SaveButton';

// edit = baris master yang sedang diedit (null = tambah baru)
export default function MasterAddModal({ onClose, onSaved, masterRows = [], edit = null }) {
  const [kategori, setKategori] = useState(edit ? { id: edit.kategori_id, nama: edit.kategori } : null);
  const [nama, setNama] = useState(edit ? stripUkuran(edit.nama_barang, edit.ukuran) : '');
  const [satuan, setSatuan] = useState(edit?.satuan || '');
  const [ukuran, setUkuran] = useState(edit?.ukuran || '');
  const [showKat, setShowKat] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  const kodePreview = useMemo(() => previewKodeBarang(kategori, masterRows), [kategori, masterRows]);

  async function save() {
    if (!edit && !kategori) return setErr('Pilih kategori barang dulu.');
    if (!nama.trim()) return setErr('Nama barang wajib diisi.');
    if (!satuan) return setErr('Satuan wajib dipilih.');
    setSaveStatus('saving'); setErr('');
    try {
      if (edit) {
        await updateMaster({ id: edit.id, nama_barang: nama.trim(), satuan, ukuran });
        await onSaved(edit);
      } else {
        const m = await addMaster({ kategori_id: kategori.id, nama_barang: nama.trim(), satuan, ukuran: ukuran.trim() });
        await onSaved(m);
      }
      setSaveStatus('success');
      window.setTimeout(onClose, 720);
    } catch (e) { setErr(friendlyError(e)); setSaveStatus('idle'); }
  }

  return (
    <>
      <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus !== 'saving' && onClose()}>
        <div className="modal wide">
          <div className="modal-head">
            <h3>{edit ? 'EDIT MASTER BARANG' : 'TAMBAH MASTER BARANG'}</h3>
            <button className="x-btn" onClick={onClose} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
          </div>

          <label className="m-label">Kategori Barang</label>
          <div className="frow-m">
            <input className={`field lav ${edit ? 'auto' : ''}`} readOnly placeholder="Pilih kategori barang" value={kategori ? kategori.nama : ''}
              onClick={() => !edit && setShowKat(true)} />
            {!edit && <button className="sq-btn" onClick={() => setShowKat(true)} aria-label="Pilih kategori"><Search size={20} /></button>}
          </div>

          <label className="m-label">Kode Barang</label>
          <div className="frow-m">
            <input className="field lav auto" readOnly placeholder="Kode barang (otomatis)" value={edit ? edit.kode_barang : kodePreview} />
            <Dropdown
              className="sm-wrap"
              align="right"
              renderTrigger={({ toggle }) => (
                <button className="field lav sel-trigger" onClick={toggle} type="button">
                  <span className={satuan ? '' : 'ph'}>{satuan || 'Satuan'}</span><ChevronDown size={14} />
                </button>
              )}
            >
              {({ close }) => (
                <div className="pill-list">
                  {SATUAN_OPTIONS.map((s) => (
                    <button key={s} className={`pill ${satuan === s ? 'sel' : ''}`} onClick={() => { setSatuan(s); close(); }}>{s}</button>
                  ))}
                </div>
              )}
            </Dropdown>
          </div>

          <label className="m-label">Nama Barang</label>
          <div className="frow-m">
            <input className="field lav" placeholder="Nama barang" value={nama} onChange={(e) => setNama(e.target.value)} />
            <input className="field lav sm" placeholder="Ukuran" value={ukuran} onChange={(e) => setUkuran(e.target.value)} />
          </div>
          {nama.trim() && ukuran.trim() && <div className="hint ok">Nama barang menjadi: {gabungNamaUkuran(nama, ukuran).toUpperCase()}</div>}

          {edit && <div className="hint">Kategori dan kode barang tidak bisa diubah.</div>}
          {err && <div className="msg err">{err}</div>}

          <div className="modal-actions">
            <button className="btn-cancel" onClick={onClose} disabled={saveStatus === 'saving'}>Batal</button>
            <SaveButton onClick={save} status={saveStatus} />
          </div>
        </div>
      </div>

      {showKat && <KategoriPickerModal onClose={() => setShowKat(false)} onPick={(k) => setKategori(k)} />}
    </>
  );
}

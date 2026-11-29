'use client';
import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { addBarangMasuk, updateBarangMasuk, findSpo, friendlyError, previewNoInputan } from '@/lib/bt';
import { fmtDate, todayISO } from '@/lib/utils';
import MasterPickerModal from './MasterPickerModal';
import SaveButton from '@/components/ui/SaveButton';

// edit = baris barang masuk yang sedang diedit (null = input baru)
export default function BarangMasukModal({ existing = [], onClose, onSaved, edit = null }) {
  const [spo, setSpo] = useState(edit?.no_spo || '');
  const [order, setOrder] = useState(edit ? { no_spo: edit.no_spo, nama_order: edit.nama_order, pemesan: edit.pemesan } : null);
  const [spoMsg, setSpoMsg] = useState('');
  const [looking, setLooking] = useState(false);
  const [barang, setBarang] = useState(edit ? { kode_barang: edit.kode_barang, nama_barang: edit.nama_barang, satuan: edit.satuan } : null);
  const [jumlah, setJumlah] = useState(edit ? String(edit.jumlah) : '');
  const [showPick, setShowPick] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  const noInputan = useMemo(() => (edit ? edit.no_inputan : previewNoInputan(existing)), [existing, edit]);
  const tanggal = fmtDate(edit ? edit.tanggal : todayISO()).replaceAll('/', '-');

  async function cari() {
    if (!spo.trim()) return;
    setLooking(true); setSpoMsg(''); setOrder(null);
    try {
      const o = await findSpo(spo);
      if (o) setOrder(o); else setSpoMsg('No SPO tidak ditemukan di Monitoring Order.');
    } catch (e) { setSpoMsg(friendlyError(e)); }
    setLooking(false);
  }

  async function save() {
    if (!order) return setErr('Cari No SPO dulu sampai nama order dan pemesan terisi.');
    if (!barang) return setErr('Pilih nama/kode barang dulu.');
    const qty = Number(jumlah);
    if (!(qty > 0)) return setErr('Jumlah harus lebih dari 0.');
    setSaveStatus('saving'); setErr('');
    try {
      const payload = { no_spo: order.no_spo, kode_barang: barang.kode_barang, jumlah: qty, nama_order: order.nama_order, pemesan: order.pemesan };
      if (edit) await updateBarangMasuk({ id: edit.id, ...payload });
      else await addBarangMasuk(payload);
      await onSaved();
      setSaveStatus('success');
      window.setTimeout(onClose, 720);
    } catch (e) { setErr(friendlyError(e)); setSaveStatus('idle'); }
  }

  return (
    <>
      <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus !== 'saving' && onClose()}>
        <div className="modal wide">
          <div className="modal-head">
            <h3>{edit ? 'EDIT BARANG MASUK' : 'INPUT BARANG MASUK'}</h3>
            <button className="x-btn" onClick={onClose} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
          </div>

          <div className="frow-m"><input className="field lav auto" readOnly value={edit ? tanggal : `${tanggal} (Otomatis)`} /></div>

          <div className="frow-m">
            <input className="field lav auto" readOnly placeholder="No Inputan (Otomatis)" value={noInputan} />
            <input className="field lav" placeholder="Input NO SPO" value={spo}
              onChange={(e) => { setSpo(e.target.value); setOrder(null); setSpoMsg(''); }}
              onKeyDown={(e) => e.key === 'Enter' && cari()} />
            <button className="sq-btn" onClick={cari} disabled={looking} aria-label="Cari SPO"><Search size={20} /></button>
          </div>
          {spoMsg && <div className="hint bad">{spoMsg}</div>}
          {order && !edit && <div className="hint ok">SPO ditemukan.</div>}

          <div className="frow-m">
            <input className="field lav auto" readOnly placeholder="Nama Order (Otomatis)" value={order?.nama_order || ''} title={order?.nama_order || ''} />
            <input className="field lav auto" readOnly placeholder="Pemesan (Otomatis)" value={order?.pemesan || ''} title={order?.pemesan || ''} />
          </div>

          <div className="box-group">
            <div className="frow-m">
              <input className="field lav" readOnly placeholder="Input Nama/Kode Barang" onClick={() => setShowPick(true)}
                value={barang ? `${barang.kode_barang} - ${barang.nama_barang}` : ''} />
              <button className="sq-btn" onClick={() => setShowPick(true)} aria-label="Cari barang"><Search size={20} /></button>
            </div>
            <div className="frow-m"><input className="field lav auto" readOnly placeholder="Satuan (Otomatis)" value={barang?.satuan || ''} /></div>
            <div className="frow-m">
              <input className="field lav" type="number" min="0" step="any" placeholder="Jumlah" value={jumlah} onChange={(e) => setJumlah(e.target.value)} />
            </div>
          </div>

          {err && <div className="msg err">{err}</div>}

          <div className="modal-actions">
            <button className="btn-cancel" onClick={onClose} disabled={saveStatus === 'saving'}>Batal</button>
            <SaveButton onClick={save} status={saveStatus} />
          </div>
        </div>
      </div>

      {showPick && <MasterPickerModal onClose={() => setShowPick(false)} onPick={setBarang} />}
    </>
  );
}

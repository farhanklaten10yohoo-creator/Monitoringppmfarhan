'use client';
import './spo.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, CloudDownload, Pencil, Plus, Trash2, X } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import SaveButton from '@/components/ui/SaveButton';
import { getLastUpdate } from '@/lib/data';
import { fmtNum, fmtUpdate } from '@/lib/utils';
import { parseSpoExcel } from '@/lib/spoExcel';
import {
  addBp, deleteBp, deleteManualStock, friendlyError, getMasterBahanCount, listAvailableRolls, listBpBySpo,
  listFileBySpo, listKertasBySpo, listManualStock, matchRollStock, saveManualStock,
  setBpStatus, setBpTidakButuh, uploadSpoRecords,
} from '@/lib/spo';
import { StatusText } from './SpoBits';

const closeAfter = (fn) => window.setTimeout(fn, 720);

/* ============ CATATAN (Keterangan Kertas / Keterangan File / Critical Point) ============ */
export function SpoNoteModal({ title, subtitle, placeholder, initial = '', onSave, onClose }) {
  const [text, setText] = useState(initial);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  async function save() {
    setSaveStatus('saving'); setErr('');
    try {
      await onSave(text.trim());
      setSaveStatus('success');
      closeAfter(onClose);
    } catch (e) { setErr(friendlyError(e)); setSaveStatus('idle'); }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus === 'idle' && onClose()}>
      <div className="modal wide">
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="x-btn" onClick={onClose} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>
        {subtitle && <div className="modal-sub">{subtitle}</div>}
        <div className="note-row">
          <textarea className="field area" autoFocus placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
          <SaveButton className="btn-green plus" status={saveStatus} onClick={save} aria-label="Simpan"><Plus size={24} /></SaveButton>
        </div>
        {initial && <div className="hint-line">Kosongkan teks lalu tekan + untuk menghapus catatan.</div>}
        {err && <div className="msg err" style={{ marginTop: 12 }}>{err}</div>}
      </div>
    </div>
  );
}

/* ============ PREVIEW (Dashboard: file / kertas / bahan penunjang per SPO) ============ */
const PREVIEWS = {
  file: {
    title: 'DAFTAR FILE', load: listFileBySpo, rowKey: (r) => r.pekerjaan,
    columns: [
      { key: 'pekerjaan', label: 'JENIS PEKERJAAN' },
      { key: 'status_file', label: 'STATUS FILE', render: (r) => r.status_file || <span className="stx bad">KOSONG</span> },
      { key: 'pic', label: 'PIC' },
    ],
  },
  kertas: {
    title: 'DAFTAR STOCK KERTAS', load: listKertasBySpo, rowKey: (r) => `${r.pekerjaan}|${r.kode_bahan}`,
    columns: [
      { key: 'pekerjaan', label: 'JENIS PEKERJAAN' },
      { key: 'kode_bahan', label: 'KODE KERTAS' },
      { key: 'status_kertas', label: 'STATUS KERTAS', render: (r) => <StatusText value={r.status_kertas} /> },
    ],
  },
  bp: {
    title: 'DAFTAR BARANG PENUNJANG', load: listBpBySpo, rowKey: (r) => r.id,
    emptyText: 'Belum ada bahan penunjang (atau SPO ditandai tidak butuh).',
    columns: [
      { key: 'nama', label: 'BAHAN PENUNJANG' },
      { key: 'status', label: 'STATUS USULAN', render: (r) => (r.status === 'diusulkan' ? <span className="stx ok">SUDAH DIUSULKAN</span> : <span className="stx bad">BELUM DI USULKAN</span>) },
    ],
  },
};

export function SpoPreviewModal({ kind, no_spo, onClose }) {
  const cfg = PREVIEWS[kind];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    cfg.load(no_spo)
      .then((d) => alive && setRows(d))
      .catch((e) => alive && setError(friendlyError(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [cfg, no_spo]);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide">
        <div className="modal-head">
          <h3>{cfg.title}</h3>
          <button className="x-btn" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        </div>
        <div className="modal-sub">{no_spo}</div>
        <DataTable plain fixedSize={8} columns={cfg.columns} rows={rows} loading={loading} error={error}
          rowKey={cfg.rowKey} emptyText={cfg.emptyText || 'Tidak ada data.'} />
      </div>
    </div>
  );
}

/* ============ TAMBAH BAHAN PENUNJANG ============ */
export function BpAddModal({ row, onClose, onSaved }) {
  const [nama, setNama] = useState('');
  const [status, setStatus] = useState('belum');
  const [tidakButuh, setTidakButuh] = useState(!!row.bp_tidak_butuh);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  async function save() {
    if (!nama.trim()) return setErr('Nama bahan penunjang wajib diisi.');
    setSaveStatus('saving'); setErr('');
    try {
      await addBp({ no_spo: row.no_spo, nama, status });
      if (tidakButuh) await setBpTidakButuh(row.no_spo, false); // sudah ada bahan penunjang -> tanda "tidak butuh" dicabut
      await onSaved();
      setSaveStatus('success');
      closeAfter(onClose);
    } catch (e) { setErr(friendlyError(e)); setSaveStatus('idle'); }
  }

  async function toggleTidak(v) {
    if (v && row.bp_total > 0) return setErr('Hapus dulu daftar bahan penunjang sebelum menandai "tidak butuh".');
    setErr('');
    try {
      await setBpTidakButuh(row.no_spo, v);
      setTidakButuh(v);
      await onSaved();
    } catch (e) { setErr(friendlyError(e)); }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus === 'idle' && onClose()}>
      <div className="modal wide">
        <div className="modal-head">
          <h3>TAMBAH BARANG PENUNJANG</h3>
          <button className="x-btn" onClick={onClose} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>
        <div className="modal-sub">{row.no_spo}</div>

        <div className="frow-m">
          <input className="field" style={{ margin: 0, flex: 1, minWidth: 0 }} autoFocus placeholder="Tambah bahan penunjang" value={nama}
            onChange={(e) => setNama(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <button className={`choice ok ${status === 'diusulkan' ? 'on' : ''}`} onClick={() => setStatus('diusulkan')} type="button">
            <span className="box">{status === 'diusulkan' && <Check size={13} strokeWidth={3} />}</span>Sudah<br />Usulan
          </button>
          <button className={`choice bad ${status === 'belum' ? 'on' : ''}`} onClick={() => setStatus('belum')} type="button">
            <span className="box">{status === 'belum' && <Check size={13} strokeWidth={3} />}</span>Belum<br />Usulan
          </button>
          <SaveButton className="btn-green plus" status={saveStatus} onClick={save} aria-label="Tambah"><Plus size={24} /></SaveButton>
        </div>

        <label className="check-line">
          <input type="checkbox" checked={tidakButuh} onChange={(e) => toggleTidak(e.target.checked)} />
          SPO ini tidak butuh bahan penunjang (status otomatis AMAN)
        </label>
        {err && <div className="msg err" style={{ marginTop: 12 }}>{err}</div>}
      </div>
    </div>
  );
}

/* ============ DAFTAR BAHAN PENUNJANG (tombol mata di Monitoring BP & CP) ============ */
export function BpListModal({ row, onClose, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listBpBySpo(row.no_spo)); setError(''); } catch (e) { setError(friendlyError(e)); }
    setLoading(false);
  }, [row.no_spo]);
  useEffect(() => { load(); }, [load]);

  const refresh = async () => { await load(); await onChanged(); };

  async function toggle(r) {
    try { await setBpStatus(r.id, r.status === 'diusulkan' ? 'belum' : 'diusulkan'); await refresh(); }
    catch (e) { window.alert(friendlyError(e)); }
  }
  async function remove(r) {
    if (!window.confirm(`Hapus bahan penunjang "${r.nama}"?`)) return;
    try { await deleteBp(r.id); await refresh(); } catch (e) { window.alert(friendlyError(e)); }
  }

  const columns = [
    { key: 'nama', label: 'BAHAN PENUNJANG' },
    {
      key: 'status', label: 'STATUS USULAN (klik untuk ubah)',
      render: (r) => (
        <button className={`chip-status ${r.status === 'diusulkan' ? 'ok' : 'bad'}`} onClick={(e) => { e.stopPropagation(); toggle(r); }}>
          <span>{r.status === 'diusulkan' ? 'SUDAH DIUSULKAN' : 'BELUM DI USULKAN'}</span>
        </button>
      ),
    },
    {
      key: 'aksi', label: 'HAPUS',
      render: (r) => (
        <div className="row-actions">
          <button className="row-act del" onClick={(e) => { e.stopPropagation(); remove(r); }} title="Hapus" aria-label="Hapus"><Trash2 size={13} /></button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal wide">
          <div className="modal-head">
            <h3>DAFTAR BARANG PENUNJANG</h3>
            <button className="x-btn" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
          </div>
          <div className="modal-sub">{row.no_spo}</div>
          <div className="m-head-row">
            <button className="btn-green" onClick={() => setShowAdd(true)}><Plus size={15} /> TAMBAH</button>
            {row.bp_tidak_butuh && rows.length === 0 && <span className="hint-line" style={{ margin: 0 }}>SPO ini ditandai tidak butuh bahan penunjang.</span>}
          </div>
          <DataTable plain fixedSize={8} columns={columns} rows={rows} loading={loading} error={error}
            rowKey={(r) => r.id} emptyText="Belum ada bahan penunjang." />
        </div>
      </div>
      {showAdd && <BpAddModal row={{ ...row, bp_total: rows.length }} onClose={() => setShowAdd(false)} onSaved={refresh} />}
    </>
  );
}

/* ============ UPLOAD FILE ============ */
const UPLOADS = {
  spo_data: { title: 'Upload Data SPO', note: 'Baris dengan No. SPO tidak lengkap (mis. "OL", "EKS") otomatis diabaikan.' },
  spo_stock: { title: 'Upload Stock Kertas', note: 'Seluruh data stock lama akan DIGANTI dengan isi file ini (master kode bahan & input manual tetap tersimpan).' },
  spo_file: { title: 'Upload Data File (Artwork)', note: 'Baris dengan no_spo tidak lengkap otomatis diabaikan. File besar bisa memakan waktu.' },
};

export function SpoUploadModal({ kind, onClose, onDone }) {
  const cfg = UPLOADS[kind];
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [last, setLast] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => { getLastUpdate(kind).then(setLast); }, [kind]);

  // popup "Berhasil" tampil sebentar lalu menutup sendiri
  useEffect(() => {
    if (saveStatus !== 'success') return undefined;
    const t = window.setTimeout(() => setSaveStatus('idle'), 900);
    return () => window.clearTimeout(t);
  }, [saveStatus]);

  const pick = (f) => { setFile(f || null); setMsg({ type: '', text: '' }); };
  const close = () => { if (saveStatus === 'saving') return; onClose(); };

  async function upload() {
    if (!file) return setMsg({ type: 'err', text: 'Pilih file Excel dulu.' });
    setSaveStatus('saving'); setMsg({ type: '', text: '' });
    try {
      const { records, warnings, skipped } = await parseSpoExcel(file, kind);
      if (!records.length) throw new Error(skipped ? `Semua ${skipped} baris diabaikan (No. SPO tidak lengkap).` : 'Tidak ada baris data yang terbaca.');
      await uploadSpoRecords(kind, records);
      await onDone();
      setLast(new Date().toISOString());
      setMsg({
        type: 'ok',
        text: `Berhasil: ${records.length.toLocaleString('id-ID')} baris diperbarui.`
          + (skipped ? ` ${skipped.toLocaleString('id-ID')} baris diabaikan (No. SPO tidak lengkap).` : '')
          + (warnings.length ? ` Kolom tidak ditemukan: ${warnings.join(', ')}.` : ''),
      });
      setFile(null);
      setSaveStatus('success');
    } catch (e) {
      setMsg({ type: 'err', text: friendlyError(e) });
      setSaveStatus('idle');
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal">
        <div className="modal-head">
          <h3>{cfg.title}</h3>
          <button className="x-btn" onClick={close} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>
        <div className="modal-sub">{cfg.note}{last ? ` · Terakhir diperbarui: ${fmtUpdate(last)}` : ''}</div>

        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        >
          <CloudDownload size={26} />
          {file ? <p className="fname">{file.name}</p> : (
            <p>Drag &amp; Drop your files or <span className="browse" onClick={() => inputRef.current?.click()}>Browse</span></p>
          )}
          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </div>

        {msg.text && <div className={`msg ${msg.type}`}>{msg.text}</div>}

        <div className="modal-actions">
          <button className={msg.type === 'ok' ? 'btn-soft' : 'btn-cancel'} onClick={close} disabled={saveStatus === 'saving'}>{msg.type === 'ok' ? 'Tutup' : 'Batal'}</button>
          <SaveButton className="btn-green" status={saveStatus} onClick={upload}>Upload</SaveButton>
        </div>
      </div>
    </div>
  );
}

/* ============ TAMBAH KODE BAHAN & UPLOAD MASTER BAHAN (MONITORING KERTAS) ============ */
export function SpoStockAddModal({ initialKode = '', missingKodes = [], existingMap = {}, onClose, onSaved }) {
  const [tab, setTab] = useState('manual'); // 'manual' | 'master'
  const [kode, setKode] = useState(initialKode);
  const [nama, setNama] = useState(() => (initialKode ? existingMap[initialKode]?.nama_kertas || '' : ''));
  const [showSugg, setShowSugg] = useState(false);
  const [rolls, setRolls] = useState([]);
  const [manualRows, setManualRows] = useState([]);
  const [showManual, setShowManual] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');
  const kodeRef = useRef(null);
  const namaRef = useRef(null);

  // state tab Upload Master Bahan
  const [mFile, setMFile] = useState(null);
  const [mDrag, setMDrag] = useState(false);
  const [mStatus, setMStatus] = useState('idle');
  const [mMsg, setMMsg] = useState({ type: '', text: '' });
  const [mCount, setMCount] = useState(undefined); // undefined = loading, null = tabel belum dibuat, number = jumlah
  const [mLast, setMLast] = useState(null);
  const mInputRef = useRef(null);

  const loadManual = useCallback(async () => {
    try { setManualRows(await listManualStock()); } catch { /* abaikan */ }
  }, []);

  const loadMasterInfo = useCallback(async () => {
    try {
      const [cnt, lastUpd] = await Promise.all([getMasterBahanCount(), getLastUpdate('spo_master_bahan')]);
      setMCount(cnt);
      setMLast(lastUpd);
    } catch { /* abaikan */ }
  }, []);

  useEffect(() => {
    let alive = true;
    listAvailableRolls().then((d) => alive && setRolls(d)).catch(() => {});
    loadManual();
    loadMasterInfo();
    return () => { alive = false; };
  }, [loadManual, loadMasterInfo]);

  useEffect(() => {
    if (tab !== 'manual') return;
    if (initialKode) namaRef.current?.focus();
    else kodeRef.current?.focus();
  }, [initialKode, tab]);

  useEffect(() => {
    if (mStatus !== 'success') return undefined;
    const t = window.setTimeout(() => setMStatus('idle'), 900);
    return () => window.clearTimeout(t);
  }, [mStatus]);

  const trimmedKode = kode.trim();
  const exist = trimmedKode ? existingMap[trimmedKode] : null;
  const missMatch = useMemo(
    () => (trimmedKode ? missingKodes.find((x) => x.kode_bahan === trimmedKode) || null : null),
    [trimmedKode, missingKodes],
  );

  const sugg = useMemo(() => {
    if (!missingKodes.length) return [];
    const q = trimmedKode.toLowerCase();
    if (!q) return missingKodes.slice(0, 6);
    if (missMatch) return [];
    return missingKodes.filter((x) => `${x.kode_bahan} ${x.sampleOrder}`.toLowerCase().includes(q)).slice(0, 8);
  }, [missingKodes, trimmedKode, missMatch]);

  const rollCheck = useMemo(() => (nama.trim() ? matchRollStock(nama, rolls) : null), [nama, rolls]);

  const busy = saveStatus === 'saving' || mStatus === 'saving';
  const close = () => { if (busy) return; onClose(); };

  function pickKode(k) {
    setKode(k);
    setShowSugg(false);
    setErr('');
    if (!nama.trim() && existingMap[k]?.nama_kertas) setNama(existingMap[k].nama_kertas);
    window.setTimeout(() => namaRef.current?.focus(), 0);
  }

  async function save() {
    if (!trimmedKode) return setErr('Kode bahan wajib diisi.');
    if (!nama.trim()) return setErr('Nama kertas wajib diisi.');
    setSaveStatus('saving'); setErr('');
    try {
      await saveManualStock({ kode_bahan: trimmedKode, nama_bahan: nama.trim() });
      await onSaved();
      setSaveStatus('success');
      closeAfter(onClose);
    } catch (e) {
      setErr(friendlyError(e));
      setSaveStatus('idle');
    }
  }

  async function removeManual(m) {
    if (!window.confirm(`Hapus kode bahan manual "${m.kode_bahan}" (${m.nama_bahan})?`)) return;
    setErr('');
    try {
      await deleteManualStock(m.kode_bahan);
      await loadManual();
      await onSaved();
    } catch (e) { setErr(friendlyError(e)); }
  }

  const pickMaster = (f) => { setMFile(f || null); setMMsg({ type: '', text: '' }); };

  async function uploadMaster() {
    if (!mFile) return setMMsg({ type: 'err', text: 'Pilih file Excel/CSV master kode bahan dulu.' });
    setMStatus('saving'); setMMsg({ type: '', text: '' });
    try {
      const { records, skipped } = await parseSpoExcel(mFile, 'spo_master_bahan');
      if (!records.length) throw new Error('Tidak ada baris kode bahan yang terbaca. Pastikan ada kolom "Kode Bahan" dan "Nama Bahan".');
      await uploadSpoRecords('spo_master_bahan', records);
      await Promise.all([onSaved(), loadMasterInfo()]);
      setMMsg({
        type: 'ok',
        text: `Berhasil menyimpan ${records.length.toLocaleString('id-ID')} kode bahan ke master database.`
          + (skipped ? ` (${skipped.toLocaleString('id-ID')} baris kosong diabaikan.)` : ''),
      });
      setMFile(null);
      setMStatus('success');
    } catch (e) {
      const msg = e?.code === '42P01' || e?.code === 'PGRST205' || /does not exist|schema cache/i.test(e?.message || '')
        ? 'Tabel spo_master_bahan belum dibuat. Jalankan file supabase/spo_master_bahan.sql di Supabase SQL Editor dulu.'
        : friendlyError(e);
      setMMsg({ type: 'err', text: msg });
      setMStatus('idle');
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wide">
        <div className="modal-head">
          <h3>{tab === 'master' ? 'MASTER KODE BAHAN' : 'TAMBAH KODE BAHAN'}</h3>
          <button className="x-btn" onClick={close} disabled={busy} aria-label="Tutup"><X size={20} /></button>
        </div>

        <div className="spo-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'manual'}
            className={tab === 'manual' ? 'on' : ''}
            onMouseDown={(e) => { e.preventDefault(); if (!busy) setTab('manual'); }}
            onClick={() => !busy && setTab('manual')}
            disabled={busy}
          >
            Input Manual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'master'}
            className={tab === 'master' ? 'on' : ''}
            onMouseDown={(e) => { e.preventDefault(); if (!busy) { setShowSugg(false); setTab('master'); } }}
            onClick={() => { if (!busy) { setShowSugg(false); setTab('master'); } }}
            disabled={busy}
          >
            Upload Master Bahan{typeof mCount === 'number' && mCount > 0 ? ` (${fmtNum(mCount)})` : ''}
          </button>
        </div>

        {tab === 'master' ? (
          <>
            <div className="modal-sub">
              Unggah file daftar seluruh kode bahan (Excel / CSV). Hanya <b>Kode Bahan, Nama Bahan, Ukuran, dan Unit</b> yang disimpan permanen sebagai referensi nama — angka stok tetap 100% dari Upload Stock Kertas rutin.
              {mLast ? ` · Terakhir diperbarui: ${fmtUpdate(mLast)}` : ''}
            </div>

            {mCount === null && (
              <div className="stock-preview warn">
                Tabel <b>spo_master_bahan</b> belum ada di database. Jalankan dulu file <b>supabase/spo_master_bahan.sql</b> di Supabase &gt; SQL Editor.
              </div>
            )}
            {typeof mCount === 'number' && mCount > 0 && (
              <div className="hint ok">Saat ini tersimpan {fmtNum(mCount)} kode bahan di database master (tidak terhapus saat upload stok rutin).</div>
            )}

            <div
              className={`dropzone ${mDrag ? 'drag' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setMDrag(true); }}
              onDragLeave={() => setMDrag(false)}
              onDrop={(e) => { e.preventDefault(); setMDrag(false); pickMaster(e.dataTransfer.files?.[0]); }}
            >
              <CloudDownload size={26} />
              {mFile ? <p className="fname">{mFile.name}</p> : (
                <p>Drag &amp; Drop file Master Bahan (.xlsx / .csv) atau <span className="browse" onClick={() => mInputRef.current?.click()}>Browse</span></p>
              )}
              <input ref={mInputRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => pickMaster(e.target.files?.[0])} />
            </div>

            {mMsg.text && <div className={`msg ${mMsg.type}`}>{mMsg.text}</div>}

            <div className="modal-actions">
              <button className={mMsg.type === 'ok' ? 'btn-soft' : 'btn-cancel'} onClick={close} disabled={busy}>{mMsg.type === 'ok' ? 'Tutup' : 'Batal'}</button>
              <SaveButton className="btn-green" status={mStatus} onClick={uploadMaster}>Upload Master</SaveButton>
            </div>
          </>
        ) : (
          <>
            <div className="modal-sub">
              Masukkan kode bahan &amp; nama kertas secara satuan (untuk kode baru yang belum ada di file Stock Kertas maupun Master Bahan).
            </div>

            <label className="m-label" htmlFor="spo-kode-input">Kode Bahan</label>
            <input
              ref={kodeRef}
              id="spo-kode-input"
              className="field"
              placeholder="Contoh: 120-01-02-0369"
              value={kode}
              disabled={busy}
              onFocus={() => setShowSugg(true)}
              onBlur={() => setShowSugg(false)}
              onChange={(e) => { setKode(e.target.value); setShowSugg(true); if (err) setErr(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setShowSugg(false); namaRef.current?.focus(); } }}
            />

            {showSugg && sugg.length > 0 && (
              <div className="spo-suggest">
                {sugg.map((item) => (
                  <button
                    key={item.kode_bahan}
                    type="button"
                    className="spo-sug"
                    onMouseDown={(e) => { e.preventDefault(); pickKode(item.kode_bahan); }}
                  >
                    <b>{item.kode_bahan}</b>
                    <span>{item.sampleOrder || 'Nama kertas belum ada'}</span>
                    <small>{item.count} baris</small>
                  </button>
                ))}
              </div>
            )}

            {missMatch && (
              <div className="hint ok">Kode ditemukan di Monitoring Kertas ({missMatch.count} baris belum memiliki nama kertas).</div>
            )}
            {!missMatch && exist?.nama_kertas && (
              <div className="hint">
                Kode ini sudah ada di data stock (Stock: {fmtNum(exist.stock ?? 0)}). Menyimpan hanya akan memperbarui Nama Kertas tanpa mengubah angka stock.
              </div>
            )}

            <label className="m-label" htmlFor="spo-nama-input">Nama Kertas</label>
            <input
              ref={namaRef}
              id="spo-nama-input"
              className="field"
              placeholder="Contoh: Art Carton 190 gr GCA 88 x 100"
              value={nama}
              disabled={busy}
              onChange={(e) => { setNama(e.target.value); if (err) setErr(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}
            />

            {rollCheck && (
              rollCheck.matches.length > 0 ? (
                <div className="stock-preview ok">
                  <b>Cocok dengan stock roll:</b> {rollCheck.matches[0].nama_bahan} (Stock: {fmtNum(rollCheck.matches[0].aktual)})
                  {rollCheck.matches.length > 1 ? ` +${rollCheck.matches.length - 1} roll lainnya` : ''} — status akan otomatis menjadi <b>STOCK ROLL AMAN</b>.
                </div>
              ) : rollCheck.parsed.jenis && rollCheck.parsed.gsm !== null && rollCheck.parsed.dim1 !== null ? (
                <div className="stock-preview">
                  Terbaca: jenis <b>{rollCheck.parsed.jenis}</b> &middot; <b>{rollCheck.parsed.gsm} gr</b> &middot; ukuran <b>{rollCheck.parsed.dim1} &times; {rollCheck.parsed.dim2}</b>. Belum ada stock roll yang cocok saat ini (status tetap KURANG).
                </div>
              ) : (
                <div className="stock-preview warn">
                  Tips: akhiri nama kertas dengan gramatur &amp; ukuran (mis. <b>CD 45 gr Adiprima 61 x 84</b> atau <b>Art Carton 190 gr GCA 88 x 100</b>) agar sistem bisa mencocokkan otomatis dengan stock roll.
                </div>
              )
            )}

            {err && <div className="msg err">{err}</div>}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={close} disabled={busy}>Batal</button>
              <SaveButton className="btn-green" status={saveStatus} onClick={save}>Simpan</SaveButton>
            </div>

            {manualRows.length > 0 && (
              <div className="manual-wrap">
                <button
                  type="button"
                  className={`manual-toggle ${showManual ? 'open' : ''}`}
                  onClick={() => setShowManual((v) => !v)}
                >
                  <span>Kode Bahan Manual Tersimpan ({manualRows.length})</span>
                  <ChevronDown size={15} />
                </button>
                {showManual && (
                  <div className="manual-list">
                    {manualRows.map((m) => (
                      <div key={m.kode_bahan} className="manual-item">
                        <div className="manual-info">
                          <b>{m.kode_bahan}</b>
                          <span title={m.nama_bahan}>{m.nama_bahan}</span>
                        </div>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-act"
                            title="Edit"
                            aria-label="Edit"
                            onClick={() => {
                              setKode(m.kode_bahan);
                              setNama(m.nama_bahan || '');
                              setShowSugg(false);
                              setErr('');
                              window.setTimeout(() => namaRef.current?.focus(), 0);
                            }}
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            className="row-act del"
                            title="Hapus"
                            aria-label="Hapus"
                            onClick={() => removeManual(m)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
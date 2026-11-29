'use client';
import './spo.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CloudDownload, Plus, Trash2, X } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import SaveButton from '@/components/ui/SaveButton';
import { getLastUpdate } from '@/lib/data';
import { fmtUpdate } from '@/lib/utils';
import { parseSpoExcel } from '@/lib/spoExcel';
import {
  addBp, deleteBp, friendlyError, listBpBySpo, listFileBySpo, listKertasBySpo,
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
  spo_stock: { title: 'Upload Stock Kertas', note: 'Seluruh data stock lama akan DIGANTI dengan isi file ini.' },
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
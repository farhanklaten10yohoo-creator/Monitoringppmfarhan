'use client';
import './wip.css';
import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import SaveButton from '@/components/ui/SaveButton';
import DateField from '@/components/ui/DateField';
import { KOMPONEN_STATUS_OPTIONS, friendlyWipError, saveWipProgress } from '@/lib/wip';

/** Modal input progres WIP. Bisa dibuka untuk SUBRPO tertentu atau kosong (cari SUBRPO dulu). */
export function WipProgressModal({ open, rows = [], initialSubrpo = '', onClose, onSaved }) {
  const [subrpo, setSubrpo] = useState('');
  const [kategori, setKategori] = useState('');
  const [detail, setDetail] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [targetKet, setTargetKet] = useState('');
  const [mesin, setMesin] = useState('');
  const [pic, setPic] = useState('');
  const [bmUsul, setBmUsul] = useState(false);
  const [cover, setCover] = useState('-');
  const [shbd, setShbd] = useState('-');
  const [isi, setIsi] = useState('-');
  const [catatan, setCatatan] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [pengajuan, setPengajuan] = useState(false);

  const [saveStatus, setSaveStatus] = useState('idle');
  const [err, setErr] = useState('');

  const match = useMemo(() => {
    const q = subrpo.trim().toUpperCase();
    return q ? rows.find((r) => r.no_subrpo.toUpperCase() === q) || null : null;
  }, [rows, subrpo]);

  const suggestions = useMemo(() => {
    const q = subrpo.trim().toLowerCase();
    if (!q || match) return [];
    return rows.filter((r) => `${r.no_subrpo} ${r.no_spo || ''} ${r.nama_order || ''}`.toLowerCase().includes(q)).slice(0, 8);
  }, [rows, subrpo, match]);

  function fillFromRow(r) {
    const normP = (v) => (String(v || '').toUpperCase() === 'SELESAI' ? 'V' : v || '-');
    setKategori(r?.kategori_progres || '');
    setDetail(r?.detail_progres || '');
    setTargetDate(r?.target_selesai || '');
    setTargetKet(r?.target_ket || '');
    setMesin(r?.mesin_cetak_bm || '');
    setPic(r?.pic || '');
    setBmUsul(!!r?.bm_diusulkan);
    setCover(normP(r?.status_cover));
    setShbd(normP(r?.status_shbd));
    setIsi(normP(r?.status_isi));
    setCatatan(r?.catatan || '');
    setUrgent(!!r?.urgent);
    setPengajuan(!!r?.pengajuan_close);
  }

  useEffect(() => {
    if (!open) return;
    setSaveStatus('idle');
    setErr('');
    const key = (initialSubrpo || '').trim().toUpperCase();
    setSubrpo(key);
    fillFromRow(key ? rows.find((r) => r.no_subrpo.toUpperCase() === key) : null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialSubrpo]);

  if (!open) return null;

  const close = () => { if (saveStatus !== 'saving') onClose(); };

  async function save() {
    if (!match) return setErr('Pilih No. SUBRPO yang valid dulu.');
    setSaveStatus('saving');
    setErr('');
    const T = (v) => v.trim().toUpperCase() || null;
    try {
      await saveWipProgress(match.no_subrpo, {
        kategori_progres: T(kategori),
        detail_progres: T(detail),
        target_selesai: targetDate || null,
        target_ket: T(targetKet),
        mesin_cetak_bm: T(mesin),
        pic: T(pic),
        bm_diusulkan: bmUsul,
        status_cover: bmUsul ? cover : null,
        status_shbd: bmUsul ? shbd : null,
        status_isi: bmUsul ? isi : null,
        catatan: catatan.trim() || null,
        urgent,
        pengajuan_close: pengajuan,
      });
      setSaveStatus('success');
      await onSaved?.();
      window.setTimeout(onClose, 680);
    } catch (e) {
      setErr(friendlyWipError(e));
      setSaveStatus('idle');
    }
  }

  const PARTS = [
    { label: 'Pelapis / Cover', val: cover, set: setCover },
    { label: 'SHBD (Sheetblade)', val: shbd, set: setShbd },
    { label: 'Isi', val: isi, set: setIsi },
  ];

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wip-modal">
        <div className="modal-head">
          <h3>Input Progres WIP</h3>
          <button className="x-btn" onClick={close} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
        </div>

        <div className="wip-modal-body">
          <div className="wip-form-sec">
            <label className="wip-label">NO. SUBRPO</label>
            <input
              className="field"
              placeholder="Isikan No. SUBRPO atau No SPO di sini..."
              value={subrpo}
              onChange={(e) => {
                const v = e.target.value;
                setSubrpo(v);
                const exact = rows.find((r) => r.no_subrpo.toUpperCase() === v.trim().toUpperCase());
                if (exact) fillFromRow(exact);
              }}
            />
            {suggestions.length > 0 && (
              <div className="spo-suggest">
                {suggestions.map((r) => (
                  <button type="button" key={r.no_subrpo} className="spo-sug" onClick={() => { setSubrpo(r.no_subrpo); fillFromRow(r); }}>
                    <b>{r.no_subrpo}</b><span>{r.nama_order}</span><small>{r.no_spo || '-'}</small>
                  </button>
                ))}
              </div>
            )}
            {subrpo.trim() && (
              <div className={`spo-hint ${match ? '' : 'bad'}`}>
                {match ? `${match.no_spo ? `[${match.no_spo}] ` : ''}${match.nama_order}` : 'SUBRPO tidak ditemukan'}
              </div>
            )}
          </div>

          <div className="wip-grid-2 wip-form-sec">
            <div>
              <label className="wip-label">PROGRES UTAMA</label>
              <input className="field" placeholder="Isikan progres utama di sini..." value={kategori} onChange={(e) => setKategori(e.target.value)} />
            </div>
            <div>
              <label className="wip-label">DETAIL PROGRES</label>
              <input className="field" placeholder="Isikan detail progres di sini..." value={detail} onChange={(e) => setDetail(e.target.value)} />
            </div>
          </div>

          <div className="wip-grid-2 wip-form-sec">
            <div>
              <label className="wip-label">TARGET SELESAI</label>
              <div className="wip-date-row">
                <DateField value={targetDate} onChange={(v) => setTargetDate(v)} />
                {targetDate && <button type="button" className="wip-clear-date" onClick={() => setTargetDate('')}>Hapus</button>}
              </div>
            </div>
            <div>
              <label className="wip-label">KETERANGAN TARGET</label>
              <input className="field" placeholder="Isikan keterangan target di sini..." value={targetKet} onChange={(e) => setTargetKet(e.target.value)} />
            </div>
          </div>

          <div className="wip-grid-2 wip-form-sec">
            <div>
              <label className="wip-label">PIC</label>
              <input className="field" placeholder="Isikan PIC di sini..." value={pic} onChange={(e) => setPic(e.target.value)} />
            </div>
            <div>
              <label className="wip-label">MESIN CETAK BM</label>
              <input className="field" placeholder="Isikan mesin cetak BM di sini..." value={mesin} onChange={(e) => setMesin(e.target.value)} />
            </div>
          </div>

          <label className="wip-label">STATUS KOMPONEN PEMENUHAN OPLAH</label>
          <div className={`wip-parts-box ${bmUsul ? '' : 'off'}`}>
            <label className="check-line wip-usul">
              <input type="checkbox" checked={bmUsul} onChange={(e) => setBmUsul(e.target.checked)} />
              <b>BM sudah diusulkan</b>
            </label>
            {PARTS.map((p) => (
              <div key={p.label} className="wip-part-row">
                <span className="wip-part-name">{p.label}</span>
                <div className="wip-part-opts">
                  {KOMPONEN_STATUS_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt}
                      disabled={!bmUsul}
                      className={`wip-chip ${String(p.val || '-').toUpperCase() === opt ? 'on' : ''}`}
                      onClick={() => p.set(opt)}
                    >
                      {opt === 'PROSES' ? 'Proses' : opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="wip-form-sec">
            <label className="wip-label">NOTE</label>
            <textarea className="field area" placeholder="Isikan catatan di sini..." value={catatan} onChange={(e) => setCatatan(e.target.value)} />
            <div className="wip-flag-lines">
              <label className="check-line"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> <b>SPO Urgent</b></label>
              <label className="check-line"><input type="checkbox" checked={pengajuan} onChange={(e) => setPengajuan(e.target.checked)} /> <b>Pengajuan Close (V)</b></label>
            </div>
          </div>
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

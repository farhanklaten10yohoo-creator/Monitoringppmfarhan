'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Check, Plus, Trash2, X, CalendarClock, TriangleAlert, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Dropdown from '@/components/ui/Dropdown';
import DateField from '@/components/ui/DateField';
import SaveButton from '@/components/ui/SaveButton';
import { listAlarms, addAlarm, setAlarmDone, deleteAlarm, getSpoInfo, searchSpo, findSpoExact, notifyAlarm } from '@/lib/data';
import { todayISO, diffDays, deadlineBasis, addDaysISO, fmtLong } from '@/lib/utils';

const DATE_PRESETS = [
  { days: 0, label: 'Hari ini' },
  { days: 1, label: 'Besok' },
  { days: 3, label: '+3 hari' },
  { days: 7, label: '+7 hari' },
  { days: 14, label: '+14 hari' },
];

/** Hitung status satu alarm. Prioritas pakai tanggal aktif bebas (remind_from); fallback ke H- untuk data lama. */
function evalAlarm(a, info, today) {
  const basis = info ? deadlineBasis(info) : null;
  const diff = basis ? diffDays(today, basis) : null;
  const from = a.remind_from || (basis ? addDaysISO(basis, -(a.h_minus ?? 0)) : null);
  const badge = a.remind_from ? `Aktif ${fmtLong(a.remind_from)}` : `H-${a.h_minus ?? 0}`;

  if (a.selesai) return { kind: 'done', rank: 4, basis, diff, from, badge, label: 'Selesai' };
  if (!from) return { kind: 'unknown', rank: 3, basis, diff, from: null, badge, label: 'Jadwal pengingat belum ditentukan' };

  if (today >= from) {
    const dlLabel = diff === null
      ? (from === today ? 'Aktif hari ini' : `Aktif sejak ${fmtLong(from)}`)
      : diff < 0 ? `Terlewat ${-diff} hari` : diff === 0 ? 'Deadline hari ini' : `${diff} hari lagi`;
    const tone = diff !== null && diff <= 0 ? 'late' : 'warn';
    return { kind: 'due', tone, rank: 0, basis, diff, from, badge, label: dlLabel };
  }

  const waitDays = diffDays(today, from);
  const waitLabel = waitDays === 1 ? 'Aktif besok' : `Aktif ${fmtLong(from)} (${waitDays} hari lagi)`;
  return { kind: 'wait', rank: 1, basis, diff, from, badge, label: waitLabel };
}

function friendlyErr(e) {
  const msg = e?.message || '';
  if (e?.code === '42703' || e?.code === 'PGRST204' || /remind_from/i.test(msg)) {
    return 'Kolom jadwal baru (remind_from) belum ditambahkan di Supabase. Jalankan ulang supabase/alarm.sql di Supabase SQL Editor.';
  }
  if (e?.code === '42P01' || e?.code === 'PGRST205' || /does not exist|schema cache/i.test(msg)) {
    return 'Tabel alarm belum dibuat. Jalankan file supabase/alarm.sql di Supabase (SQL Editor).';
  }
  return msg || 'Terjadi kesalahan.';
}

const relText = (diff) => (diff < 0 ? `terlewat ${-diff} hari` : diff === 0 ? 'hari ini' : `${diff} hari lagi`);

const TelegramLogo = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true">
    <path d="M21.9 4.6c.2-.9-.6-1.6-1.5-1.3L2.6 10.2c-.9.4-.9 1.6.1 1.9l4.5 1.4 1.7 5.3c.2.7 1.1.9 1.6.4l2.5-2.5 4.8 3.5c.7.5 1.7.1 1.9-.7L21.9 4.6zm-4.1 3.7-7.2 6.5-.3 2.9-1.2-3.8 8.7-5.6z" />
  </svg>
);

const WhatsAppLogo = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3a8.2 8.2 0 1 1 6.9 3.7zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1s-.6.8-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-2-1.2 7.3 7.3 0 0 1-1.4-1.7c-.1-.2 0-.4.1-.5l.4-.5c.1-.1.2-.3.2-.4.1-.2 0-.3 0-.4s-.6-1.4-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.6 2.5 4 3.5.6.2 1 .4 1.4.5.6.2 1.1.2 1.5.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3z" />
  </svg>
);

export default function AlarmBell() {
  const [alarms, setAlarms] = useState([]);
  const [info, setInfo] = useState({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [today, setToday] = useState(todayISO());
  const [popup, setPopup] = useState(false);
  const [notif, setNotif] = useState({ busy: '', msg: '', ok: true });

  // form tambah alarm
  const [showForm, setShowForm] = useState(false);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(null);
  const [sugg, setSugg] = useState([]);
  const [remindFrom, setRemindFrom] = useState(() => todayISO());
  const [catatan, setCatatan] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [formErr, setFormErr] = useState('');

  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async () => {
    try {
      const list = await listAlarms();
      const map = await getSpoInfo([...new Set(list.map((a) => a.no_spo))]);
      if (!alive.current) return null;
      setAlarms(list); setInfo(map); setErr('');
      return { list, map };
    } catch (e) {
      if (alive.current) setErr(friendlyErr(e));
      return null;
    }
  }, []);

  // muat pertama kali; kalau ada alarm yang sudah waktunya, tampilkan pesan peringatan (sekali per login)
  useEffect(() => {
    let timer;
    load().then((r) => {
      if (!alive.current) return;
      setLoading(false);
      if (!r) return;
      const t = todayISO();
      if (r.list.some((a) => evalAlarm(a, r.map[a.no_spo], t).kind === 'due')) {
        timer = setTimeout(() => alive.current && setPopup(true), 800);
      }
    });
    const tick = setInterval(() => setToday(todayISO()), 60 * 1000);   // ganti hari tanpa refresh
    const refresh = setInterval(load, 5 * 60 * 1000);                  // sinkron dengan perubahan dari user lain
    return () => { clearTimeout(timer); clearInterval(tick); clearInterval(refresh); };
  }, [load]);

  const view = alarms
    .map((a) => ({ a, ev: evalAlarm(a, info[a.no_spo], today) }))
    .sort((x, y) => x.ev.rank - y.ev.rank || (x.ev.from || '9999').localeCompare(y.ev.from || '9999') || (x.ev.diff ?? 9999) - (y.ev.diff ?? 9999));
  const due = view.filter((v) => v.ev.kind === 'due');

  // saran No SPO saat mengetik
  useEffect(() => {
    if (!showForm || picked || q.trim().length < 2) { setSugg([]); return; }
    const t = setTimeout(async () => {
      try { const r = await searchSpo(q.trim()); if (alive.current) setSugg(r); } catch { /* abaikan */ }
    }, 250);
    return () => clearTimeout(t);
  }, [q, picked, showForm]);

  const closeForm = () => {
    setShowForm(false); setQ(''); setPicked(null); setSugg([]); setRemindFrom(todayISO()); setCatatan('');
    setFormErr(''); setSaveStatus('idle');
  };

  async function save() {
    if (!q.trim()) return setFormErr('Isi No SPO dulu.');
    if (!remindFrom) return setFormErr('Pilih tanggal mulai aktif pengingat.');
    setSaveStatus('saving'); setFormErr('');
    try {
      const row = picked || (await findSpoExact(q.trim()).catch(() => null));
      const noSpo = row ? row.no_spo : q.trim().toUpperCase();
      await addAlarm({ no_spo: noSpo, remind_from: remindFrom, h_minus: 0, catatan: catatan.trim() });
      await load();
      setSaveStatus('success');
      window.setTimeout(closeForm, 720);
    } catch (e) {
      setFormErr(friendlyErr(e));
      setSaveStatus('idle');
    }
  }

  async function toggleDone(a) {
    setAlarms((p) => p.map((x) => (x.id === a.id ? { ...x, selesai: !x.selesai } : x)));
    try { await setAlarmDone(a.id, !a.selesai); } catch (e) { setErr(friendlyErr(e)); load(); }
  }
  async function remove(a) {
    setAlarms((p) => p.filter((x) => x.id !== a.id));
    try { await deleteAlarm(a.id); } catch (e) { setErr(friendlyErr(e)); load(); }
  }

  // kirim ringkasan ke Telegram / WhatsApp sekarang (atau pesan tes)
  async function sendChannel(channel, test) {
    const label = channel === 'whatsapp' ? 'WhatsApp' : 'Telegram';
    setNotif({ busy: channel, msg: '', ok: true });
    try {
      const r = await notifyAlarm({ channel, test });
      if (alive.current) setNotif({ busy: '', msg: r.message || 'Terkirim.', ok: true });
      if (!test) load();
    } catch (e) {
      if (alive.current) setNotif({ busy: '', msg: e.message || `Gagal mengirim ke ${label}.`, ok: false });
    }
  }

  // pratinjau di form
  const basis = picked ? deadlineBasis(picked) : null;
  const startDiff = remindFrom ? diffDays(today, remindFrom) : null;
  const preview = (picked || remindFrom)
    ? {
        basis,
        diff: basis ? diffDays(today, basis) : null,
        from: remindFrom,
        activeNow: remindFrom ? today >= remindFrom : false,
        startDiff,
      }
    : null;

  return (
    <>
      <Dropdown
        align="right"
        panelClass="notes-panel alarm-panel"
        renderTrigger={({ open, toggle }) => (
          <button className={`bell-btn alarm-btn ${due.length ? 'ringing' : ''} ${open ? 'open' : ''}`} onClick={toggle} aria-label="Alarm SPO" title="Alarm SPO urgent">
            <BellRing size={22} strokeWidth={1.6} />
            {due.length > 0 && <motion.span key={due.length} className="bell-badge alarm-badge" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 16 }}>{due.length > 99 ? '99+' : due.length}</motion.span>}
          </button>
        )}
      >
        {({ close }) => (
          <div className="notes">
            <div className="notes-title">
              <span>Alarm SPO<small className="notes-mod">PERINGATAN URGENT</small></span>
              <button className="pen-btn" onClick={() => { close(); setShowForm(true); }} title="Tambah alarm" aria-label="Tambah alarm"><Plus size={16} /></button>
            </div>

            {err && <div className="msg err">{err}</div>}

            <div className="notes-list">
              {loading && <div className="notes-empty">Memuat alarm...</div>}
              {!loading && !err && view.length === 0 && <div className="notes-empty">Belum ada alarm. Klik tanda + untuk menambah SPO urgent.</div>}
              <AnimatePresence initial={false} mode="popLayout">
                {view.map(({ a, ev }) => (
                  <motion.div
                    layout key={a.id} className={`alarm-item ${ev.kind} ${ev.tone || ''}`}
                    initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ duration: 0.2 }}
                  >
                    <span className="alarm-ic">
                      {ev.kind === 'due' ? <TriangleAlert size={15} /> : ev.kind === 'done' ? <Check size={15} strokeWidth={3} /> : ev.kind === 'wait' ? <CalendarClock size={15} /> : <TriangleAlert size={15} />}
                    </span>
                    <div className="alarm-body">
                      <div className="alarm-top"><b className="alarm-spo">{a.no_spo}</b><span className="alarm-h">{ev.badge}</span></div>
                      {info[a.no_spo]?.nama_order && <div className="alarm-name">{info[a.no_spo].nama_order}</div>}
                      <div className={`alarm-meta ${ev.tone || ''}`}>
                        {ev.basis ? <>Deadline {fmtLong(ev.basis)} &middot; {ev.label}</> : ev.label}
                      </div>
                      {a.catatan && <div className="alarm-note">{a.catatan}</div>}
                    </div>
                    <div className="alarm-actions">
                      <button className={`note-check ${a.selesai ? 'on' : ''}`} onClick={() => toggleDone(a)} title={a.selesai ? 'Aktifkan lagi' : 'Tandai selesai'}>
                        {a.selesai && <Check size={11} strokeWidth={3} />}
                      </button>
                      <button className="note-del" onClick={() => remove(a)} title="Hapus alarm"><Trash2 size={13} /></button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <div className="alarm-foot">
              <button
                className="alarm-tg tg"
                onClick={() => sendChannel('telegram', false)}
                disabled={!!notif.busy}
                title="Kirim alarm aktif ke Telegram"
                aria-label="Kirim alarm aktif ke Telegram"
              >
                {notif.busy === 'telegram' ? <Loader2 size={16} className="lg-spin" /> : <TelegramLogo />}
              </button>
              <button
                className="alarm-tg wa"
                onClick={() => sendChannel('whatsapp', false)}
                disabled={!!notif.busy}
                title="Kirim alarm aktif ke WhatsApp"
                aria-label="Kirim alarm aktif ke WhatsApp"
              >
                {notif.busy === 'whatsapp' ? <Loader2 size={16} className="lg-spin" /> : <WhatsAppLogo />}
              </button>
            </div>
            {notif.msg && <div className={`msg ${notif.ok ? 'ok' : 'err'}`} style={{ marginTop: 8, marginBottom: 0 }}>{notif.msg}</div>}
          </div>
        )}
      </Dropdown>

      {/* form tambah alarm */}
      {showForm && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus !== 'saving' && closeForm()}>
          <div className="modal">
            <div className="modal-head">
              <h3>Tambah Alarm SPO</h3>
              <button className="x-btn" onClick={closeForm} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
            </div>

            <input
              className="field" placeholder="Ketik No SPO yang urgent....." value={q} autoFocus
              onChange={(e) => { setQ(e.target.value); setPicked(null); }}
            />
            {sugg.length > 0 && !picked && (
              <div className="spo-suggest">
                {sugg.map((r) => (
                  <button key={r.no_spo} type="button" className="spo-sug" onClick={() => { setPicked(r); setQ(r.no_spo); setSugg([]); }}>
                    <b>{r.no_spo}</b>
                    <span>{r.nama_order}</span>
                    <small>{deadlineBasis(r) ? fmtLong(deadlineBasis(r)) : 'tanpa deadline'}</small>
                  </button>
                ))}
              </div>
            )}

            <div className="alarm-field-label">Aktifkan pengingat mulai tanggal</div>
            <div className="h-row">
              {DATE_PRESETS.map((p) => {
                const iso = addDaysISO(today, p.days);
                return (
                  <button key={p.days} type="button" className={`h-chip ${remindFrom === iso ? 'on' : ''}`} onClick={() => setRemindFrom(iso)}>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="alarm-date-wrap">
              <DateField value={remindFrom} onChange={setRemindFrom} placeholder="Pilih tanggal aktif pengingat" />
            </div>

            {preview && (
              <div className="alarm-preview">
                {picked && <div><b>{picked.nama_order}</b></div>}
                {picked && (
                  <div>
                    {preview.basis
                      ? <>Deadline {fmtLong(preview.basis)} ({relText(preview.diff)})</>
                      : 'SPO belum memiliki deadline — pengingat tetap bisa dijadwalkan.'}
                  </div>
                )}
                {preview.from && (
                  <div>
                    Peringatan aktif mulai <b>{fmtLong(preview.from)}</b>
                    {preview.activeNow
                      ? ' (aktif sekarang)'
                      : preview.startDiff === 1
                        ? ' (besok)'
                        : ` (${preview.startDiff} hari lagi)`}
                  </div>
                )}
              </div>
            )}

            <input className="field" placeholder="Catatan singkat (opsional)" value={catatan} onChange={(e) => setCatatan(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />

            {formErr && <div className="msg err">{formErr}</div>}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeForm} disabled={saveStatus === 'saving'}>Batal</button>
              <SaveButton onClick={save} status={saveStatus} />
            </div>
          </div>
        </div>
      )}

      {/* pesan peringatan (tanpa suara) */}
      {popup && due.length > 0 && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setPopup(false)}>
          <motion.div className="modal alarm-popup" initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
            <div className="modal-head">
              <h3><BellRing size={20} className="alarm-pop-ic" /> Peringatan SPO Urgent</h3>
              <button className="x-btn" onClick={() => setPopup(false)} aria-label="Tutup"><X size={20} /></button>
            </div>
            <p className="alarm-pop-sub">{due.length} SPO sudah masuk waktu peringatan:</p>
            <div className="alarm-pop-list">
              {due.map(({ a, ev }) => (
                <div key={a.id} className={`alarm-item due ${ev.tone}`}>
                  <span className="alarm-ic"><TriangleAlert size={15} /></span>
                  <div className="alarm-body">
                    <div className="alarm-top"><b className="alarm-spo">{a.no_spo}</b><span className="alarm-h">{ev.badge}</span></div>
                    {info[a.no_spo]?.nama_order && <div className="alarm-name">{info[a.no_spo].nama_order}</div>}
                    <div className={`alarm-meta ${ev.tone}`}>
                      {ev.basis ? <>Deadline {fmtLong(ev.basis)} &middot; {ev.label}</> : ev.label}
                    </div>
                    {a.catatan && <div className="alarm-note">{a.catatan}</div>}
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-actions"><button className="btn-grad" onClick={() => setPopup(false)}>Mengerti</button></div>
          </motion.div>
        </div>
      )}
    </>
  );
}

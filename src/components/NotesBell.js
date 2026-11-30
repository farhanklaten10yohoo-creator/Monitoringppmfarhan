'use client';
import { useCallback, useEffect, useState } from 'react';
import { NotebookPen, Check, Pencil, Trash2, X } from 'lucide-react';
import SaveButton from '@/components/ui/SaveButton';
import { AnimatePresence, motion } from 'motion/react';
import Dropdown from '@/components/ui/Dropdown';
import { listNotes, addNote, setNoteDone, deleteNote } from '@/lib/data';
import { fmtUpdate } from '@/lib/utils';

export default function NotesBell({ modul = 'order', label = '' }) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  // modal tambah catatan
  const [showForm, setShowForm] = useState(false);
  const [text, setText] = useState('');
  const [spo, setSpo] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle');
  const [formErr, setFormErr] = useState('');

  const load = useCallback(async () => {
    try { setNotes(await listNotes(modul)); setErr(''); }
    catch (e) { setErr(e.message || 'Gagal memuat catatan.'); }
    setLoading(false);
  }, [modul]);
  useEffect(() => { load(); }, [load]);

  const active = notes.filter((n) => !n.selesai).length;
  const sorted = [...notes.filter((n) => !n.selesai), ...notes.filter((n) => n.selesai)];

  const closeForm = () => { setShowForm(false); setText(''); setSpo(''); setFormErr(''); setSaveStatus('idle'); };

  async function add() {
    if (!text.trim()) return setFormErr('Isi catatan dulu.');
    setSaveStatus('saving'); setFormErr('');
    try {
      const n = await addNote({ isi: text.trim(), no_spo: spo.trim(), modul });
      setNotes((p) => [n, ...p]);
      setSaveStatus('success');
      window.setTimeout(closeForm, 720);
    } catch (e) {
      setFormErr(e.message || 'Gagal menyimpan catatan.');
      setSaveStatus('idle');
    }
  }

  async function toggle(n) {
    setNotes((p) => p.map((x) => (x.id === n.id ? { ...x, selesai: !x.selesai } : x)));
    try { await setNoteDone(n.id, !n.selesai); }
    catch (e) { setErr(e.message || 'Gagal mengubah catatan.'); load(); }
  }

  async function remove(n) {
    setNotes((p) => p.filter((x) => x.id !== n.id));
    try { await deleteNote(n.id); }
    catch (e) { setErr(e.message || 'Gagal menghapus catatan.'); load(); }
  }

  return (
    <>
      <Dropdown
        align="right"
        panelClass="notes-panel"
        renderTrigger={({ open, toggle: tg }) => (
          <button className={`bell-btn ${open ? 'open' : ''}`} onClick={tg} aria-label="Catatan" title="Catatan">
            <NotebookPen size={22} strokeWidth={1.6} />
            {active > 0 && <motion.span key={active} className="bell-badge" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 16 }}>{active > 99 ? '99+' : active}</motion.span>}
          </button>
        )}
      >
        {({ close }) => (
          <div className="notes">
            <div className="notes-title">
              <span>Catatan{label && <small className="notes-mod">{label}</small>}</span>
              <button className="pen-btn" onClick={() => { close(); setShowForm(true); }} title="Tambah catatan" aria-label="Tambah catatan">
                <Pencil size={15} />
              </button>
            </div>

            {err && <div className="msg err">{err}</div>}

            <div className="notes-list">
              {loading && <div className="notes-empty">Memuat catatan...</div>}
              {!loading && sorted.length === 0 && <div className="notes-empty">Belum ada catatan. Klik ikon pensil untuk menambah.</div>}
              <AnimatePresence initial={false} mode="popLayout">
              {sorted.map((n) => (
                <motion.div
                  layout key={n.id} className={`note ${n.selesai ? 'done' : ''}`}
                  initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}
                  transition={{ duration: 0.2 }}
                >
                  <button className="note-check" onClick={() => toggle(n)} title={n.selesai ? 'Tandai belum selesai' : 'Tandai selesai'}>
                    {n.selesai && <Check size={11} strokeWidth={3} />}
                  </button>
                  <div className="note-body">
                    <div className="note-text">{n.isi}</div>
                    <div className="note-meta">
                      {n.no_spo && <span className="note-spo">{n.no_spo}</span>}
                      <span>{fmtUpdate(n.created_at)}</span>
                    </div>
                  </div>
                  <button className="note-del" onClick={() => remove(n)} title="Hapus catatan"><Trash2 size={13} /></button>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>
          </div>
        )}
      </Dropdown>

      {showForm && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && saveStatus !== 'saving' && closeForm()}>
          <div className="modal">
            <div className="modal-head">
              <h3>Tambah Catatan</h3>
              <button className="x-btn" onClick={closeForm} disabled={saveStatus === 'saving'} aria-label="Tutup"><X size={20} /></button>
            </div>

            <input className="field" placeholder="Input No SPO di sini..... (opsional)" value={spo} onChange={(e) => setSpo(e.target.value)} />
            <textarea
              className="field area"
              placeholder="Tulis catatan di sini......."
              value={text}
              autoFocus
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && add()}
            />

            {formErr && <div className="msg err">{formErr}</div>}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeForm} disabled={saveStatus === 'saving'}>Batal</button>
              <SaveButton onClick={add} status={saveStatus} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
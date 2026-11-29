'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Check, LoaderCircle } from 'lucide-react';

/** Tombol simpan dengan popup status global: loading lalu sukses. */
export default function SaveButton({ status = 'idle', children = 'Simpan', className = 'btn-grad', ...props }) {
  const saving = status === 'saving';
  const success = status === 'success';
  const showPopup = saving || success;
  return (
    <>
      <button {...props} type="button" className={`${className} save-feedback`} disabled={props.disabled || saving || success} aria-live="polite">
        <span>{saving ? 'Menyimpan...' : success ? 'Tersimpan' : children}</span>
      </button>
      <AnimatePresence>
        {showPopup && (
          <motion.div className="save-popup-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} role="status" aria-live="assertive">
            <motion.div className="save-popup" initial={{ opacity: 0, y: 12, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }} transition={{ type: 'spring', stiffness: 360, damping: 28 }}>
              <span className={`save-popup-symbol ${success ? 'success' : 'loading'}`}>
                <AnimatePresence mode="wait" initial={false}>
                  {saving ? <motion.span key="loading" initial={{ opacity: 0, scale: .7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .7 }}><LoaderCircle className="save-spinner" size={30} /></motion.span> : <motion.span key="success" initial={{ opacity: 0, scale: .45, rotate: -24 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}><Check size={31} strokeWidth={2.8} /></motion.span>}
                </AnimatePresence>
              </span>
              <strong>{saving ? 'Menyimpan perubahan' : 'Berhasil disimpan'}</strong>
              <span className="save-popup-caption">{saving ? 'Mohon tunggu sebentar…' : 'Data kamu sudah diperbarui'}</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

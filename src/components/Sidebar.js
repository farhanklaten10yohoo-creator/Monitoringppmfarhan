'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BurgerIcon, Icon } from '@/components/ui/Icons';
import BrandMark from '@/components/BrandMark';

// STEP = tinggi item + jarak antar item. HARUS sama dengan --item-h (44px) + --item-gap (6px) di globals.css
const STEP = 50;
const SPRING = { type: 'spring', stiffness: 380, damping: 34, mass: 0.7 };

/** Bentuk "tab" yang menyatu dengan panel kanan: badan + lekukan cekung atas/bawah + garis neon */
function TabShape({ y, visible = true, ghost = false, instant = false }) {
  return (
    <motion.div
      className={`tab-shape ${ghost ? 'ghost' : ''}`}
      initial={false}
      animate={{ y, opacity: visible ? 1 : 0 }}
      transition={{ y: instant ? { duration: 0 } : SPRING, opacity: { duration: 0.16 } }}
      aria-hidden="true"
    >
      <span className="tab-fill"><i className="f-body" /><i className="f-top" /><i className="f-bot" /></span>
      <span className="tab-neon"><i className="n-body" /><i className="n-top" /><i className="n-bot" /></span>
    </motion.div>
  );
}

export default function Sidebar({ module: m, sub, onSub, open, onToggle }) {
  const items = m.subs;
  const activeIdx = items.findIndex((i) => i.key === sub);
  const [hover, setHover] = useState(null);   // key item yang sedang di-hover
  const [ghostIdx, setGhostIdx] = useState(0); // posisi terakhir bayangan hover (agar tidak melompat saat memudar)
  const [instant, setInstant] = useState(true);

  const enter = (key, i) => { setInstant(hover === null); setGhostIdx(i); setHover(key); };
  const leave = () => setHover(null);

  return (
    <motion.aside
      className={`sidebar ${open ? 'is-open' : 'is-closed'}`}
      initial={false}
      animate={{ width: open ? 222 : 66 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30, mass: 0.8 }}
    >
      <BrandMark compact={!open} className="side-brand" />
      <button className="burger" onClick={onToggle} aria-label={open ? 'Sembunyikan navigasi' : 'Tampilkan navigasi'} title={open ? 'Sembunyikan navigasi' : 'Tampilkan navigasi'}>
        <motion.span animate={{ rotate: open ? 0 : 180 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
          <BurgerIcon />
        </motion.span>
      </button>

      <nav className="side-nav" aria-label="Navigasi halaman" onMouseLeave={leave}>
        {items.length > 0 && <TabShape ghost y={ghostIdx * STEP} visible={hover !== null && hover !== sub} instant={instant} />}
        {items.length > 0 && <TabShape y={Math.max(activeIdx, 0) * STEP} visible={activeIdx >= 0} />}

        {items.map((item, i) => {
          const active = item.key === sub;
          return (
            <button
              key={item.key}
              className={`side-item ${active ? 'active' : ''} ${open ? 'expanded' : 'collapsed'}`}
              onClick={() => onSub(item.key)}
              onMouseEnter={() => enter(item.key, i)}
              onFocus={() => enter(item.key, i)}
              onBlur={leave}
              title={!open ? item.label : undefined}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <span className="side-item-icon"><Icon name={item.icon} size={18} /></span>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.span
                    className="side-item-label"
                    initial={{ opacity: 0, x: -7, width: 0 }}
                    animate={{ opacity: 1, x: 0, width: 'auto' }}
                    exit={{ opacity: 0, x: -5, width: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </nav>
    </motion.aside>
  );
}
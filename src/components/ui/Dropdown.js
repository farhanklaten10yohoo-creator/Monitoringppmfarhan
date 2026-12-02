'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

/** renderTrigger({open,toggle}) + children({close}) */
export default function Dropdown({ renderTrigger, children, align = 'left', panelClass = '', className = '' }) {
  const [open, setOpen] = useState(false);
  const [posStyle, setPosStyle] = useState(null);
  const ref = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  // Jaga agar panel dropdown tidak pernah terpotong tepi kanan/kiri layar
  useLayoutEffect(() => {
    if (!open) {
      setPosStyle(null);
      return undefined;
    }
    const adjust = () => {
      if (!ref.current || !panelRef.current) return;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const wrap = ref.current.getBoundingClientRect();
      const panelW = panelRef.current.offsetWidth;
      const margin = 20;

      if (align === 'right') {
        const naturalLeft = wrap.right - panelW;
        if (naturalLeft < margin) {
          setPosStyle({ right: `${-(margin - naturalLeft)}px` });
        } else if (wrap.right > vw - margin) {
          setPosStyle({ right: `${wrap.right - (vw - margin)}px` });
        } else {
          setPosStyle(null);
        }
      } else {
        const naturalRight = wrap.left + panelW;
        if (naturalRight > vw - margin) {
          const shift = Math.max(margin - wrap.left, (vw - margin) - naturalRight);
          setPosStyle({ left: `${shift}px` });
        } else if (wrap.left < margin) {
          setPosStyle({ left: `${margin - wrap.left}px` });
        } else {
          setPosStyle(null);
        }
      }
    };
    adjust();
    window.addEventListener('resize', adjust);
    return () => window.removeEventListener('resize', adjust);
  }, [open, align]);

  return (
    <div className={`dd ${className}`} ref={ref}>
      {renderTrigger({ open, toggle: () => setOpen((o) => !o) })}
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            ref={panelRef}
            className={`dd-panel ${align === 'right' ? 'right' : ''} ${panelClass}`}
            style={{
              transformOrigin: align === 'right' ? 'top right' : 'top left',
              maxWidth: 'calc(100vw - 24px)',
              ...posStyle,
            }}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {children({ close: () => setOpen(false) })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

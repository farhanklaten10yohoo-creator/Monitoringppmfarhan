import { useEffect } from 'react';
import Lenis from 'lenis';

// Scroll halus (Lenis) untuk satu kontainer yang bisa di-scroll, mis. area tabel.
// Scroll horizontal tetap native; hanya scroll vertikal yang dihaluskan.
export function useSmoothScroll(ref, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return undefined;
    const lenis = new Lenis({
      wrapper: el,
      content: el.firstElementChild || el,
      duration: 0.9,
      easing: (t) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
      gestureOrientation: 'vertical',
    });
    let id = requestAnimationFrame(function raf(time) {
      lenis.raf(time);
      id = requestAnimationFrame(raf);
    });
    return () => { cancelAnimationFrame(id); lenis.destroy(); };
  }, [ref, enabled]);
}
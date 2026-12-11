'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export function Preloader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const raf = window.requestAnimationFrame(() => {
      try {
        const seen = window.sessionStorage.getItem('aura_preloader_seen');
        if (seen) return;
        setVisible(true);
        timer = setTimeout(() => {
          setVisible(false);
          window.sessionStorage.setItem('aura_preloader_seen', '1');
        }, 1150);
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="aura-preloader"
          initial={{ y: 0 }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0E0E0E]"
          aria-label="Loading Aura Luxury Platform"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="text-center"
          >
            <div className="font-editorial text-monogram-shimmer text-5xl tracking-[0.34em] sm:text-6xl">
              AURA
            </div>
            <div className="mt-3 text-[10px] tracking-[0.42em] text-[#8C734B] uppercase">
              LUXURY PLATFORM
            </div>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto mt-6 h-[1px] w-28 origin-left bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

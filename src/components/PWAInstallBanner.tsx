import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export const PWAInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Detect iOS
    const ua = window.navigator.userAgent;
    const isIosDevice = /iphone|ipad|ipod/i.test(ua);
    setIsIOS(isIosDevice);

    // Check if already installed in standalone mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (isStandalone) {
      return; // Already running as PWA app
    }

    // Handle Chrome/Android install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Show install prompt if dismissed more than 2 days ago
      const lastDismissed = localStorage.getItem('eus_pwa_dismissed');
      if (!lastDismissed || Date.now() - parseInt(lastDismissed, 10) > 2 * 86400 * 1000) {
        setShowBanner(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // If iOS and not standalone, show iOS add to home prompt after 4 seconds
    if (isIosDevice && !isStandalone) {
      const lastDismissed = localStorage.getItem('eus_pwa_dismissed');
      if (!lastDismissed || Date.now() - parseInt(lastDismissed, 10) > 2 * 86400 * 1000) {
        const timer = setTimeout(() => setShowBanner(true), 3500);
        return () => clearTimeout(timer);
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowBanner(false);
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem('eus_pwa_dismissed', Date.now().toString());
  };

  if (!showBanner) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-16 md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-96 z-50 bg-zinc-900/95 backdrop-blur-2xl border border-emerald-500/40 p-4 rounded-2xl shadow-level-3 text-zinc-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-tr from-emerald-600 to-emerald-400 rounded-xl flex items-center justify-center font-black text-white text-xl shadow-md border border-emerald-300/30 flex-shrink-0">
              E
            </div>
            <div>
              <h4 className="font-bold text-[14px] leading-tight text-white flex items-center gap-1">
                <span>Install EUS App</span>
                <span className="px-1.5 py-0.2 bg-emerald-950 text-emerald-400 text-[10px] font-bold rounded border border-emerald-800">
                  Native
                </span>
              </h4>
              <p className="text-[12px] text-zinc-400 mt-0.5 leading-snug">
                {isIOS
                  ? 'Tap Share ➔ "Add to Home Screen" for instant student alerts & offline access.'
                  : 'Add EUS to your home screen for full native APK experience.'}
              </p>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-zinc-500 hover:text-white p-1 rounded-lg text-lg leading-none"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
          <button
            onClick={handleDismiss}
            className="px-3 py-1.5 text-[12px] font-semibold text-zinc-400 hover:text-zinc-200"
          >
            Maybe Later
          </button>
          {!isIOS && deferredPrompt && (
            <button
              onClick={handleInstallClick}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold rounded-xl shadow-md emerald-glow active-press flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>Install APK / App</span>
            </button>
          )}
          {isIOS && (
            <div className="px-3 py-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 rounded-lg flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">ios_share</span>
              <span>Tap Share in Safari</span>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

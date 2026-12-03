import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import {
  getAnalyticsConsent,
  isDoNotTrackEnabled,
  setAnalyticsConsent,
  trackPageView,
} from '../utils/analyticsTracker';

export const AnalyticsConsentBanner: React.FC<{ currentPath: string }> = ({ currentPath }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname.startsWith('/admin')) return;
    if (isDoNotTrackEnabled()) return;
    if (getAnalyticsConsent() === 'unset') {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleChoice = (choice: 'granted' | 'denied') => {
    setAnalyticsConsent(choice);
    setVisible(false);
    if (choice === 'granted') {
      trackPageView(currentPath);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Privacy & analytics preference"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-40 bg-white border border-neutral-200 rounded-xl shadow-lg p-4 text-neutral-800"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#FF5238] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-neutral-900">Privacy-first analytics</p>
            <p className="text-neutral-600 mt-0.5">
              We use cookieless first-party metrics with hashed IPs and respect Do Not Track to improve Navobill.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleChoice('denied')}
          aria-label="Decline analytics"
          className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => handleChoice('denied')}
          className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 cursor-pointer"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => handleChoice('granted')}
          className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-xs font-semibold text-white cursor-pointer"
        >
          Accept Analytics
        </button>
      </div>
    </div>
  );
};

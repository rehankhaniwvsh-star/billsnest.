import React, { useEffect, useState } from 'react';
import { Megaphone, Wrench, X, ArrowRight } from 'lucide-react';
import type { AnnouncementBannerConfig } from '../types/adminOps';
import { startAnalyticsHeartbeat, trackPageView } from '../utils/analyticsTracker';

interface RuntimeConfigResponse {
  maintenance: {
    enabled: boolean;
    title: string;
    message: string;
    eta: string;
  };
  banner: AnnouncementBannerConfig | null;
  flags: Record<string, boolean>;
}

interface PublicRuntimeShellProps {
  pathname: string;
  onNavigate?: (path: string) => void;
  children: React.ReactNode;
}

const BANNER_TONE_CLASS: Record<AnnouncementBannerConfig['tone'], string> = {
  accent: 'bg-[#FF5238] text-white',
  neutral: 'bg-neutral-900 text-white',
  emerald: 'bg-emerald-700 text-white',
  amber: 'bg-amber-600 text-white',
};

export const PublicRuntimeShell: React.FC<PublicRuntimeShellProps> = ({
  pathname,
  onNavigate,
  children,
}) => {
  const [config, setConfig] = useState<RuntimeConfigResponse | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/public/runtime-config', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const cfg = data?.config;
        if (active && data?.success && cfg) {
          setConfig({
            maintenance: {
              enabled: Boolean(cfg.maintenanceMode),
              title: cfg.maintenanceTitle || 'Scheduled Maintenance',
              message: cfg.maintenanceMessage || '',
              eta: cfg.maintenanceEta || '',
            },
            banner: cfg.banner || null,
            flags: cfg.flags || {},
          });
        }
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  // Track page view on public route changes (honors consent + DNT inside tracker)
  useEffect(() => {
    if (!pathname.startsWith('/admin')) {
      trackPageView(pathname);
    }
  }, [pathname]);

  // Maintain 30-second visitor presence heartbeat (counts as online if < 60s old)
  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    return startAnalyticsHeartbeat(() => window.location.pathname || pathname || '/');
  }, [pathname]);

  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');

  // Maintenance gate applies strictly to public site (admin stays accessible)
  if (!isAdminPath && config?.maintenance?.enabled) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6 text-neutral-900">
        <div className="max-w-lg w-full bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
            <Wrench className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-neutral-900">
            {config.maintenance.title || 'Scheduled Maintenance'}
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            {config.maintenance.message ||
              'Navobill is currently undergoing scheduled maintenance. Please check back shortly.'}
          </p>
          {config.maintenance.eta && (
            <p className="text-xs font-mono text-neutral-500">
              Estimated return: {config.maintenance.eta}
            </p>
          )}
        </div>
      </div>
    );
  }

  const showBanner =
    !isAdminPath && !bannerDismissed && config?.banner?.enabled && config.banner.text;

  return (
    <>
      {showBanner && config?.banner && (
        <div
          className={`w-full px-4 py-2 text-xs font-medium flex items-center justify-center gap-3 ${
            BANNER_TONE_CLASS[config.banner.tone] || BANNER_TONE_CLASS.accent
          }`}
        >
          <Megaphone className="w-3.5 h-3.5 shrink-0 opacity-90" />
          <span className="text-center">{config.banner.text}</span>
          {config.banner.ctaLabel && config.banner.ctaUrl && (
            <a
              href={config.banner.ctaUrl}
              onClick={(e) => {
                if (config.banner!.ctaUrl.startsWith('/') && onNavigate) {
                  e.preventDefault();
                  onNavigate(config.banner!.ctaUrl);
                }
              }}
              className="inline-flex items-center gap-1 underline underline-offset-2 font-bold shrink-0 hover:opacity-90"
            >
              {config.banner.ctaLabel}
              <ArrowRight className="w-3 h-3" />
            </a>
          )}
          {config.banner.dismissible && (
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="ml-1 p-0.5 rounded hover:bg-black/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
      {children}
    </>
  );
};

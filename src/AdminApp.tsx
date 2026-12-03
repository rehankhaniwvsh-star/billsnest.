import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BillingProvider } from './context/BillingContext';
import { defaultCmsContent } from './data/defaultCmsContent';
import { CmsContent } from './types';
import { setStoredAdminPinToken } from './services/billingApi';
import {
  AdminBillingWorkspace,
  type AdminTab,
} from './components/admin/AdminBillingWorkspace';

const CmsAdminModal = lazy(() =>
  import('./components/CmsAdminModal').then((m) => ({ default: m.CmsAdminModal }))
);
const AuthWhiteScreenModal = lazy(() =>
  import('./components/AuthWhiteScreenModal').then((m) => ({
    default: m.AuthWhiteScreenModal,
  }))
);

const LOCAL_STORAGE_CMS_KEY = 'navobill_cms_data_v1';
const LOCAL_STORAGE_ADMIN_AUTH_KEY = 'navobill_admin_auth_v1';

const TAB_TO_PATH: Record<AdminTab, string> = {
  dashboard: '/admin',
  analytics: '/admin/analytics',
  revenue: '/admin/revenue',
  plans: '/admin/plans',
  subscriptions: '/admin/subscriptions',
  subscribers: '/admin/subscribers',
  transactions: '/admin/transactions',
  coupons: '/admin/coupons',
  users: '/admin/users',
  invoices: '/admin/invoices',
  usage: '/admin/usage',
  newsletter: '/admin/newsletter',
  inbox: '/admin/inbox',
  templates: '/admin/templates',
  seo: '/admin/seo',
  notifications: '/admin/notifications',
  flags: '/admin/flags',
  team: '/admin/team',
  audit: '/admin/settings',
};

function resolveTabFromPath(pathname: string): AdminTab {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/admin/analytics') return 'analytics';
  if (clean === '/admin/revenue') return 'revenue';
  if (clean === '/admin/plans') return 'plans';
  if (clean === '/admin/subscriptions') return 'subscriptions';
  if (clean === '/admin/subscribers') return 'subscribers';
  if (clean === '/admin/transactions') return 'transactions';
  if (clean === '/admin/coupons' || clean === '/admin/offers') return 'coupons';
  if (clean === '/admin/users') return 'users';
  if (clean === '/admin/invoices') return 'invoices';
  if (clean === '/admin/usage') return 'usage';
  if (clean === '/admin/newsletter') return 'newsletter';
  if (clean === '/admin/inbox' || clean === '/admin/support') return 'inbox';
  if (clean === '/admin/templates') return 'templates';
  if (clean === '/admin/seo') return 'seo';
  if (clean === '/admin/notifications') return 'notifications';
  if (clean === '/admin/flags' || clean === '/admin/feature-flags') return 'flags';
  if (clean === '/admin/team' || clean === '/admin/roles') return 'team';
  if (clean === '/admin/settings' || clean === '/admin/audit') return 'audit';
  return 'dashboard';
}

function loadSafeCmsContent(): CmsContent {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_CMS_KEY);
    if (saved) {
      const cleansed = saved
        .replace(/NavoBill/g, 'Navobill')
        .replace(/navobills\.vercel\.app/g, 'navobill.vercel.app');
      const parsed = JSON.parse(cleansed);
      if (parsed && typeof parsed === 'object') {
        return {
          ...defaultCmsContent,
          ...parsed,
          brand: {
            ...defaultCmsContent.brand,
            ...(parsed.brand && typeof parsed.brand === 'object' ? parsed.brand : {}),
          },
        };
      }
    }
  } catch {
    // fall back cleanly to defaults
  }
  return defaultCmsContent;
}

import { migrateLegacyLocalStorageKeys } from './utils/migrateStorage';

export function AdminAppContent() {
  migrateLegacyLocalStorageKeys();
  const { isAuthModalOpen, closeAuthModal } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>(() =>
    typeof window !== 'undefined' ? resolveTabFromPath(window.location.pathname) : 'dashboard'
  );
  const [cmsAdminOpen, setCmsAdminOpen] = useState(false);

  const [cms, setCms] = useState<CmsContent>(() => loadSafeCmsContent());

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);

  // Keep browser URL synced with active admin section
  useEffect(() => {
    const onPopState = () => {
      setActiveTab(resolveTabFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleTabChange = (nextTab: AdminTab) => {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      const targetPath = TAB_TO_PATH[nextTab] || '/admin';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  };

  const handleAdminAuthSuccess = () => {
    setIsAdminAuthenticated(true);
  };

  const handleLockAdmin = () => {
    setIsAdminAuthenticated(false);
    setStoredAdminPinToken(null);
    try {
      localStorage.removeItem(LOCAL_STORAGE_ADMIN_AUTH_KEY);
    } catch {}
    setCmsAdminOpen(false);
  };

  const handleSaveCms = (updated: CmsContent) => {
    setCms(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_CMS_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save CMS state:', err);
    }
  };

  const handleResetCms = () => {
    setCms(defaultCmsContent);
    try {
      localStorage.removeItem(LOCAL_STORAGE_CMS_KEY);
    } catch (err) {
      console.error('Failed to clear CMS localStorage:', err);
    }
  };

  const brandName = cms?.brand?.brandName || 'NavoBill';
  const adminPin = cms?.brand?.adminPin || '1234';

  return (
    <>
      <AdminBillingWorkspace
        brandName={brandName}
        expectedAdminPin={adminPin}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        isAdminAuthenticated={isAdminAuthenticated}
        onPinAuthenticated={handleAdminAuthSuccess}
        onLockAdmin={handleLockAdmin}
        onOpenSiteCms={() => setCmsAdminOpen(true)}
        onBackToSite={() => {
          window.location.href = '/';
        }}
      />

      <Suspense fallback={null}>
        {isAuthModalOpen && (
          <AuthWhiteScreenModal
            isOpen={isAuthModalOpen}
            required={false}
            onClose={closeAuthModal}
            onSuccessRedirectDashboard={closeAuthModal}
            brandName={brandName}
            tagline="Private Admin Console"
            logoLetter={cms?.brand?.logoLetter || 'I'}
          />
        )}

        {cmsAdminOpen && (
          <CmsAdminModal
            cms={cms}
            isOpen={cmsAdminOpen}
            onClose={() => setCmsAdminOpen(false)}
            onSave={handleSaveCms}
            onReset={handleResetCms}
            onLockAdmin={handleLockAdmin}
          />
        )}
      </Suspense>
    </>
  );
}

export function AdminApp() {
  return (
    <AuthProvider>
      <BillingProvider>
        <AdminAppContent />
      </BillingProvider>
    </AuthProvider>
  );
}

export default AdminApp;

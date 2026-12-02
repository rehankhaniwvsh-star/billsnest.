import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  BarChart3,
  Layers,
  Users,
  ReceiptText,
  Tag,
  Gauge,
  ShieldCheck,
  RefreshCw,
  Download,
  ExternalLink,
  Lock,
  Settings2,
  Search,
  Plus,
  Trash2,
  Edit3,
  Mail,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileText,
  Menu,
  Printer,
  Link2,
  Check,
  LayoutDashboard,
  Activity,
  UserCheck,
  UserCog,
  Inbox,
  LayoutTemplate,
  Globe,
  Megaphone,
  ToggleLeft,
  UsersRound,
  MailOpen,
  Bell,
  Volume2,
  VolumeX,
  FlaskConical,
  Database,
} from 'lucide-react';
import type { BillingCycle, SubscriptionPlanId } from '../../types';
import type {
  AdminAlertsPayload,
  AdminBillingOverview,
  AdminSubscriptionRow,
  BillingSettings,
  CouponRecord,
  LaunchOfferRecord,
  PlanRecord,
  ReceiptRecord,
  TransactionRecord,
  TransactionStatus,
  UsageReportRow,
} from '../../types/billing';
import {
  ROLE_PERMISSIONS,
  type AdminLiveNotification,
  type AdminOpsDataset,
  type AdminResource,
  type AdminRole,
  type LiveNotificationType,
} from '../../types/adminOps';
import { billingApi, setStoredAdminPinToken } from '../../services/billingApi';
import {
  adminFirestoreService,
  type RealtimeConnectionStatus,
} from '../../services/adminFirestoreService';
import { useAuth } from '../../context/AuthContext';
import { useBilling } from '../../context/BillingContext';
import { ReceiptLogoIcon } from '../BrandLogo';
import { AdminRevenueView } from './AdminRevenueView';
import { AdminPlanEditor } from './AdminPlanEditor';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminVisitorAnalyticsView } from './AdminVisitorAnalyticsView';
import { AdminSubscribersView } from './AdminSubscribersView';
import { AdminUsersView } from './AdminUsersView';
import { AdminInvoicesView } from './AdminInvoicesView';
import { AdminNewsletterView } from './AdminNewsletterView';
import { AdminInboxView } from './AdminInboxView';
import { AdminTemplatesView } from './AdminTemplatesView';
import { AdminSeoManagerView } from './AdminSeoManagerView';
import { AdminNotificationsView } from './AdminNotificationsView';
import { AdminFeatureFlagsView } from './AdminFeatureFlagsView';
import { AdminTeamRolesView } from './AdminTeamRolesView';

export type AdminTab =
  | 'dashboard'
  | 'analytics'
  | 'revenue'
  | 'plans'
  | 'subscriptions'
  | 'subscribers'
  | 'transactions'
  | 'coupons'
  | 'users'
  | 'invoices'
  | 'usage'
  | 'newsletter'
  | 'inbox'
  | 'templates'
  | 'seo'
  | 'notifications'
  | 'flags'
  | 'team'
  | 'audit';

interface AdminBillingWorkspaceProps {
  brandName: string;
  expectedAdminPin?: string;
  activeTab?: AdminTab;
  onTabChange?: (tab: AdminTab) => void;
  isAdminAuthenticated: boolean;
  onPinAuthenticated?: () => void;
  onRequestAdminPin?: () => void;
  onLockAdmin: () => void;
  onOpenSiteCms: () => void;
  onBackToSite: () => void;
}

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  resource: AdminResource;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', resource: 'dashboard', icon: LayoutDashboard },
  { id: 'analytics', label: 'Visitor Analytics', resource: 'analytics', icon: Activity },
  { id: 'revenue', label: 'Revenue', resource: 'billing', icon: BarChart3 },
  { id: 'plans', label: 'Plans & Pricing', resource: 'billing', icon: Layers },
  { id: 'subscriptions', label: 'Subscriptions', resource: 'billing', icon: Users },
  { id: 'subscribers', label: 'Subscribers', resource: 'subscribers', icon: UserCheck },
  { id: 'transactions', label: 'Transactions', resource: 'billing', icon: ReceiptText },
  { id: 'coupons', label: 'Coupons & Offers', resource: 'billing', icon: Tag },
  { id: 'users', label: 'Users', resource: 'users', icon: UserCog },
  { id: 'invoices', label: 'Invoices', resource: 'invoices', icon: FileText },
  { id: 'usage', label: 'Usage Report', resource: 'billing', icon: Gauge },
  { id: 'newsletter', label: 'Email Subscribers', resource: 'newsletter', icon: MailOpen },
  { id: 'inbox', label: 'Feedback & Support', resource: 'inbox', icon: Inbox },
  { id: 'templates', label: 'Templates Manager', resource: 'templates', icon: LayoutTemplate },
  { id: 'seo', label: 'SEO Manager', resource: 'seo', icon: Globe },
  { id: 'notifications', label: 'Notifications & Email', resource: 'notifications', icon: Megaphone },
  { id: 'flags', label: 'Feature Flags', resource: 'flags', icon: ToggleLeft },
  { id: 'team', label: 'Admin Team & Roles', resource: 'team', icon: UsersRound },
  { id: 'audit', label: 'Audit & Settings', resource: 'billing', icon: ShieldCheck },
];

function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatUpdatedAgo(lastUpdatedAt: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - lastUpdatedAt) / 1000));
  if (diffSec < 5) return 'Updated just now';
  if (diffSec < 60) return `Updated ${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  return `Updated ${Math.floor(diffMin / 60)}h ago`;
}

function notificationTargetTab(type: LiveNotificationType): AdminTab {
  switch (type) {
    case 'signup':
      return 'users';
    case 'paid_subscriber':
      return 'subscribers';
    case 'failed_payment':
      return 'transactions';
    case 'cancelled_subscription':
      return 'subscriptions';
    case 'contact_message':
      return 'inbox';
    case 'usage_limit':
      return 'usage';
    default:
      return 'dashboard';
  }
}

function notificationSeverity(type: LiveNotificationType): 'critical' | 'warning' | 'info' {
  if (type === 'failed_payment' || type === 'cancelled_subscription') return 'critical';
  if (type === 'usage_limit' || type === 'contact_message') return 'warning';
  return 'info';
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {
    // Ignore autoplay / browser AudioContext restrictions
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'active':
    case 'captured':
    case 'sent':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'trialing':
    case 'warning':
    case 'past_due':
    case 'partially_refunded':
    case 'logged_local':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'cancelled':
    case 'expired':
    case 'failed':
    case 'refunded':
    case 'blocked':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-200';
  }
}

export const AdminBillingWorkspace: React.FC<AdminBillingWorkspaceProps> = ({
  brandName,
  expectedAdminPin = '1234',
  activeTab: controlledTab,
  onTabChange,
  isAdminAuthenticated,
  onPinAuthenticated,
  onLockAdmin,
  onOpenSiteCms,
  onBackToSite,
}) => {
  const { currentUser, openAuthModal, logout } = useAuth();
  const { refreshBilling } = useBilling();

  const [internalTab, setInternalTab] = useState<AdminTab>('dashboard');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: AdminTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [range, setRange] = useState<'7d' | '30d' | '90d' | '12m' | 'all'>('30d');
  const [overview, setOverview] = useState<AdminBillingOverview | null>(null);
  const [opsDataset, setOpsDataset] = useState<AdminOpsDataset | null>(null);
  const [currentRole, setCurrentRole] = useState<AdminRole>('super_admin');
  const [loading, setLoading] = useState(true);
  const [authRequiredError, setAuthRequiredError] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Real-time connection & live notification state
  const [connectionStatus, setConnectionStatus] = useState<RealtimeConnectionStatus>('reconnecting');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number>(() => Date.now());
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [notifOpen, setNotifOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [soundBusy, setSoundBusy] = useState(false);
  const [testActionBusy, setTestActionBusy] = useState<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef<boolean>(false);

  // Filters
  const [subSearch, setSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState<string>('all');
  const [txSearch, setTxSearch] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState<string>('all');
  const [txPlanFilter, setTxPlanFilter] = useState<string>('all');
  const [txDateFrom, setTxDateFrom] = useState('');
  const [txDateTo, setTxDateTo] = useState('');
  const [usageFilter, setUsageFilter] = useState<'all' | 'warning' | 'blocked'>('all');

  // Modals / Drawers
  const [subActionTarget, setSubActionTarget] = useState<{
    userId: string;
    userEmail: string;
    userName: string;
    currentPlan: SubscriptionPlanId;
    action: 'cancel' | 'change_plan' | 'extend' | 'grant_free' | 'override_limit' | 'reset_usage';
  } | null>(null);
  const [subActionPlan, setSubActionPlan] = useState<SubscriptionPlanId>('pro');
  const [subActionCycle, setSubActionCycle] = useState<BillingCycle>('monthly');
  const [subActionDays, setSubActionDays] = useState(30);
  const [subActionLimit, setSubActionLimit] = useState<string>('100');
  const [subActionReason, setSubActionReason] = useState('');
  const [subActionSaving, setSubActionSaving] = useState(false);

  // Manual user override modal
  const [manualOverrideOpen, setManualOverrideOpen] = useState(false);
  const [manualUserId, setManualUserId] = useState('');
  const [manualUserEmail, setManualUserEmail] = useState('');
  const [manualUserName, setManualUserName] = useState('');

  // Refund & Receipt Modals
  const [refundTarget, setRefundTarget] = useState<TransactionRecord | null>(null);
  const [refundNote, setRefundNote] = useState('');
  const [refundStatus, setRefundStatus] = useState<TransactionStatus>('captured');
  const [refundAmount, setRefundAmount] = useState('');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptRecord | null>(null);
  const [resendingReceiptId, setResendingReceiptId] = useState<string | null>(null);

  // Coupon & Launch Offer Editor State
  const [editingCoupon, setEditingCoupon] = useState<Partial<CouponRecord> | null>(null);
  const [viewingCouponRedemptions, setViewingCouponRedemptions] = useState<CouponRecord | null>(null);
  const [editingOffer, setEditingOffer] = useState<Partial<LaunchOfferRecord> | null>(null);

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<BillingSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const loadOverview = useCallback(
    async (selectedRange = range, silent = false) => {
      if (!silent) setLoading(true);
      setAuthRequiredError(null);
      try {
        const [data, ops, roleRes] = await Promise.all([
          billingApi.fetchAdminOverview(selectedRange),
          adminFirestoreService.loadDataset().catch(() => null),
          adminFirestoreService.fetchMyRole(false).catch(() => null),
        ]);
        setOverview(data);
        setSettingsDraft((prev) => prev || data.settings);
        if (ops) {
          setOpsDataset(ops);
          for (const n of ops.liveNotifications || []) {
            seenNotifIdsRef.current.add(n.id);
          }
        }
        if (roleRes?.role) setCurrentRole(roleRes.role);
        setLastUpdatedAt(Date.now());
      } catch (err: any) {
        if (err?.status === 401 || err?.status === 403) {
          setStoredAdminPinToken(null);
          setOverview(null);
          setOpsDataset(null);
          setAuthRequiredError(
            err?.message || 'Owner authentication required. Sign in with owner Google account or unlock with Master PIN.'
          );
        } else if (!silent) {
          showToast('err', err?.message || 'Failed to load billing admin data.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [range, showToast]
  );

  const refreshOpsDataset = useCallback(async () => {
    try {
      const ops = await adminFirestoreService.loadDataset();
      setOpsDataset(ops);
      setLastUpdatedAt(Date.now());
    } catch (err: any) {
      showToast('err', err?.message || 'Unable to refresh Firestore admin dataset.');
    }
  }, [showToast]);

  const handleToggleDemoMode = useCallback(
    async (enabled: boolean) => {
      setDemoBusy(true);
      try {
        const next = await adminFirestoreService.setDemoMode(enabled);
        setOpsDataset(next);
        setLastUpdatedAt(Date.now());
        showToast(
          'ok',
          enabled
            ? 'Demo Mode turned ON. Demo records are tagged isDemo: true and clearly labelled.'
            : 'Demo Mode turned OFF. Showing live production records only.'
        );
      } catch (err: any) {
        showToast('err', err?.message || 'Failed to update Demo Mode.');
      } finally {
        setDemoBusy(false);
      }
    },
    [showToast]
  );

  const handleDeleteDemoData = useCallback(async () => {
    setDemoBusy(true);
    try {
      const res = await adminFirestoreService.deleteDemoData();
      setOpsDataset(res.snapshot);
      setLastUpdatedAt(Date.now());
      showToast('ok', `Deleted ${res.deletedCount} demo records and turned Demo Mode OFF.`);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to delete demo data.');
    } finally {
      setDemoBusy(false);
    }
  }, [showToast]);

  const handleToggleSoundNotifications = useCallback(
    async (enabled: boolean) => {
      setSoundBusy(true);
      try {
        const updated = await adminFirestoreService.setSoundNotifications(enabled);
        setOpsDataset((prev) => (prev ? { ...prev, opsSettings: updated } : prev));
        if (enabled) playNotificationChime();
        showToast('ok', enabled ? 'Notification sound enabled.' : 'Notification sound muted.');
      } catch (err: any) {
        showToast('err', err?.message || 'Could not update sound setting.');
      } finally {
        setSoundBusy(false);
      }
    },
    [showToast]
  );

  const handleMarkNotificationsRead = useCallback(async () => {
    try {
      await adminFirestoreService.markNotificationsRead();
      setOpsDataset((prev) =>
        prev
          ? {
              ...prev,
              liveNotifications: prev.liveNotifications.map((n) => ({ ...n, read: true })),
            }
          : prev
      );
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to mark notifications as read.');
    }
  }, [showToast]);

  const handleRunLiveTest = useCallback(
    async (kind: 'page_view' | 'signup' | 'payment' | 'cleanup') => {
      setTestActionBusy(kind);
      try {
        if (kind === 'page_view') {
          await adminFirestoreService.sendTestPageView();
          showToast('ok', 'Sent test page_view (isTest: true). Dashboard & Analytics updated live.');
        } else if (kind === 'signup') {
          const res = await adminFirestoreService.createTestSignup();
          showToast('ok', `Created test signup ${res.user.email} (isTest: true). Users & Dashboard updated live.`);
        } else if (kind === 'payment') {
          const res = await adminFirestoreService.createTestPayment();
          showToast(
            'ok',
            `Created Razorpay test payment ${res.transaction?.paymentId || ''} (isTest: true). Revenue & Subscribers updated live.`
          );
          await loadOverview(range, true);
        } else {
          const res = await adminFirestoreService.cleanupTestRecords();
          showToast('ok', `Deleted ${res.totalDeleted} test records (isTest: true).`);
          await loadOverview(range, true);
        }
        setLastUpdatedAt(Date.now());
      } catch (err: any) {
        showToast('err', err?.message || 'Live test action failed.');
      } finally {
        setTestActionBusy(null);
      }
    },
    [loadOverview, range, showToast]
  );

  const handleAlertsUpdated = useCallback((nextAlerts: AdminAlertsPayload) => {
    setOverview((prev) => (prev ? { ...prev, alertsPayload: nextAlerts } : prev));
  }, []);

  useEffect(() => {
    soundEnabledRef.current = Boolean(opsDataset?.opsSettings?.soundNotificationsEnabled);
  }, [opsDataset?.opsSettings?.soundNotificationsEnabled]);

  // Tick every 5s so "Updated just now / Xs ago" stays fresh
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    loadOverview(range);
  }, [range, isAdminAuthenticated, currentUser?.email, loadOverview]);

  // Real-time Firestore onSnapshot + Server Push SSE subscription (cleaned up on unmount)
  const isWorkspaceReady = Boolean(overview && !authRequiredError);
  useEffect(() => {
    if (!isWorkspaceReady) return;
    const unsubscribe = adminFirestoreService.subscribeRealtime({
      onDataset: (nextDataset) => {
        setOpsDataset(nextDataset);
        setLastUpdatedAt(Date.now());
      },
      onBillingChanged: () => {
        billingApi
          .fetchAdminOverview(range)
          .then((fresh) => {
            setOverview(fresh);
            setLastUpdatedAt(Date.now());
          })
          .catch(() => {});
      },
      onNotification: (notif: AdminLiveNotification) => {
        if (seenNotifIdsRef.current.has(notif.id)) return;
        seenNotifIdsRef.current.add(notif.id);
        const sev = notificationSeverity(notif.type);
        showToast(
          sev === 'critical' ? 'err' : 'ok',
          `${notif.title}: ${notif.description}`
        );
        if (soundEnabledRef.current) {
          playNotificationChime();
        }
      },
      onConnectionStatus: (status) => {
        setConnectionStatus(status);
      },
      onLastUpdated: (ts) => {
        setLastUpdatedAt(ts);
      },
    });
    return () => {
      unsubscribe();
    };
  }, [isWorkspaceReady, range, showToast]);

  const handleRangeChange = async (nextRange: '7d' | '30d' | '90d' | '12m' | 'all') => {
    setRange(nextRange);
  };

  const handlePlanSaved = (updatedPlans: PlanRecord[]) => {
    setOverview((prev) => (prev ? { ...prev, plans: updatedPlans } : prev));
    refreshBilling();
    loadOverview(range);
  };

  const handleExecuteSubscriptionAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subActionTarget) return;
    if (subActionReason.trim().length < 3) {
      showToast('err', 'Please provide an audit reason (at least 3 characters).');
      return;
    }
    setSubActionSaving(true);
    try {
      await billingApi.performSubscriptionAction(subActionTarget.userId, {
        action: subActionTarget.action,
        reason: subActionReason.trim(),
        planId: subActionPlan,
        billingCycle: subActionCycle,
        extendDays: subActionDays,
        overrideMonthlyLimit:
          subActionTarget.action === 'override_limit'
            ? subActionLimit.trim() === ''
              ? null
              : Number(subActionLimit)
            : undefined,
        userEmail: subActionTarget.userEmail,
        userName: subActionTarget.userName,
      });
      setSubActionTarget(null);
      setSubActionReason('');
      showToast('ok', 'Subscription updated and logged in audit history.');
      await Promise.all([loadOverview(range), refreshBilling()]);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to update subscription.');
    } finally {
      setSubActionSaving(false);
    }
  };

  const handleSaveRefundNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      await billingApi.updateTransactionRefundNote(refundTarget.id, {
        refundNote,
        status: refundStatus,
        refundedAmount: refundAmount ? Number(refundAmount) : undefined,
      });
      setRefundTarget(null);
      showToast('ok', 'Refund note updated.');
      loadOverview(range);
    } catch (err: any) {
      showToast('err', err?.message || 'Could not update refund note.');
    }
  };

  const handleResendReceipt = async (txId: string) => {
    setResendingReceiptId(txId);
    try {
      const res = await billingApi.resendTransactionReceipt(txId);
      setActiveReceipt(res.receipt);
      showToast(
        'ok',
        res.receipt.emailStatus === 'sent'
          ? `Receipt ${res.receipt.receiptNumber} emailed to ${res.receipt.userEmail}.`
          : `Receipt ${res.receipt.receiptNumber} regenerated (configure RESEND_API_KEY for live email delivery).`
      );
      loadOverview(range);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to resend receipt.');
    } finally {
      setResendingReceiptId(null);
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon?.code?.trim()) {
      showToast('err', 'Coupon code is required.');
      return;
    }
    try {
      await billingApi.saveCoupon({
        ...editingCoupon,
        code: editingCoupon.code.trim().toUpperCase(),
      });
      setEditingCoupon(null);
      showToast('ok', 'Coupon saved.');
      loadOverview(range);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to save coupon.');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    try {
      await billingApi.deleteCoupon(id);
      showToast('ok', 'Coupon removed.');
      loadOverview(range);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to delete coupon.');
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOffer?.title?.trim()) {
      showToast('err', 'Launch offer title is required.');
      return;
    }
    try {
      await billingApi.saveLaunchOffer({
        ...editingOffer,
        title: editingOffer.title.trim(),
      });
      setEditingOffer(null);
      showToast('ok', 'Launch offer saved and synced to public pricing.');
      await Promise.all([loadOverview(range), refreshBilling()]);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to save launch offer.');
    }
  };

  const handleDeleteOffer = async (id: string) => {
    try {
      await billingApi.deleteLaunchOffer(id);
      showToast('ok', 'Launch offer deleted.');
      await Promise.all([loadOverview(range), refreshBilling()]);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to delete launch offer.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      await billingApi.updateBillingSettings(settingsDraft);
      showToast('ok', 'Billing and GST receipt settings saved.');
      await Promise.all([loadOverview(range), refreshBilling()]);
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredSubscriptions = useMemo(() => {
    if (!overview) return [];
    const q = subSearch.trim().toLowerCase();
    return overview.subscriptions.filter((sub) => {
      if (subStatusFilter !== 'all' && sub.status !== subStatusFilter) return false;
      if (!q) return true;
      return (
        sub.userEmail.toLowerCase().includes(q) ||
        sub.userName.toLowerCase().includes(q) ||
        sub.userId.toLowerCase().includes(q) ||
        sub.effectivePlanId.toLowerCase().includes(q)
      );
    });
  }, [overview, subSearch, subStatusFilter]);

  const filteredTransactions = useMemo(() => {
    if (!overview) return [];
    const q = txSearch.trim().toLowerCase();
    return overview.transactions.filter((tx) => {
      if (txStatusFilter !== 'all' && tx.status !== txStatusFilter) return false;
      if (txPlanFilter !== 'all' && tx.planId !== txPlanFilter) return false;
      if (txDateFrom && tx.createdAt.slice(0, 10) < txDateFrom) return false;
      if (txDateTo && tx.createdAt.slice(0, 10) > txDateTo) return false;
      if (!q) return true;
      return (
        tx.paymentId.toLowerCase().includes(q) ||
        tx.userEmail.toLowerCase().includes(q) ||
        tx.userName.toLowerCase().includes(q) ||
        tx.receiptNumber.toLowerCase().includes(q) ||
        (tx.couponCode || '').toLowerCase().includes(q)
      );
    });
  }, [overview, txSearch, txStatusFilter, txPlanFilter, txDateFrom, txDateTo]);

  const filteredUsage = useMemo(() => {
    if (!overview) return [];
    return overview.usageReport.filter((row) => {
      if (usageFilter === 'blocked') return row.severity === 'blocked';
      if (usageFilter === 'warning') return row.severity === 'warning' || row.severity === 'blocked';
      return true;
    });
  }, [overview, usageFilter]);

  const visibleNavItems = useMemo(() => {
    const allowed = new Set(ROLE_PERMISSIONS[currentRole]?.read || []);
    return NAV_ITEMS.filter((item) => allowed.has(item.resource));
  }, [currentRole]);

  const activeNavMeta = visibleNavItems.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleInlinePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pinInput.trim();
    if (!trimmed || pinSubmitting) return;
    setPinSubmitting(true);
    setPinError(null);
    try {
      const res = await fetch('/api/auth/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          pin: trimmed,
          account: currentUser?.email || 'uzafa.shop@gmail.com',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (typeof data.token === 'string' && data.token.length > 0) {
          setStoredAdminPinToken(data.token);
        }
        setPinInput('');
        onPinAuthenticated?.();
        await loadOverview(range);
      } else {
        setPinError(data.error || 'Incorrect security PIN. Access denied.');
        setPinInput('');
      }
    } catch {
      setPinError('Unable to reach server to verify PIN. Please try again.');
    } finally {
      setPinSubmitting(false);
    }
  };

  // Gate view if not authorized
  if (authRequiredError && !overview) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4 text-neutral-900">
        <div className="max-w-md w-full bg-white border border-neutral-200 rounded-2xl p-7 shadow-sm space-y-5">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center mx-auto">
              <ReceiptLogoIcon sizeClass="w-12 h-12 rounded-2xl" showSparkle={false} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#FF5238]">
                Private Admin Panel
              </p>
              <h1 className="mt-1 text-xl font-extrabold text-neutral-900">
                {brandName} Plans &amp; Billing Admin
              </h1>
              <p className="mt-1.5 text-xs text-neutral-600 leading-relaxed">
                Enter your Master Security PIN or sign in with your owner Google account.
              </p>
            </div>
          </div>

          <form onSubmit={handleInlinePinUnlock} className="space-y-3">
            <div>
              <label
                htmlFor="admin-pin-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1"
              >
                Master Security PIN
              </label>
              <input
                id="admin-pin-input"
                type="password"
                maxLength={12}
                value={pinInput}
                autoFocus
                disabled={pinSubmitting}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError(null);
                }}
                placeholder="••••"
                className="w-full text-center tracking-[0.35em] text-xl font-bold font-mono py-2.5 px-4 rounded-xl bg-neutral-50 border border-neutral-300 focus:border-[#FF5238] focus:outline-none text-neutral-900"
              />
              {pinError && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600 text-center">
                  {pinError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!pinInput.trim() || pinSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              {pinSubmitting ? 'Verifying PIN…' : 'Unlock Admin Panel'}
            </button>
          </form>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-neutral-200" />
            <span className="shrink-0 mx-3 text-[11px] text-neutral-400 font-medium">or</span>
            <div className="flex-grow border-t border-neutral-200" />
          </div>

          <div className="space-y-2">
            {currentUser ? (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center space-y-2">
                <p className="text-[11px] text-neutral-600">
                  Signed in as <span className="font-semibold text-neutral-900">{currentUser.email}</span>
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadOverview(range)}
                    className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Retry Owner Verification
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      openAuthModal('signin');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-[11px] font-semibold cursor-pointer"
                  >
                    Switch Account
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('signin')}
                className="w-full py-2.5 px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold cursor-pointer"
              >
                Sign in with Owner Google Account
              </button>
            )}
            <button
              type="button"
              onClick={onBackToSite}
              className="w-full py-2 px-4 rounded-xl text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
            >
              Return to {brandName}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-neutral-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-neutral-200 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-neutral-200 flex items-center gap-2.5">
          <ReceiptLogoIcon sizeClass="w-8 h-8 rounded-lg" showSparkle={false} />
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-neutral-900 truncate">
              {brandName} Admin
            </p>
            <p className="text-[11px] text-neutral-500 truncate">Plans & Payments</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-neutral-200 space-y-1">
          <button
            type="button"
            onClick={onOpenSiteCms}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
          >
            <Settings2 className="w-4 h-4 shrink-0" />
            <span>Open Site CMS</span>
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>View Public Site</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onLockAdmin();
              onBackToSite();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>Lock Admin Session</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-neutral-200 flex flex-col z-10">
            <div className="h-14 px-4 border-b border-neutral-200 flex items-center justify-between">
              <span className="text-sm font-extrabold">{brandName} Admin</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold ${
                      activeTab === item.id
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:bg-neutral-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-neutral-200 space-y-1">
              <button
                type="button"
                onClick={onOpenSiteCms}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
              >
                <Settings2 className="w-4 h-4" />
                Site CMS
              </button>
              <button
                type="button"
                onClick={onBackToSite}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
              >
                <ExternalLink className="w-4 h-4" />
                Back to Site
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-neutral-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-neutral-200 hover:bg-neutral-50"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-neutral-500 min-w-0">
              <span>Admin</span>
              <span>/</span>
              <span className="font-bold text-neutral-900 truncate">{activeNavMeta.label}</span>
            </div>

            {/* Live Connection Status + Updated Timestamp */}
            <div className="hidden md:flex items-center gap-2 pl-2 ml-1 border-l border-neutral-200 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-semibold ${
                  connectionStatus === 'live'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : connectionStatus === 'reconnecting'
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    connectionStatus === 'live'
                      ? 'bg-emerald-500 animate-pulse'
                      : connectionStatus === 'reconnecting'
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-rose-500'
                  }`}
                />
                {connectionStatus === 'live'
                  ? 'Live'
                  : connectionStatus === 'reconnecting'
                  ? 'Reconnecting'
                  : 'Offline'}
              </span>
              <span className="text-neutral-400 font-medium whitespace-nowrap">
                {formatUpdatedAgo(lastUpdatedAt, nowTick)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 cursor-pointer"
                aria-label="Live Notifications"
                title="Live Notifications"
              >
                <Bell className="w-3.5 h-3.5" />
                {(opsDataset?.liveNotifications || []).filter((n) => !n.read).length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FF5238] text-white text-[10px] font-bold flex items-center justify-center font-mono">
                    {Math.min(
                      99,
                      (opsDataset?.liveNotifications || []).filter((n) => !n.read).length
                    )}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-neutral-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
                    <div>
                      <p className="text-xs font-bold text-neutral-900">Live Activity Alerts</p>
                      <p className="text-[10px] text-neutral-500">
                        Signups, payments, failures, cancellations, inbox &amp; limits
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {(opsDataset?.liveNotifications || []).some((n) => !n.read) && (
                        <button
                          type="button"
                          onClick={handleMarkNotificationsRead}
                          className="text-[11px] font-semibold text-[#FF5238] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="p-1 rounded hover:bg-neutral-200/70 text-neutral-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                    {(opsDataset?.liveNotifications || []).length === 0 ? (
                      <div className="p-6 text-center text-xs text-neutral-500">
                        No live notifications yet. Real signups, payments, and alerts appear here instantly.
                      </div>
                    ) : (
                      (opsDataset?.liveNotifications || []).slice(0, 25).map((n) => {
                        const sev = notificationSeverity(n.type);
                        return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setActiveTab((n.targetTab as AdminTab) || notificationTargetTab(n.type));
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 hover:bg-neutral-50 transition-colors cursor-pointer ${
                            !n.read ? 'bg-amber-50/30' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  sev === 'critical'
                                    ? 'bg-rose-500'
                                    : sev === 'warning'
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                              />
                              {n.title}
                              {n.isTest && (
                                <span className="px-1 py-0.2 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[9px] font-bold">
                                  TEST
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                              {new Date(n.createdAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-600 mt-0.5 line-clamp-2">
                            {n.description}
                          </p>
                        </button>
                      );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && navigator.clipboard) {
                  navigator.clipboard.writeText(window.location.href).catch(() => {});
                  setCopiedAdminLink(true);
                  setTimeout(() => setCopiedAdminLink(false), 2000);
                }
              }}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="Copy direct link to this Admin Panel"
            >
              {copiedAdminLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied Link
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  Copy Link
                </>
              )}
            </button>
            {activeTab === 'transactions' && (
              <button
                type="button"
                onClick={() =>
                  billingApi.downloadTransactionsCsv().catch((e) => showToast('err', e.message))
                }
                className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => loadOverview(range)}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </header>

        {/* Visible DEMO DATA Banner on EVERY admin page when Demo Mode is enabled */}
        {opsDataset?.opsSettings?.demoModeEnabled && (
          <div className="bg-amber-50 border-b border-amber-300 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-amber-900">
              <span className="px-2 py-0.5 rounded bg-amber-500 text-white font-extrabold text-[10px] tracking-wider uppercase">
                DEMO DATA
              </span>
              <span className="font-medium">
                Demo Mode is ON. Records tagged <span className="font-mono">isDemo: true</span> are visible alongside live data.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleDemoMode(false)}
                disabled={demoBusy}
                className="px-2.5 py-1 rounded-md border border-amber-400 bg-white hover:bg-amber-100 text-[11px] font-bold text-amber-900 cursor-pointer disabled:opacity-50"
              >
                Turn Off Demo Mode
              </button>
              <button
                type="button"
                onClick={handleDeleteDemoData}
                disabled={demoBusy}
                className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                Delete All Demo Data
              </button>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 ${
                toast.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                {toast.text}
              </span>
              <button type="button" onClick={() => setToast(null)} className="p-0.5 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {loading && !overview ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-xs font-medium text-neutral-500">
              Loading billing workspace…
            </div>
          ) : !overview ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-xs text-neutral-500">
              Unable to load admin overview. Click Refresh to retry.
            </div>
          ) : !opsDataset &&
            [
              'dashboard',
              'analytics',
              'subscribers',
              'users',
              'invoices',
              'newsletter',
              'inbox',
              'templates',
              'seo',
              'notifications',
              'flags',
              'team',
            ].includes(activeTab) ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-xs font-medium text-neutral-600">
                Loading Firestore operations data…
              </p>
              <button
                type="button"
                onClick={refreshOpsDataset}
                className="px-3.5 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold cursor-pointer"
              >
                Retry Loading Data
              </button>
            </div>
          ) : activeTab === 'dashboard' && opsDataset ? (
            <AdminDashboardView
              dataset={opsDataset}
              overview={overview}
              onAlertsUpdated={handleAlertsUpdated}
              onNavigateTab={(t) => setActiveTab(t as AdminTab)}
              onToast={showToast}
            />
          ) : activeTab === 'analytics' && opsDataset ? (
            <AdminVisitorAnalyticsView
              events={opsDataset.analyticsEvents}
              onlineSessions={opsDataset.onlineSessions}
            />
          ) : activeTab === 'subscribers' && opsDataset ? (
            <AdminSubscribersView
              subscribers={opsDataset.subscribers}
              onSaveSubscriber={async (sub) => {
                await adminFirestoreService.saveSubscriber(sub);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'users' && opsDataset ? (
            <AdminUsersView
              users={opsDataset.users}
              onSaveUser={async (user) => {
                await adminFirestoreService.saveUser(user);
                await refreshOpsDataset();
              }}
              onDeleteUser={async (userId) => {
                await adminFirestoreService.deleteUser(userId);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'invoices' && opsDataset ? (
            <AdminInvoicesView
              invoices={opsDataset.invoices}
              analyticsEvents={opsDataset.analyticsEvents}
              onDeleteInvoice={async (id) => {
                await adminFirestoreService.deleteInvoice(id);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'newsletter' && opsDataset ? (
            <AdminNewsletterView
              subscribers={opsDataset.newsletter}
              onAdd={async (input) => {
                await adminFirestoreService.addNewsletterSubscriber(input);
                await refreshOpsDataset();
              }}
              onUpdate={async (sub) => {
                await adminFirestoreService.updateNewsletterSubscriber(sub);
                await refreshOpsDataset();
              }}
              onDelete={async (id) => {
                await adminFirestoreService.deleteNewsletterSubscriber(id);
                await refreshOpsDataset();
              }}
              onSendBroadcast={async (input) => {
                await adminFirestoreService.sendBroadcast(input, opsDataset.notifications);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'inbox' && opsDataset ? (
            <AdminInboxView
              messages={opsDataset.inbox}
              onCreateMessage={async (input) => {
                await adminFirestoreService.createInboxMessage(input);
                await refreshOpsDataset();
              }}
              onUpdateMessage={async (id, updates) => {
                await adminFirestoreService.updateInboxMessage(id, updates);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'templates' && opsDataset ? (
            <AdminTemplatesView
              templates={opsDataset.templates}
              onSaveTemplates={async (next) => {
                await adminFirestoreService.saveTemplates(next);
                await refreshOpsDataset();
              }}
              onDeleteTemplate={async (id, remaining) => {
                await adminFirestoreService.deleteTemplate(id, remaining);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'seo' && opsDataset ? (
            <AdminSeoManagerView
              pages={opsDataset.seoPages}
              seoGlobal={opsDataset.seoGlobal}
              onSavePage={async (page) => {
                await adminFirestoreService.saveSeoPage(page);
                await refreshOpsDataset();
              }}
              onDeletePage={async (id) => {
                await adminFirestoreService.deleteSeoPage(id);
                await refreshOpsDataset();
              }}
              onSaveGlobal={async (cfg) => {
                await adminFirestoreService.saveSeoGlobal(cfg);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'notifications' && opsDataset ? (
            <AdminNotificationsView
              config={opsDataset.notifications}
              users={opsDataset.users}
              subscribers={opsDataset.subscribers}
              newsletter={opsDataset.newsletter}
              onSaveConfig={async (cfg) => {
                await adminFirestoreService.saveNotifications(cfg);
                await refreshOpsDataset();
              }}
              onSendBroadcast={async (input) => {
                await adminFirestoreService.sendBroadcast(input, opsDataset.notifications);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'flags' && opsDataset ? (
            <AdminFeatureFlagsView
              config={opsDataset.featureFlags}
              onSaveConfig={async (cfg) => {
                await adminFirestoreService.saveFeatureFlags(cfg);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'team' && opsDataset ? (
            <AdminTeamRolesView
              team={opsDataset.team}
              loginLogs={opsDataset.loginLogs}
              currentRole={currentRole}
              onSaveMember={async (member) => {
                await adminFirestoreService.saveTeamMember(member);
                await refreshOpsDataset();
              }}
              onDeleteMember={async (id) => {
                await adminFirestoreService.deleteTeamMember(id);
                await refreshOpsDataset();
              }}
              onToast={showToast}
            />
          ) : activeTab === 'revenue' ? (
            <AdminRevenueView
              analytics={overview.analytics}
              range={range}
              onRangeChange={handleRangeChange}
              loading={loading}
              subscribers={opsDataset?.subscribers}
            />
          ) : activeTab === 'plans' ? (
            <AdminPlanEditor plans={overview.plans} onSaved={handlePlanSaved} />
          ) : activeTab === 'subscriptions' ? (
            /* ================= SUBSCRIPTIONS ================= */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-neutral-900">Subscriptions & Overrides</h2>
                  <p className="text-xs text-neutral-500">
                    Manage active plans, renewals, complimentary grants, custom invoice limits, and usage resets.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManualOverrideOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Grant / Override User
                </button>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="p-3 border-b border-neutral-200 flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={subSearch}
                      onChange={(e) => setSubSearch(e.target.value)}
                      placeholder="Search by user email, name, ID, or plan…"
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                    />
                  </div>
                  <select
                    value={subStatusFilter}
                    onChange={(e) => setSubStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="trialing">Trialing</option>
                    <option value="past_due">Past Due</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>

                {filteredSubscriptions.length === 0 ? (
                  <div className="p-10 text-center text-xs text-neutral-500">
                    No matching subscriptions yet. Users appear automatically when they start a trial, subscribe, or receive an admin override.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                          <th className="py-2.5 px-4">User</th>
                          <th className="py-2.5 px-4">Plan</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4">Renewal / End</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                          <th className="py-2.5 px-4 text-right">Monthly Usage</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-xs">
                        {filteredSubscriptions.map((sub: AdminSubscriptionRow) => (
                          <tr key={sub.userId} className="hover:bg-neutral-50/70">
                            <td className="py-2.5 px-4">
                              <p className="font-semibold text-neutral-900">{sub.userName || 'User'}</p>
                              <p className="text-[11px] text-neutral-500">{sub.userEmail || sub.userId}</p>
                            </td>
                            <td className="py-2.5 px-4">
                              <span className="font-semibold uppercase text-neutral-800">
                                {sub.effectivePlanId}
                              </span>
                              <span className="text-[11px] text-neutral-500 ml-1">
                                ({sub.billingCycle})
                              </span>
                              {(sub.overridePlanId || sub.overrideMonthlyLimit !== null && sub.overrideMonthlyLimit !== undefined) && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                                  Override
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${statusBadgeClass(
                                  sub.status
                                )}`}
                              >
                                {sub.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-neutral-600 tabular-nums">
                              {formatDateShort(sub.status === 'trialing' ? sub.trialEndsAt : sub.currentPeriodEnd)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-800">
                              ₹{sub.amountInr.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-700">
                              {sub.invoicesUsedThisMonth} /{' '}
                              {sub.effectiveMonthlyLimit < 0 ? '∞' : sub.effectiveMonthlyLimit}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                {(
                                  [
                                    ['change_plan', 'Plan'],
                                    ['extend', 'Extend'],
                                    ['grant_free', 'Grant'],
                                    ['override_limit', 'Limit'],
                                    ['reset_usage', 'Reset'],
                                    ['cancel', 'Cancel'],
                                  ] as const
                                ).map(([actionKey, label]) => (
                                  <button
                                    key={actionKey}
                                    type="button"
                                    onClick={() => {
                                      setSubActionTarget({
                                        userId: sub.userId,
                                        userEmail: sub.userEmail,
                                        userName: sub.userName,
                                        currentPlan: sub.effectivePlanId,
                                        action: actionKey,
                                      });
                                      setSubActionPlan(
                                        actionKey === 'grant_free' ? 'pro' : sub.effectivePlanId
                                      );
                                      setSubActionCycle(sub.billingCycle);
                                      setSubActionLimit(
                                        sub.overrideMonthlyLimit !== null &&
                                          sub.overrideMonthlyLimit !== undefined
                                          ? String(sub.overrideMonthlyLimit)
                                          : '100'
                                      );
                                      setSubActionReason('');
                                    }}
                                    className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                                      actionKey === 'cancel'
                                        ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                        : 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'transactions' ? (
            /* ================= TRANSACTIONS ================= */
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-neutral-900">Transactions & GST Receipts</h2>
                <p className="text-xs text-neutral-500">
                  Every verified Razorpay order or renewal, GST breakdown, refund notes, CSV export, and automatic receipt delivery.
                </p>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="p-3 border-b border-neutral-200 flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search payment ID, email, receipt #, coupon…"
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                    />
                  </div>
                  <select
                    value={txStatusFilter}
                    onChange={(e) => setTxStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="captured">Captured</option>
                    <option value="failed">Failed</option>
                    <option value="refunded">Refunded</option>
                    <option value="partially_refunded">Partially Refunded</option>
                  </select>
                  <select
                    value={txPlanFilter}
                    onChange={(e) => setTxPlanFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="all">All Plans</option>
                    <option value="pro">Pro</option>
                    <option value="business">Business</option>
                  </select>
                  <input
                    type="date"
                    value={txDateFrom}
                    onChange={(e) => setTxDateFrom(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200"
                    title="From date"
                  />
                  <input
                    type="date"
                    value={txDateTo}
                    onChange={(e) => setTxDateTo(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200"
                    title="To date"
                  />
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className="p-10 text-center text-xs text-neutral-500">
                    No transactions match the current filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                          <th className="py-2.5 px-4">Payment / Receipt</th>
                          <th className="py-2.5 px-4">User</th>
                          <th className="py-2.5 px-4">Plan</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                          <th className="py-2.5 px-4 text-right">GST</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-xs">
                        {filteredTransactions.map((tx) => {
                          const sym = tx.currency === 'USD' ? '$' : '₹';
                          const linkedReceipt = overview.receipts.find((r) => r.id === tx.receiptId);
                          return (
                            <tr key={tx.id} className="hover:bg-neutral-50/70">
                              <td className="py-2.5 px-4">
                                <p className="font-mono font-semibold text-neutral-900">{tx.paymentId}</p>
                                <p className="text-[11px] text-neutral-500 font-mono">
                                  {tx.receiptNumber}
                                  {tx.couponCode ? ` · ${tx.couponCode}` : ''}
                                </p>
                              </td>
                              <td className="py-2.5 px-4">
                                <p className="font-medium text-neutral-900">{tx.userName}</p>
                                <p className="text-[11px] text-neutral-500">{tx.userEmail}</p>
                              </td>
                              <td className="py-2.5 px-4 uppercase font-semibold text-neutral-700">
                                {tx.planId}
                                <span className="block text-[10px] font-normal lowercase text-neutral-500">
                                  {tx.billingCycle} · {tx.paymentMode === 'subscription' ? 'auto-renew' : 'one-time'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-neutral-900">
                                {sym}
                                {tx.total.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-600">
                                {sym}
                                {tx.gstAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${statusBadgeClass(
                                    tx.status
                                  )}`}
                                >
                                  {tx.status.replace('_', ' ')}
                                </span>
                                {tx.refundNote && (
                                  <p className="text-[10px] text-neutral-500 mt-0.5 max-w-[160px] truncate" title={tx.refundNote}>
                                    Note: {tx.refundNote}
                                  </p>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-neutral-600 tabular-nums whitespace-nowrap">
                                {formatDateShort(tx.createdAt)}
                              </td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  {linkedReceipt && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveReceipt(linkedReceipt)}
                                      className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <FileText className="w-3 h-3" />
                                      Receipt
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={resendingReceiptId === tx.id}
                                    onClick={() => handleResendReceipt(tx.id)}
                                    className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <Mail className="w-3 h-3" />
                                    {resendingReceiptId === tx.id ? 'Sending…' : 'Email'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRefundTarget(tx);
                                      setRefundNote(tx.refundNote || '');
                                      setRefundStatus(tx.status);
                                      setRefundAmount(
                                        tx.refundedAmount ? String(tx.refundedAmount) : ''
                                      );
                                    }}
                                    className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                                  >
                                    Refund Note
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'coupons' ? (
            /* ================= COUPONS & LAUNCH OFFERS ================= */
            <div className="space-y-8">
              {/* Launch Offers */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-neutral-900">Launch Offers (Limited-Quantity)</h2>
                    <p className="text-xs text-neutral-500">
                      Limited-slot offers with a live redemption counter displayed on the public pricing page and checkout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingOffer({
                        title: 'Early Bird Launch Offer',
                        subtitle: 'Limited slots for early Invobill adopters',
                        badgeText: 'Launch Offer',
                        discountType: 'percent',
                        discountValue: 20,
                        applicablePlans: ['pro', 'business'],
                        totalQuantity: 100,
                        redeemedCount: 0,
                        active: true,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    New Launch Offer
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {overview.launchOffers.length === 0 ? (
                    <div className="md:col-span-2 bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
                      No launch offers created yet.
                    </div>
                  ) : (
                    overview.launchOffers.map((offer) => {
                      const remaining = Math.max(0, offer.totalQuantity - offer.redeemedCount);
                      const pct =
                        offer.totalQuantity > 0
                          ? Math.min(100, Math.round((offer.redeemedCount / offer.totalQuantity) * 100))
                          : 0;
                      return (
                        <div
                          key={offer.id}
                          className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF5238]">
                                  {offer.badgeText}
                                </span>
                                <h3 className="text-sm font-bold text-neutral-900 mt-0.5">
                                  {offer.title}
                                </h3>
                                <p className="text-xs text-neutral-500 mt-0.5">{offer.subtitle}</p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                                  offer.active
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                }`}
                              >
                                {offer.active ? 'Active' : 'Paused'}
                              </span>
                            </div>

                            <div className="mt-4 flex items-center justify-between text-xs">
                              <span className="font-semibold text-neutral-800">
                                {offer.discountType === 'percent'
                                  ? `${offer.discountValue}% off`
                                  : `₹${offer.discountValue} flat off`}{' '}
                                · Plans: {offer.applicablePlans.join(', ').toUpperCase()}
                              </span>
                              <span className="font-mono tabular-nums text-neutral-600">
                                {remaining} / {offer.totalQuantity} left
                              </span>
                            </div>
                            <div className="mt-1.5 w-full h-2 rounded-full bg-neutral-100 overflow-hidden">
                              <div
                                className="h-full bg-[#FF5238] rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-neutral-100 text-xs">
                            <span className="text-neutral-500">
                              Expires: {offer.expiresAt ? formatDateShort(offer.expiresAt) : 'No expiry'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingOffer({ ...offer })}
                                className="px-2.5 py-1 rounded border border-neutral-200 font-semibold text-neutral-700 hover:bg-neutral-50 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteOffer(offer.id)}
                                className="px-2.5 py-1 rounded border border-rose-200 font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Coupons */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-neutral-900">Promo Coupons</h2>
                    <p className="text-xs text-neutral-500">
                      Percentage or flat discounts with plan restrictions, expiry dates, max redemptions, per-user limits, and redemption tracking.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCoupon({
                        code: '',
                        description: '',
                        discountType: 'percent',
                        discountValue: 15,
                        applicablePlans: ['pro', 'business'],
                        maxRedemptions: 100,
                        perUserLimit: 1,
                        active: true,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Coupon
                  </button>
                </div>

                <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                  {overview.coupons.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral-500">
                      No coupons configured yet. Click "Create Coupon" to add one.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                            <th className="py-2.5 px-4">Code</th>
                            <th className="py-2.5 px-4">Discount</th>
                            <th className="py-2.5 px-4">Plans</th>
                            <th className="py-2.5 px-4 text-right">Redemptions</th>
                            <th className="py-2.5 px-4">Expiry</th>
                            <th className="py-2.5 px-4">Status</th>
                            <th className="py-2.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 text-xs">
                          {overview.coupons.map((coupon) => (
                            <tr key={coupon.id} className="hover:bg-neutral-50/70">
                              <td className="py-2.5 px-4">
                                <p className="font-mono font-bold text-neutral-900">{coupon.code}</p>
                                {coupon.description && (
                                  <p className="text-[11px] text-neutral-500">{coupon.description}</p>
                                )}
                              </td>
                              <td className="py-2.5 px-4 font-mono font-semibold text-neutral-800">
                                {coupon.discountType === 'percent'
                                  ? `${coupon.discountValue}%`
                                  : `₹${coupon.discountValue}`}
                              </td>
                              <td className="py-2.5 px-4 uppercase text-[11px] font-semibold text-neutral-600">
                                {coupon.applicablePlans.join(', ')}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-700">
                                {coupon.redeemedCount} / {coupon.maxRedemptions < 0 ? '∞' : coupon.maxRedemptions}
                                <span className="block text-[10px] text-neutral-400">
                                  {coupon.perUserLimit}/user
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-neutral-600">
                                {coupon.expiresAt ? formatDateShort(coupon.expiresAt) : 'No expiry'}
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                    coupon.active
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                  }`}
                                >
                                  {coupon.active ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setViewingCouponRedemptions(coupon)}
                                    className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                                  >
                                    Redemptions ({coupon.redemptions.length})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingCoupon({ ...coupon })}
                                    className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCoupon(coupon.id)}
                                    className="px-2 py-1 rounded border border-rose-200 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : activeTab === 'usage' ? (
            /* ================= USAGE REPORT ================= */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-neutral-900">
                    Monthly Invoice Usage Report
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Identify users nearing (≥80%) or exceeding (100%) their monthly invoice allowance for targeted upgrade outreach.
                  </p>
                </div>
                <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-white p-0.5">
                  {(
                    [
                      ['all', 'All Tracked'],
                      ['warning', '≥80% Near / Over'],
                      ['blocked', '100% Blocked'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setUsageFilter(key)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        usageFilter === key
                          ? 'bg-neutral-900 text-white'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                {filteredUsage.length === 0 ? (
                  <div className="p-10 text-center text-xs text-neutral-500">
                    No usage records match this filter for the current month.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                          <th className="py-2.5 px-4">User</th>
                          <th className="py-2.5 px-4">Plan</th>
                          <th className="py-2.5 px-4">Month</th>
                          <th className="py-2.5 px-4 text-right">Usage</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4">Last Generated</th>
                          <th className="py-2.5 px-4 text-right">Outreach / Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-xs">
                        {filteredUsage.map((row: UsageReportRow) => {
                          const mailSubject = encodeURIComponent(
                            `You've used ${row.used}/${row.limit} Invobill invoices this month`
                          );
                          const mailBody = encodeURIComponent(
                            `Hi ${row.userName || 'there'},\n\nYou've generated ${row.used} of your ${row.limit} monthly invoices on Invobill (${row.planName}). Upgrade to Pro to unlock 50 invoices/month, watermark-free PDFs, UPI QR codes, and full GST HSN/SAC support:\n\nhttps://invobills.vercel.app/plans\n\n— Team Invobill`
                          );
                          return (
                            <tr
                              key={`${row.userId}_${row.month}`}
                              className={
                                row.severity === 'blocked'
                                  ? 'bg-rose-50/50 hover:bg-rose-50/80'
                                  : row.severity === 'warning'
                                  ? 'bg-amber-50/50 hover:bg-amber-50/80'
                                  : 'hover:bg-neutral-50/70'
                              }
                            >
                              <td className="py-2.5 px-4">
                                <p className="font-semibold text-neutral-900">
                                  {row.userName}{' '}
                                  {row.isGuest && (
                                    <span className="ml-1 px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500 text-[10px]">
                                      Guest
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-neutral-500">{row.userEmail || row.userId}</p>
                              </td>
                              <td className="py-2.5 px-4 font-semibold text-neutral-700">
                                {row.planName}
                              </td>
                              <td className="py-2.5 px-4 font-mono text-neutral-600">{row.month}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                                <span className="font-bold text-neutral-900">{row.used}</span> /{' '}
                                {row.limit < 0 ? '∞' : row.limit}
                                <span className="ml-1.5 text-neutral-500">({row.usagePercent}%)</span>
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${statusBadgeClass(
                                    row.severity
                                  )}`}
                                >
                                  {row.severity === 'blocked'
                                    ? 'Limit Reached'
                                    : row.severity === 'warning'
                                    ? 'Near Limit (≥80%)'
                                    : 'Normal'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-neutral-600">
                                {formatDateShort(row.lastGeneratedAt)}
                              </td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {!row.isGuest && row.userEmail && (
                                    <a
                                      href={`mailto:${row.userEmail}?subject=${mailSubject}&body=${mailBody}`}
                                      className="px-2.5 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 inline-flex items-center gap-1"
                                    >
                                      <Mail className="w-3 h-3" />
                                      Upgrade Email
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSubActionTarget({
                                        userId: row.userId,
                                        userEmail: row.userEmail,
                                        userName: row.userName,
                                        currentPlan: row.planId,
                                        action: 'reset_usage',
                                      });
                                      setSubActionReason('');
                                    }}
                                    className="px-2.5 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                                  >
                                    Reset Usage
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ================= AUDIT LOG & SETTINGS ================= */
            <div className="space-y-6">
              {/* Demo Mode & Live Notification Preferences */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-neutral-700" />
                        <h3 className="text-sm font-bold text-neutral-900">Demo Mode</h3>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            opsDataset?.opsSettings?.demoModeEnabled
                              ? 'bg-amber-50 border-amber-300 text-amber-800'
                              : 'bg-neutral-100 border-neutral-200 text-neutral-600'
                          }`}
                        >
                          {opsDataset?.opsSettings?.demoModeEnabled ? 'ON' : 'OFF (Default)'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">
                        Off by default so every page shows real live data and honest zeros. When ON, demo records are written with{' '}
                        <span className="font-mono">isDemo: true</span>, show a visible DEMO DATA banner on every page, and can be deleted in one click.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={() =>
                        handleToggleDemoMode(!opsDataset?.opsSettings?.demoModeEnabled)
                      }
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 ${
                        opsDataset?.opsSettings?.demoModeEnabled
                          ? 'bg-neutral-900 text-white hover:bg-neutral-800'
                          : 'border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800'
                      }`}
                    >
                      {demoBusy
                        ? 'Updating…'
                        : opsDataset?.opsSettings?.demoModeEnabled
                        ? 'Turn Off Demo Mode'
                        : 'Enable Demo Mode'}
                    </button>
                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={handleDeleteDemoData}
                      className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete All Demo Data
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {opsDataset?.opsSettings?.soundNotificationsEnabled ? (
                          <Volume2 className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-neutral-500" />
                        )}
                        <h3 className="text-sm font-bold text-neutral-900">
                          Live Notification Sound
                        </h3>
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">
                        Play a subtle chime alongside live toasts and bell alerts whenever a new signup, paid subscriber, failed payment, cancellation, contact message, or usage-limit hit arrives.
                      </p>
                    </div>
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={soundBusy}
                      onClick={() =>
                        handleToggleSoundNotifications(
                          !opsDataset?.opsSettings?.soundNotificationsEnabled
                        )
                      }
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        opsDataset?.opsSettings?.soundNotificationsEnabled
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800'
                      }`}
                    >
                      {opsDataset?.opsSettings?.soundNotificationsEnabled ? (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Sound Enabled (Click to Mute)
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          Sound Muted (Click to Enable)
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Admin-Only Live Pipeline Test */}
              <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-neutral-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-[#FF5238]" />
                      <h2 className="text-base font-bold text-neutral-900">
                        Live Pipeline Test (Admin-Only)
                      </h2>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Verify the real-time pipeline end-to-end. Every action writes real records tagged{' '}
                      <span className="font-mono">isTest: true</span>, updates pre-aggregated counters and live notifications immediately, and can be wiped with one click.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={testActionBusy !== null}
                    onClick={() => handleRunLiveTest('cleanup')}
                    className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {testActionBusy === 'cleanup' ? 'Deleting…' : 'Delete All Test Records'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-neutral-900">1. Visitor Tracking Pipeline</p>
                      <p className="text-[11px] text-neutral-500 mt-1">
                        Sends a real <span className="font-mono">page_view</span> + 60s heartbeat, updates daily counters, and streams to Visitor Analytics.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={testActionBusy !== null}
                      onClick={() => handleRunLiveTest('page_view')}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {testActionBusy === 'page_view' ? 'Sending…' : 'Send test page_view'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-neutral-900">2. User Signup Pipeline</p>
                      <p className="text-[11px] text-neutral-500 mt-1">
                        Creates a real user record in Users, increments daily signup counters, and triggers a live bell &amp; toast notification.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={testActionBusy !== null}
                      onClick={() => handleRunLiveTest('signup')}
                      className="w-full px-3 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {testActionBusy === 'signup' ? 'Creating…' : 'Create test signup'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-neutral-900">3. Razorpay Payment Pipeline</p>
                      <p className="text-[11px] text-neutral-500 mt-1">
                        Records a Razorpay test-mode Pro payment (₹149), updates MRR/ARR counters, Subscribers, Transactions, and sends a live alert.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={testActionBusy !== null}
                      onClick={() => handleRunLiveTest('payment')}
                      className="w-full px-3 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {testActionBusy === 'payment'
                        ? 'Processing…'
                        : 'Create test payment (Razorpay test mode)'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 pt-1">
                  <span>
                    Active <span className="font-mono">isTest: true</span> records right now:{' '}
                    <span className="font-mono font-bold text-neutral-900">
                      {(opsDataset?.analyticsEvents || []).filter((e) => e.isTest).length} events ·{' '}
                      {(opsDataset?.users || []).filter((u) => u.isTest).length} users ·{' '}
                      {(opsDataset?.subscribers || []).filter((s) => s.isTest).length} subscribers ·{' '}
                      {overview.transactions.filter((t) => t.isTest).length} transactions
                    </span>
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('dashboard')}
                      className="font-semibold text-[#FF5238] hover:underline cursor-pointer"
                    >
                      Open Dashboard →
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('analytics')}
                      className="font-semibold text-[#FF5238] hover:underline cursor-pointer"
                    >
                      Open Analytics →
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('revenue')}
                      className="font-semibold text-[#FF5238] hover:underline cursor-pointer"
                    >
                      Open Revenue →
                    </button>
                  </div>
                </div>
              </div>

              {/* Billing Settings */}
              {settingsDraft && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200">
                    <div>
                      <h2 className="text-base font-bold text-neutral-900">
                        Billing, GST & Receipt Settings
                      </h2>
                      <p className="text-xs text-neutral-500">
                        Controls GST calculation on checkouts and seller details printed on auto-generated payment receipts.
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {savingSettings ? 'Saving…' : 'Save Settings'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        GST Rate (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={28}
                        value={settingsDraft.gstRate}
                        onChange={(e) =>
                          setSettingsDraft((s) => (s ? { ...s, gstRate: Number(e.target.value) || 0 } : s))
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Receipt Prefix
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.receiptPrefix}
                        onChange={(e) =>
                          setSettingsDraft((s) => (s ? { ...s, receiptPrefix: e.target.value } : s))
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        USD → INR Rate
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="0.5"
                        value={settingsDraft.usdToInrRate}
                        onChange={(e) =>
                          setSettingsDraft((s) =>
                            s ? { ...s, usdToInrRate: Number(e.target.value) || 84 } : s
                          )
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsDraft.pricesInclusiveOfGst}
                          onChange={(e) =>
                            setSettingsDraft((s) =>
                              s ? { ...s, pricesInclusiveOfGst: e.target.checked } : s
                            )
                          }
                          className="w-4 h-4 accent-[#FF5238]"
                        />
                        <span>Prices Inclusive of GST</span>
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Seller Name
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.sellerName}
                        onChange={(e) =>
                          setSettingsDraft((s) => (s ? { ...s, sellerName: e.target.value } : s))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Seller Email
                      </label>
                      <input
                        type="email"
                        value={settingsDraft.sellerEmail}
                        onChange={(e) =>
                          setSettingsDraft((s) => (s ? { ...s, sellerEmail: e.target.value } : s))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Seller Location
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.sellerLocation}
                        onChange={(e) =>
                          setSettingsDraft((s) => (s ? { ...s, sellerLocation: e.target.value } : s))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Seller GSTIN (Optional)
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.sellerGstin || ''}
                        onChange={(e) =>
                          setSettingsDraft((s) => (s ? { ...s, sellerGstin: e.target.value } : s))
                        }
                        placeholder="e.g. 36ABCDE1234F1Z5"
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-neutral-200 mt-4">
                    <h3 className="text-sm font-bold text-neutral-900 mb-1">
                      Razorpay Gateway API Credentials
                    </h3>
                    <p className="text-xs text-neutral-500 mb-3">
                      Enter your Razorpay Live or Test API keys here to enable real gateway payments. If left blank, Invobill runs in zero-config Test Simulation Mode automatically.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Razorpay Key ID
                        </label>
                        <input
                          type="text"
                          value={settingsDraft.razorpayKeyId || ''}
                          onChange={(e) =>
                            setSettingsDraft((s) => (s ? { ...s, razorpayKeyId: e.target.value } : s))
                          }
                          placeholder="rzp_live_... or rzp_test_..."
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Razorpay Key Secret
                        </label>
                        <input
                          type="password"
                          value={settingsDraft.razorpayKeySecret || ''}
                          onChange={(e) =>
                            setSettingsDraft((s) => (s ? { ...s, razorpayKeySecret: e.target.value } : s))
                          }
                          placeholder="Secret key"
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Webhook Secret (Optional)
                        </label>
                        <input
                          type="password"
                          value={settingsDraft.razorpayWebhookSecret || ''}
                          onChange={(e) =>
                            setSettingsDraft((s) => (s ? { ...s, razorpayWebhookSecret: e.target.value } : s))
                          }
                          placeholder="Webhook secret"
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {/* Immutable Audit Log */}
              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-neutral-200">
                  <h3 className="text-sm font-bold text-neutral-900">Admin Audit Log</h3>
                  <p className="text-xs text-neutral-500">
                    Every plan change, limit override, free access grant, usage reset, and coupon edit is recorded with actor and reason.
                  </p>
                </div>
                {overview.auditLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500">
                    No admin audit events logged yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                          <th className="py-2.5 px-4">Timestamp</th>
                          <th className="py-2.5 px-4">Actor</th>
                          <th className="py-2.5 px-4">Action</th>
                          <th className="py-2.5 px-4">Target</th>
                          <th className="py-2.5 px-4">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 text-xs">
                        {overview.auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-neutral-50/70">
                            <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-4 text-neutral-700">{log.actorEmail}</td>
                            <td className="py-2.5 px-4 font-mono font-semibold text-neutral-900">
                              {log.action}
                            </td>
                            <td className="py-2.5 px-4 text-neutral-600">
                              {log.targetUserEmail || log.targetUserId || log.targetEntityId || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-neutral-800">{log.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ================= MODAL: SUBSCRIPTION ACTION (MANDATORY AUDIT REASON) ================= */}
      {subActionTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleExecuteSubscriptionAction}
            className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-neutral-900 capitalize">
                  {subActionTarget.action.replace('_', ' ')}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {subActionTarget.userName} ({subActionTarget.userEmail || subActionTarget.userId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubActionTarget(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(subActionTarget.action === 'change_plan' || subActionTarget.action === 'grant_free') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Target Plan
                  </label>
                  <select
                    value={subActionPlan}
                    onChange={(e) => setSubActionPlan(e.target.value as SubscriptionPlanId)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white"
                  >
                    <option value="free">Free</option>
                    <option value="pro">Pro</option>
                    <option value="business">Business</option>
                  </select>
                </div>
                {subActionTarget.action === 'change_plan' ? (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Billing Cycle
                    </label>
                    <select
                      value={subActionCycle}
                      onChange={(e) => setSubActionCycle(e.target.value as BillingCycle)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="annual">Annual</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Access Days
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={subActionDays}
                      onChange={(e) => setSubActionDays(Number(e.target.value) || 30)}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                    />
                  </div>
                )}
              </div>
            )}

            {subActionTarget.action === 'extend' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Extend Period By (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={subActionDays}
                  onChange={(e) => setSubActionDays(Number(e.target.value) || 30)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
            )}

            {subActionTarget.action === 'override_limit' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Monthly Invoice Limit (-1 for unlimited, leave blank to clear override)
                </label>
                <input
                  type="text"
                  value={subActionLimit}
                  onChange={(e) => setSubActionLimit(e.target.value)}
                  placeholder="e.g. 100 or -1"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Audit Reason (Required) *
              </label>
              <textarea
                rows={3}
                required
                value={subActionReason}
                onChange={(e) => setSubActionReason(e.target.value)}
                placeholder="Explain why this override/action is being applied…"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubActionTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={subActionSaving}
                className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {subActionSaving ? 'Applying…' : 'Confirm & Log Action'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: GRANT / OVERRIDE NEW USER ================= */}
      {manualOverrideOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">Grant Access or Override User</h3>
              <button
                type="button"
                onClick={() => setManualOverrideOpen(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  User ID (Firebase UID or email identifier) *
                </label>
                <input
                  type="text"
                  value={manualUserId}
                  onChange={(e) => setManualUserId(e.target.value)}
                  placeholder="Firebase UID"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  User Email
                </label>
                <input
                  type="email"
                  value={manualUserEmail}
                  onChange={(e) => setManualUserEmail(e.target.value)}
                  placeholder="customer@example.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  User Name
                </label>
                <input
                  type="text"
                  value={manualUserName}
                  onChange={(e) => setManualUserName(e.target.value)}
                  placeholder="Customer Name"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualOverrideOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!manualUserId.trim()}
                onClick={() => {
                  setSubActionTarget({
                    userId: manualUserId.trim(),
                    userEmail: manualUserEmail.trim(),
                    userName: manualUserName.trim() || 'User',
                    currentPlan: 'free',
                    action: 'grant_free',
                  });
                  setSubActionPlan('pro');
                  setSubActionDays(30);
                  setManualOverrideOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#FF5238] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Continue to Grant
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: REFUND NOTE ================= */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRefundNote}
            className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-neutral-900">Transaction Refund & Notes</h3>
                <p className="text-xs font-mono text-neutral-500">{refundTarget.paymentId}</p>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Status</label>
                <select
                  value={refundStatus}
                  onChange={(e) => setRefundStatus(e.target.value as TransactionStatus)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white"
                >
                  <option value="captured">Captured</option>
                  <option value="partially_refunded">Partially Refunded</option>
                  <option value="refunded">Refunded</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Refunded Amount
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Refund Note / Reference
              </label>
              <textarea
                rows={3}
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                placeholder="Razorpay refund ID, customer request details…"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold cursor-pointer"
              >
                Save Refund Note
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: RECEIPT PREVIEW ================= */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF5238]">
                  Tax Payment Receipt
                </p>
                <h3 className="text-base font-extrabold font-mono text-neutral-900">
                  {activeReceipt.receiptNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-neutral-50 border border-neutral-200 rounded-xl p-4">
              <div>
                <p className="text-[10px] font-bold uppercase text-neutral-500">Seller</p>
                <p className="font-bold text-neutral-900 mt-0.5">{activeReceipt.sellerName}</p>
                <p className="text-neutral-600">{activeReceipt.sellerLocation}</p>
                <p className="text-neutral-600">{activeReceipt.sellerEmail}</p>
                {activeReceipt.sellerGstin && (
                  <p className="font-mono text-neutral-700 mt-0.5">
                    GSTIN: {activeReceipt.sellerGstin}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-neutral-500">Billed To</p>
                <p className="font-bold text-neutral-900 mt-0.5">{activeReceipt.userName}</p>
                <p className="text-neutral-600">{activeReceipt.userEmail}</p>
                <p className="text-neutral-500 mt-1">
                  Date: {formatDateShort(activeReceipt.issuedAt)}
                </p>
                <p className="font-mono text-[11px] text-neutral-500">
                  Pay ID: {activeReceipt.paymentId}
                </p>
              </div>
            </div>

            <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 text-xs">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-neutral-600">
                  {activeReceipt.planName} ({activeReceipt.billingCycle})
                </span>
                <span className="font-mono font-semibold">
                  {activeReceipt.currency === 'USD' ? '$' : '₹'}
                  {activeReceipt.subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              {activeReceipt.discount > 0 && (
                <div className="flex justify-between px-4 py-2.5 text-emerald-700">
                  <span>
                    Discount {activeReceipt.couponCode ? `(${activeReceipt.couponCode})` : ''}
                  </span>
                  <span className="font-mono">
                    -{activeReceipt.currency === 'USD' ? '$' : '₹'}
                    {activeReceipt.discount.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-neutral-600">Taxable Value</span>
                <span className="font-mono">
                  {activeReceipt.currency === 'USD' ? '$' : '₹'}
                  {activeReceipt.taxableAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-neutral-600">GST ({activeReceipt.gstRate}%)</span>
                <span className="font-mono">
                  {activeReceipt.currency === 'USD' ? '$' : '₹'}
                  {activeReceipt.gstAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3 font-bold text-sm bg-neutral-50">
                <span>Total Paid</span>
                <span className="font-mono">
                  {activeReceipt.currency === 'USD' ? '$' : '₹'}
                  {activeReceipt.total.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span
                className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeClass(
                  activeReceipt.emailStatus
                )}`}
              >
                Email: {activeReceipt.emailStatus.replace('_', ' ')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => handleResendReceipt(activeReceipt.transactionId)}
                  className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Resend Email
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE / EDIT COUPON ================= */}
      {editingCoupon && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCoupon}
            className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">
                {editingCoupon.id ? 'Edit Coupon' : 'Create Coupon'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCoupon(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Code *</label>
                <input
                  type="text"
                  required
                  value={editingCoupon.code || ''}
                  onChange={(e) =>
                    setEditingCoupon((c) => (c ? { ...c, code: e.target.value.toUpperCase() } : c))
                  }
                  placeholder="LAUNCH20"
                  className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg border border-neutral-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Discount Type
                </label>
                <select
                  value={editingCoupon.discountType || 'percent'}
                  onChange={(e) =>
                    setEditingCoupon((c) =>
                      c ? { ...c, discountType: e.target.value as 'percent' | 'flat' } : c
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Discount Value
                </label>
                <input
                  type="number"
                  min={1}
                  value={editingCoupon.discountValue ?? 10}
                  onChange={(e) =>
                    setEditingCoupon((c) =>
                      c ? { ...c, discountValue: Number(e.target.value) || 0 } : c
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={editingCoupon.expiresAt ? editingCoupon.expiresAt.slice(0, 10) : ''}
                  onChange={(e) =>
                    setEditingCoupon((c) =>
                      c
                        ? {
                            ...c,
                            expiresAt: e.target.value
                              ? new Date(`${e.target.value}T23:59:59Z`).toISOString()
                              : undefined,
                          }
                        : c
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Max Redemptions (-1 unlimited)
                </label>
                <input
                  type="number"
                  min={-1}
                  value={editingCoupon.maxRedemptions ?? 100}
                  onChange={(e) =>
                    setEditingCoupon((c) =>
                      c ? { ...c, maxRedemptions: Number(e.target.value) } : c
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Per-User Limit
                </label>
                <input
                  type="number"
                  min={1}
                  value={editingCoupon.perUserLimit ?? 1}
                  onChange={(e) =>
                    setEditingCoupon((c) =>
                      c ? { ...c, perUserLimit: Math.max(1, Number(e.target.value) || 1) } : c
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Description</label>
              <input
                type="text"
                value={editingCoupon.description || ''}
                onChange={(e) =>
                  setEditingCoupon((c) => (c ? { ...c, description: e.target.value } : c))
                }
                placeholder="Internal or customer-facing note"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs">
                {(['pro', 'business'] as const).map((pid) => {
                  const checked = (editingCoupon.applicablePlans || ['pro', 'business']).includes(
                    pid
                  );
                  return (
                    <label key={pid} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const current = new Set(
                            editingCoupon.applicablePlans || ['pro', 'business']
                          );
                          if (e.target.checked) current.add(pid);
                          else current.delete(pid);
                          setEditingCoupon((c) =>
                            c ? { ...c, applicablePlans: Array.from(current) } : c
                          );
                        }}
                        className="accent-[#FF5238]"
                      />
                      <span className="uppercase font-semibold">{pid}</span>
                    </label>
                  );
                })}
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingCoupon.active ?? true}
                  onChange={(e) =>
                    setEditingCoupon((c) => (c ? { ...c, active: e.target.checked } : c))
                  }
                  className="accent-[#FF5238]"
                />
                Active
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCoupon(null)}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold cursor-pointer"
              >
                Save Coupon
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: COUPON REDEMPTIONS LIST ================= */}
      {viewingCouponRedemptions && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-neutral-900 font-mono">
                  {viewingCouponRedemptions.code} Redemptions
                </h3>
                <p className="text-xs text-neutral-500">
                  {viewingCouponRedemptions.redeemedCount} total redemptions recorded
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingCouponRedemptions(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {viewingCouponRedemptions.redemptions.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">
                No users have redeemed this coupon yet.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 text-xs">
                {viewingCouponRedemptions.redemptions.map((r, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-neutral-900">{r.userEmail || r.userId}</p>
                      <p className="text-[11px] text-neutral-500">
                        {r.planId.toUpperCase()} · {formatDateShort(r.redeemedAt)}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-emerald-700">
                      -₹{r.discountAmount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: CREATE / EDIT LAUNCH OFFER ================= */}
      {editingOffer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOffer}
            className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">
                {editingOffer.id ? 'Edit Launch Offer' : 'New Launch Offer'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOffer(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={editingOffer.title || ''}
                  onChange={(e) =>
                    setEditingOffer((o) => (o ? { ...o, title: e.target.value } : o))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Badge Text
                  </label>
                  <input
                    type="text"
                    value={editingOffer.badgeText || ''}
                    onChange={(e) =>
                      setEditingOffer((o) => (o ? { ...o, badgeText: e.target.value } : o))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Total Slots (Qty)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editingOffer.totalQuantity ?? 100}
                    onChange={(e) =>
                      setEditingOffer((o) =>
                        o ? { ...o, totalQuantity: Math.max(1, Number(e.target.value) || 1) } : o
                      )
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={editingOffer.discountType || 'percent'}
                    onChange={(e) =>
                      setEditingOffer((o) =>
                        o ? { ...o, discountType: e.target.value as 'percent' | 'flat' } : o
                      )
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="flat">Flat Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Discount Value
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editingOffer.discountValue ?? 20}
                    onChange={(e) =>
                      setEditingOffer((o) =>
                        o ? { ...o, discountValue: Number(e.target.value) || 0 } : o
                      )
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Subtitle</label>
                <input
                  type="text"
                  value={editingOffer.subtitle || ''}
                  onChange={(e) =>
                    setEditingOffer((o) => (o ? { ...o, subtitle: e.target.value } : o))
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-3 text-xs">
                  {(['pro', 'business'] as const).map((pid) => {
                    const checked = (editingOffer.applicablePlans || ['pro', 'business']).includes(
                      pid
                    );
                    return (
                      <label key={pid} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const current = new Set(
                              editingOffer.applicablePlans || ['pro', 'business']
                            );
                            if (e.target.checked) current.add(pid);
                            else current.delete(pid);
                            setEditingOffer((o) =>
                              o ? { ...o, applicablePlans: Array.from(current) } : o
                            );
                          }}
                          className="accent-[#FF5238]"
                        />
                        <span className="uppercase font-semibold">{pid}</span>
                      </label>
                    );
                  })}
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingOffer.active ?? true}
                    onChange={(e) =>
                      setEditingOffer((o) => (o ? { ...o, active: e.target.checked } : o))
                    }
                    className="accent-[#FF5238]"
                  />
                  Active
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingOffer(null)}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FF5238] text-white text-xs font-bold cursor-pointer"
              >
                Save Launch Offer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

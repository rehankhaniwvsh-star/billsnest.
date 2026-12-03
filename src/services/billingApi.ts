import { auth } from '../lib/firebase';
import { formatServerErrorMessage } from '../utils/formatError';
import type { BillingCycle, PlanCurrency, SubscriptionPlanId } from '../types';
import type {
  AdminAlertsPayload,
  AdminBillingOverview,
  BillingSettings,
  CheckoutPricingPreview,
  CouponRecord,
  EffectiveEntitlements,
  LaunchOfferRecord,
  PaymentMode,
  PlanRecord,
  ReceiptRecord,
  RevenueAnalyticsData,
  SupportTicketRecord,
  TransactionRecord,
  TransactionStatus,
} from '../types/billing';

const GUEST_SESSION_KEY = 'invobill_guest_session_v1';
const LEGACY_ADMIN_TOKEN_KEY = 'invobill_admin_token_v1';

// Keep custom admin PIN session token in JS memory only (never in localStorage)
let inMemoryAdminPinToken: string | null = null;

export function getOrCreateGuestSessionId(): string {
  if (typeof window === 'undefined') return 'ssr-guest';
  try {
    let existing = localStorage.getItem(GUEST_SESSION_KEY);
    if (!existing) {
      existing = `gs_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(GUEST_SESSION_KEY, existing);
    }
    return existing;
  } catch {
    return 'fallback-guest';
  }
}

export function setStoredAdminPinToken(token: string | null): void {
  inMemoryAdminPinToken = token && token.trim() ? token.trim() : null;
  if (typeof window !== 'undefined') {
    try {
      // Remove any legacy stored admin token so stale tokens never linger
      localStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

export function getStoredAdminPinToken(): string | null {
  return inMemoryAdminPinToken;
}

async function buildHeaders(includeAdminToken = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-guest-session': getOrCreateGuestSessionId(),
  };

  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        // Use X-Firebase-Auth instead of Authorization: Bearer so Cloud Run / IAP proxies
        // never intercept and reject Firebase JWTs with an HTML HTTP 403 before reaching Express.
        headers['x-firebase-auth'] = idToken;
      }
    } catch {
      // fallback without Firebase token
    }
  }

  if (includeAdminToken) {
    const pinToken = getStoredAdminPinToken();
    if (pinToken) {
      headers['x-admin-token'] = pinToken;
    }
  }

  return headers;
}

export async function buildAdminAuthHeaders(): Promise<Record<string, string>> {
  return buildHeaders(true);
}

async function requestJson<T>(
  url: string,
  options: { method?: string; body?: unknown; admin?: boolean } = {}
): Promise<T> {
  const headers = await buildHeaders(Boolean(options.admin));
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    const isHtml = text.trim().startsWith('<') || text.toLowerCase().includes('<!doctype');
    const msg = isHtml || res.status === 404
      ? 'API endpoint not found or server is offline. Please restart the dev server or try again.'
      : `Unexpected response from server (HTTP ${res.status})`;
    const parseErr = new Error(msg) as Error & { status?: number; code?: string };
    parseErr.status = res.status;
    parseErr.code = `HTTP_${res.status}`;
    throw parseErr;
  }

  if (!res.ok || data.success === false) {
    const err = new Error(
      formatServerErrorMessage(data.error, `Request failed (HTTP ${res.status})`)
    ) as Error & {
      status?: number;
      code?: string;
      payload?: any;
    };
    err.status = res.status;
    err.code = data.code;
    err.payload = data;
    throw err;
  }

  return data as T;
}

export const billingApi = {
  async fetchPublicPlans(): Promise<{
    plans: PlanRecord[];
    activeLaunchOffer: LaunchOfferRecord | null;
    gst: { rate: number; pricesInclusiveOfGst: boolean };
  }> {
    return requestJson('/api/plans');
  },

  async fetchMyBilling(): Promise<{
    isGuest: boolean;
    entitlements: EffectiveEntitlements;
    receipts: ReceiptRecord[];
  }> {
    return requestJson('/api/billing/me');
  },

  async authorizeExport(): Promise<{
    allowed: boolean;
    warning: string | null;
    entitlements: EffectiveEntitlements;
  }> {
    return requestJson('/api/billing/authorize-export', { method: 'POST' });
  },

  async startProTrial(): Promise<{
    message: string;
    entitlements: EffectiveEntitlements;
  }> {
    return requestJson('/api/billing/start-trial', { method: 'POST' });
  },

  async validateCoupon(input: {
    planId: SubscriptionPlanId;
    billingCycle: BillingCycle;
    currency: PlanCurrency;
    couponCode?: string;
    applyLaunchOffer?: boolean;
  }): Promise<{ pricing: CheckoutPricingPreview }> {
    return requestJson('/api/billing/validate-coupon', {
      method: 'POST',
      body: input,
    });
  },

  async createCheckout(input: {
    planId: SubscriptionPlanId;
    billingCycle: BillingCycle;
    currency: PlanCurrency;
    paymentMode: PaymentMode;
    couponCode?: string;
    applyLaunchOffer?: boolean;
    customerName?: string;
    customerEmail?: string;
  }): Promise<{
    mode: PaymentMode;
    order_id?: string;
    subscription_id?: string;
    amount: number;
    currency: PlanCurrency;
    key_id: string;
    pricing: CheckoutPricingPreview;
  }> {
    return requestJson('/api/billing/create-checkout', {
      method: 'POST',
      body: input,
    });
  },

  async verifyCheckout(input: {
    paymentMode: PaymentMode;
    razorpay_payment_id: string;
    razorpay_order_id?: string;
    razorpay_subscription_id?: string;
    razorpay_signature: string;
    planId: SubscriptionPlanId;
    billingCycle: BillingCycle;
    currency: PlanCurrency;
    couponCode?: string;
    launchOfferId?: string;
    customerName?: string;
    customerEmail?: string;
  }): Promise<{
    verified: boolean;
    transaction: TransactionRecord;
    receipt: ReceiptRecord;
    entitlements: EffectiveEntitlements;
  }> {
    return requestJson('/api/billing/verify-checkout', {
      method: 'POST',
      body: input,
    });
  },

  // ---------------- ADMIN APIs ----------------
  async fetchAdminOverview(
    range: '7d' | '30d' | '90d' | '12m' | 'all' = '30d'
  ): Promise<AdminBillingOverview> {
    return requestJson(`/api/admin/billing/overview?range=${range}`, { admin: true });
  },

  async fetchAdminAnalytics(
    range: '7d' | '30d' | '90d' | '12m' | 'all'
  ): Promise<{ analytics: RevenueAnalyticsData }> {
    return requestJson(`/api/admin/billing/analytics?range=${range}`, { admin: true });
  },

  async updatePlan(
    planId: SubscriptionPlanId,
    updates: Partial<PlanRecord> & { reason?: string }
  ): Promise<{ plan: PlanRecord; plans: PlanRecord[] }> {
    return requestJson(`/api/admin/billing/plans/${planId}`, {
      method: 'PUT',
      body: updates,
      admin: true,
    });
  },

  async performSubscriptionAction(
    userId: string,
    payload: {
      action:
        | 'cancel'
        | 'change_plan'
        | 'extend'
        | 'grant_free'
        | 'override_limit'
        | 'reset_usage';
      reason: string;
      planId?: SubscriptionPlanId;
      billingCycle?: BillingCycle;
      extendDays?: number;
      overrideMonthlyLimit?: number | null;
      userEmail?: string;
      userName?: string;
    }
  ): Promise<{ success: boolean }> {
    return requestJson(`/api/admin/billing/subscriptions/${encodeURIComponent(userId)}/action`, {
      method: 'POST',
      body: payload,
      admin: true,
    });
  },

  async updateTransactionRefundNote(
    txId: string,
    payload: { refundNote: string; status?: TransactionStatus; refundedAmount?: number }
  ): Promise<{ transaction: TransactionRecord }> {
    return requestJson(`/api/admin/billing/transactions/${encodeURIComponent(txId)}/refund-note`, {
      method: 'PATCH',
      body: payload,
      admin: true,
    });
  },

  async resendTransactionReceipt(txId: string): Promise<{ receipt: ReceiptRecord }> {
    return requestJson(`/api/admin/billing/transactions/${encodeURIComponent(txId)}/resend-receipt`, {
      method: 'POST',
      admin: true,
    });
  },

  async downloadTransactionsCsv(): Promise<void> {
    const headers = await buildHeaders(true);
    const res = await fetch('/api/admin/billing/transactions/export.csv', { headers });
    if (!res.ok) throw new Error('Failed to export transactions CSV.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `navobill-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  async saveCoupon(
    coupon: Partial<CouponRecord> & { code: string }
  ): Promise<{ coupon: CouponRecord; coupons: CouponRecord[] }> {
    const isEdit = Boolean(coupon.id);
    return requestJson(
      isEdit ? `/api/admin/billing/coupons/${encodeURIComponent(coupon.id!)}` : '/api/admin/billing/coupons',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: coupon,
        admin: true,
      }
    );
  },

  async deleteCoupon(id: string): Promise<{ coupons: CouponRecord[] }> {
    return requestJson(`/api/admin/billing/coupons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      admin: true,
    });
  },

  async saveLaunchOffer(
    offer: Partial<LaunchOfferRecord> & { title: string }
  ): Promise<{ offer: LaunchOfferRecord; launchOffers: LaunchOfferRecord[] }> {
    const isEdit = Boolean(offer.id);
    return requestJson(
      isEdit
        ? `/api/admin/billing/launch-offers/${encodeURIComponent(offer.id!)}`
        : '/api/admin/billing/launch-offers',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: offer,
        admin: true,
      }
    );
  },

  async deleteLaunchOffer(id: string): Promise<{ launchOffers: LaunchOfferRecord[] }> {
    return requestJson(`/api/admin/billing/launch-offers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      admin: true,
    });
  },

  async updateBillingSettings(settings: Partial<BillingSettings>): Promise<{ settings: BillingSettings }> {
    return requestJson('/api/admin/billing/settings', {
      method: 'PUT',
      body: settings,
      admin: true,
    });
  },

  async fetchAdminAlerts(): Promise<{ alertsPayload: AdminAlertsPayload }> {
    return requestJson('/api/admin/billing/alerts', { admin: true });
  },

  async acknowledgeAlert(alertId: string): Promise<{ alertsPayload: AdminAlertsPayload }> {
    return requestJson(`/api/admin/billing/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
      method: 'POST',
      admin: true,
    });
  },

  async restoreDismissedAlerts(): Promise<{ alertsPayload: AdminAlertsPayload }> {
    return requestJson('/api/admin/billing/alerts/restore', {
      method: 'POST',
      admin: true,
    });
  },

  async createSupportTicket(input: {
    subject: string;
    customerEmail: string;
    customerName?: string;
    planId?: SubscriptionPlanId;
    priority?: 'critical' | 'high' | 'normal';
    category?: 'billing' | 'payment' | 'outage' | 'account';
    summary: string;
  }): Promise<{ ticket: SupportTicketRecord; alertsPayload: AdminAlertsPayload }> {
    return requestJson('/api/admin/billing/tickets', {
      method: 'POST',
      body: input,
      admin: true,
    });
  },

  async updateSupportTicket(
    ticketId: string,
    updates: {
      status?: 'open' | 'investigating' | 'resolved';
      priority?: 'critical' | 'high' | 'normal';
      resolutionNote?: string;
    }
  ): Promise<{ ticket: SupportTicketRecord; alertsPayload: AdminAlertsPayload }> {
    return requestJson(`/api/admin/billing/tickets/${encodeURIComponent(ticketId)}`, {
      method: 'PATCH',
      body: updates,
      admin: true,
    });
  },
};

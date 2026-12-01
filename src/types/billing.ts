import type { BillingCycle, PlanCurrency, SubscriptionPlanId } from '../types';

export type PaymentMode = 'subscription' | 'one_time';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'cancelled' | 'expired';

export type GstInvoiceLevel = 'basic' | 'full';
export type RecurringLevel = 'none' | 'basic' | 'advanced';
export type SharingMode = 'manual' | 'one_click';
export type ReportsLevel = 'none' | 'basic_csv' | 'full_csv_excel';
export type SupportLevel = 'faq_community' | 'email' | 'priority';
export type TemplateAccessLevel = 'basic_3' | 'all' | 'all_custom_branding';

export interface PlanLimits {
  maxInvoicesPerMonth: number; // -1 = unlimited
  maxSavedClientsAndItems: number; // -1 = unlimited
  cloudHistoryDays: number; // -1 = unlimited
  maxBusinesses: number;
  maxTeamUsers: number;
  templateAccess: TemplateAccessLevel;
}

export interface PlanFeatures {
  watermark: boolean;
  watermarkText: string;
  logo: boolean;
  signature: boolean;
  customColors: boolean;
  customBranding: boolean;
  gstInvoice: GstInvoiceLevel;
  upiQr: boolean;
  paymentLinks: boolean;
  recurringInvoices: RecurringLevel;
  reminders: RecurringLevel;
  whatsappEmailSharing: SharingMode;
  reportsAndExport: ReportsLevel;
  support: SupportLevel;
}

export interface PlanRecord {
  id: SubscriptionPlanId;
  name: string;
  audience: string;
  badge?: string;
  ctaLabel: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  trialDays: number;
  active: boolean;
  sortOrder: number;
  limits: PlanLimits;
  features: PlanFeatures;
  highlights: string[];
  updatedAt: string;
}

export interface EffectiveEntitlements {
  effectivePlanId: SubscriptionPlanId;
  planName: string;
  subscriptionStatus: SubscriptionStatus;
  billingCycle: BillingCycle;
  paymentMode: PaymentMode;
  currentPeriodEnd?: string;
  trialUsed: boolean;
  trialEligible: boolean;
  trialDays: number;
  trialEndsAt?: string;
  isOverridden: boolean;
  overrideReason?: string;
  maxInvoicesPerMonth: number; // -1 = unlimited
  invoicesUsedThisMonth: number;
  usagePercent: number;
  warning80: boolean;
  blocked: boolean;
  limits: PlanLimits;
  features: PlanFeatures;
}

export interface LaunchOfferRecord {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  applicablePlans: SubscriptionPlanId[];
  totalQuantity: number;
  redeemedCount: number;
  expiresAt?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRedemption {
  userId: string;
  userEmail: string;
  planId: SubscriptionPlanId;
  transactionId: string;
  discountAmount: number;
  redeemedAt: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  applicablePlans: SubscriptionPlanId[];
  expiresAt?: string;
  maxRedemptions: number;
  perUserLimit: number;
  redeemedCount: number;
  active: boolean;
  redemptions: CouponRedemption[];
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  transactionId: string;
  paymentId: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: SubscriptionPlanId;
  planName: string;
  billingCycle: BillingCycle;
  currency: PlanCurrency;
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  couponCode?: string;
  issuedAt: string;
  emailStatus: 'sent' | 'logged_local' | 'failed';
  emailError?: string;
  sellerName: string;
  sellerEmail: string;
  sellerLocation: string;
  sellerGstin?: string;
}

export interface AdminSubscriptionRow {
  userId: string;
  userEmail: string;
  userName: string;
  planId: SubscriptionPlanId;
  effectivePlanId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  paymentMode: PaymentMode;
  currency: PlanCurrency;
  status: SubscriptionStatus;
  razorpaySubscriptionId?: string;
  amountInr: number;
  currentPeriodStart: string;
  currentPeriodEnd?: string;
  trialUsed: boolean;
  trialEndsAt?: string;
  overridePlanId?: SubscriptionPlanId | null;
  overrideMonthlyLimit?: number | null;
  overrideReason?: string;
  overrideExpiresAt?: string;
  invoicesUsedThisMonth: number;
  effectiveMonthlyLimit: number;
  usagePercent: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export type TransactionStatus = 'captured' | 'failed' | 'refunded' | 'partially_refunded';

export interface TransactionRecord {
  id: string;
  paymentId: string;
  orderId?: string;
  subscriptionId?: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  paymentMode: PaymentMode;
  currency: PlanCurrency;
  isRenewal: boolean;
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  totalInrEquivalent: number;
  couponCode?: string;
  launchOfferId?: string;
  status: TransactionStatus;
  receiptNumber: string;
  receiptId: string;
  receiptEmailedAt?: string;
  receiptEmailStatus: 'sent' | 'logged_local' | 'failed';
  refundNote?: string;
  refundedAmount?: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  action: string;
  targetUserId?: string;
  targetUserEmail?: string;
  targetEntityId?: string;
  reason: string;
  before?: unknown;
  after?: unknown;
  createdAt: string;
}

export interface BillingSettings {
  gstRate: number;
  pricesInclusiveOfGst: boolean;
  receiptPrefix: string;
  sellerName: string;
  sellerEmail: string;
  sellerLocation: string;
  sellerGstin: string;
  usdToInrRate: number;
}

export interface UsageReportRow {
  userId: string;
  userEmail: string;
  userName: string;
  isGuest: boolean;
  planId: SubscriptionPlanId;
  planName: string;
  month: string;
  used: number;
  limit: number;
  usagePercent: number;
  severity: 'blocked' | 'warning' | 'normal';
  lastGeneratedAt?: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface RevenueAnalyticsData {
  range: '7d' | '30d' | '90d' | '12m' | 'all';
  kpis: {
    mrrInr: number;
    arrInr: number;
    newRevenueInr: number;
    renewingRevenueInr: number;
    churnRatePercent: number;
    arpuInr: number;
    trialToPaidPercent: number;
    totalTrials: number;
    convertedTrials: number;
    couponDiscountImpactInr: number;
    totalGstCollectedInr: number;
    activePaidSubscribers: number;
    totalRegisteredAccounts: number;
  };
  revenueByPlan: Array<{ planId: SubscriptionPlanId; name: string; revenueInr: number }>;
  series: Array<{ label: string; newRev: number; renewRev: number; total: number }>;
}

export type AlertCategory = 'system_health' | 'payment_failure' | 'support_ticket';
export type AlertSeverity = 'critical' | 'high' | 'warning';

export interface PaymentFailureRecord {
  id: string;
  source: 'checkout_signature' | 'webhook_signature' | 'webhook_payment_failed' | 'checkout_config';
  paymentId?: string;
  orderId?: string;
  subscriptionId?: string;
  userEmail?: string;
  userName?: string;
  planId?: SubscriptionPlanId;
  reason: string;
  createdAt: string;
}

export type SupportTicketPriority = 'critical' | 'high' | 'normal';
export type SupportTicketStatus = 'open' | 'investigating' | 'resolved';
export type SupportTicketCategory = 'billing' | 'payment' | 'outage' | 'account';

export interface SupportTicketRecord {
  id: string;
  ticketNumber: string;
  subject: string;
  customerEmail: string;
  customerName: string;
  planId: SubscriptionPlanId;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  category: SupportTicketCategory;
  summary: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface SystemHealthSnapshot {
  status: 'healthy' | 'degraded' | 'critical';
  uptimeSeconds: number;
  memoryHeapUsedMb: number;
  memoryHeapTotalMb: number;
  memoryRssMb: number;
  heapUsagePercent: number;
  razorpayConfigured: boolean;
  webhookSecretConfigured: boolean;
  receiptEmailConfigured: boolean;
  totalRequestsChecked: number;
  totalThrottled: number;
  throttleRatePercent: number;
  throttledAuthEvents: number;
  pastDueSubscriptions: number;
  blockedQuotaUsers: number;
  failedReceiptEmails: number;
  checkedAt: string;
}

export interface HighPriorityAlert {
  id: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  description: string;
  metricValue?: string;
  sourceRef?: string;
  customerEmail?: string;
  targetTab?: 'revenue' | 'plans' | 'subscriptions' | 'transactions' | 'coupons' | 'usage' | 'audit';
  ticketId?: string;
  ticketStatus?: SupportTicketStatus;
  canAcknowledge: boolean;
  createdAt: string;
}

export interface AdminAlertsPayload {
  alerts: HighPriorityAlert[];
  dismissedCount: number;
  systemHealth: SystemHealthSnapshot;
  supportTickets: SupportTicketRecord[];
  paymentFailures: PaymentFailureRecord[];
  summary: {
    totalActive: number;
    criticalCount: number;
    highCount: number;
    warningCount: number;
    systemHealthCount: number;
    paymentFailureCount: number;
    supportTicketCount: number;
  };
}

export interface AdminBillingOverview {
  plans: PlanRecord[];
  subscriptions: AdminSubscriptionRow[];
  transactions: TransactionRecord[];
  coupons: CouponRecord[];
  launchOffers: LaunchOfferRecord[];
  receipts: ReceiptRecord[];
  auditLogs: AuditLogRecord[];
  settings: BillingSettings;
  usageReport: UsageReportRow[];
  analytics: RevenueAnalyticsData;
  alertsPayload: AdminAlertsPayload;
}

export interface CheckoutPricingPreview {
  baseAmount: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  finalTotal: number;
  appliedCoupon: { id: string; code: string; discountType: 'percent' | 'flat'; discountValue: number } | null;
  appliedLaunchOffer: { id: string; title: string; remaining: number } | null;
  discountLabel: string | null;
}

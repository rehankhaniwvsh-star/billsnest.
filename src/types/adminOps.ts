import type { BillingCycle, SubscriptionPlanId } from '../types';

export type AdminRole = 'super_admin' | 'admin' | 'editor' | 'support';

export type AdminResource =
  | 'dashboard'
  | 'analytics'
  | 'subscribers'
  | 'users'
  | 'invoices'
  | 'newsletter'
  | 'inbox'
  | 'templates'
  | 'seo'
  | 'notifications'
  | 'flags'
  | 'team'
  | 'billing';

export type AnalyticsEventName =
  | 'page_view'
  | 'session_start'
  | 'heartbeat'
  | 'invoice_started'
  | 'invoice_generated'
  | 'pdf_downloaded'
  | 'template_changed'
  | 'cta_clicked'
  | 'signup_clicked'
  | 'pricing_viewed'
  | 'checkout_started'
  | 'subscribed';

export interface AnalyticsEventRecord {
  id: string;
  sessionId: string;
  visitorId: string;
  eventName: AnalyticsEventName | string;
  path: string;
  referrer: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  device: 'desktop' | 'mobile' | 'tablet';
  browser: string;
  os: string;
  screenSize: string;
  country: string;
  city: string;
  language: string;
  ipHash: string;
  timeOnPageSec: number;
  metadata?: Record<string, string | number | boolean>;
  timestamp: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface DailyMetricsCounter {
  date: string; // YYYY-MM-DD
  visitors: number;
  uniqueVisitorIds: string[];
  uniqueVisitors: number;
  pageViews: number;
  sessions: number;
  sessionIds: string[];
  signups: number;
  invoicesGenerated: number;
  pdfsDownloaded: number;
  newRevenueInr: number;
  renewingRevenueInr: number;
  failedPayments: number;
  updatedAt: string;
  isDemo?: boolean;
}

export interface MonthlyMetricsCounter {
  month: string; // YYYY-MM
  mrrInr: number;
  arrInr: number;
  activePaidSubscribers: number;
  churnedCount: number;
  trialStarted: number;
  trialConverted: number;
  couponDiscountInr: number;
  newRevenueInr: number;
  renewingRevenueInr: number;
  visitors: number;
  pageViews: number;
  invoicesGenerated: number;
  updatedAt: string;
  isDemo?: boolean;
}

export interface OnlineSessionRecord {
  sessionId: string;
  visitorId: string;
  path: string;
  country: string;
  city: string;
  device: 'desktop' | 'mobile' | 'tablet';
  browser: string;
  os: string;
  lastHeartbeatAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export type LiveNotificationType =
  | 'signup'
  | 'paid_subscriber'
  | 'failed_payment'
  | 'cancelled_subscription'
  | 'contact_message'
  | 'usage_limit';

export interface AdminLiveNotification {
  id: string;
  type: LiveNotificationType;
  title: string;
  description: string;
  targetTab: string;
  createdAt: string;
  read: boolean;
  isTest?: boolean;
  isDemo?: boolean;
}

export interface AdminOpsSettings {
  id: 'ops_settings';
  demoModeEnabled: boolean;
  soundNotificationsEnabled: boolean;
  updatedAt: string;
}

export type ManagedSubscriberStatus = 'trial' | 'active' | 'past_due' | 'cancelled' | 'expired';

export interface SubscriberPaymentEntry {
  id: string;
  paymentId: string;
  receiptNumber: string;
  date: string;
  amount: number;
  currency: 'INR' | 'USD';
  status: 'captured' | 'failed' | 'refunded';
  paymentMethod: string;
  couponUsed?: string;
}

export interface ManagedSubscriberRecord {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  status: ManagedSubscriberStatus;
  startDate: string;
  renewalDate: string;
  amountPaid: number;
  currency: 'INR' | 'USD';
  couponUsed: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  paymentMethod: string;
  convertedFromTrial: boolean;
  paymentHistory: SubscriberPaymentEntry[];
  updatedAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface UserLoginEntry {
  id: string;
  timestamp: string;
  ipHash: string;
  device: string;
  country: string;
  method: string;
}

export interface ManagedUserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  signupDate: string;
  planId: SubscriptionPlanId;
  invoicesThisMonth: number;
  monthlyLimit: number; // -1 = unlimited
  lastLoginAt: string;
  country: string;
  city?: string;
  status: 'active' | 'suspended' | 'banned';
  role: 'user' | AdminRole;
  loginHistory: UserLoginEntry[];
  passwordResetSentAt?: string;
  updatedAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface ManagedInvoiceItem {
  description: string;
  quantity: number;
  rate: number;
}

export interface ManagedInvoiceRecord {
  id: string;
  invoiceNumber: string;
  clientName: string;
  clientEmail: string;
  businessName: string;
  userName: string;
  userEmail: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  taxRate: number;
  currency: string;
  status: 'Draft' | 'Sent' | 'Paid' | 'Overdue';
  templateStyle: string;
  items: ManagedInvoiceItem[];
  createdAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  name?: string;
  subscribedAt: string;
  sourcePage: string;
  status: 'subscribed' | 'unsubscribed';
  tags: string[];
  updatedAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface SupportReplyEntry {
  id: string;
  senderEmail: string;
  body: string;
  sentAt: string;
  deliveryStatus: 'sent' | 'logged_local';
}

export interface SupportInboxMessage {
  id: string;
  ticketNumber: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  priority: 'critical' | 'high' | 'normal';
  tags: string[];
  internalNotes: string;
  replies: SupportReplyEntry[];
  sourcePage?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
  isTest?: boolean;
}

export interface ManagedTemplateRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  tier: 'free' | 'pro';
  enabled: boolean;
  isDefault: boolean;
  sortOrder: number;
  accentColor: string;
  previewImageUrl: string;
  updatedAt: string;
}

export interface SeoPageRecord {
  id: string;
  path: string;
  title: string;
  metaDescription: string;
  ogImage: string;
  canonicalUrl: string;
  jsonLd: string;
  updatedAt: string;
}

export interface SeoRedirectRule {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  active: boolean;
  createdAt: string;
}

export interface SeoGlobalConfig {
  id: 'seo_global';
  robotsTxt: string;
  redirects: SeoRedirectRule[];
  lastSitemapGeneratedAt: string;
  sitemapUrlCount: number;
  updatedAt: string;
}

export interface AnnouncementBannerConfig {
  enabled: boolean;
  text: string;
  ctaLabel: string;
  ctaUrl: string;
  tone: 'accent' | 'neutral' | 'emerald' | 'amber';
  dismissible: boolean;
}

export interface EmailTemplateConfig {
  id: 'welcome' | 'receipt' | 'reset';
  name: string;
  subject: string;
  body: string;
  variables: string[];
  updatedAt: string;
}

export interface BroadcastEmailLog {
  id: string;
  segment: string;
  subject: string;
  body: string;
  recipientCount: number;
  sentBy: string;
  deliveryMode: 'resend' | 'logged_local';
  sentAt: string;
}

export interface NotificationsConfig {
  id: 'notifications';
  banner: AnnouncementBannerConfig;
  emailTemplates: EmailTemplateConfig[];
  broadcastHistory: BroadcastEmailLog[];
  updatedAt: string;
}

export interface FeatureFlagItem {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  category: 'generator' | 'billing' | 'growth' | 'platform';
}

export interface FeatureFlagsConfig {
  id: 'feature_flags';
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta: string;
  flags: FeatureFlagItem[];
  updatedAt: string;
}

export interface AdminTeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  addedBy: string;
  lastActiveAt: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface AdminLoginLogRecord {
  id: string;
  email: string;
  role: AdminRole | 'unknown';
  method: 'google_oauth' | 'master_pin';
  ipHash: string;
  userAgent: string;
  status: 'success' | 'denied';
  createdAt: string;
  isDemo?: boolean;
}

export interface AdminOpsDataset {
  analyticsEvents: AnalyticsEventRecord[];
  dailyCounters: DailyMetricsCounter[];
  monthlyCounters: MonthlyMetricsCounter[];
  onlineSessions: OnlineSessionRecord[];
  liveNotifications: AdminLiveNotification[];
  opsSettings: AdminOpsSettings;
  subscribers: ManagedSubscriberRecord[];
  users: ManagedUserRecord[];
  invoices: ManagedInvoiceRecord[];
  newsletter: NewsletterSubscriberRecord[];
  inbox: SupportInboxMessage[];
  templates: ManagedTemplateRecord[];
  seoPages: SeoPageRecord[];
  seoGlobal: SeoGlobalConfig;
  notifications: NotificationsConfig;
  featureFlags: FeatureFlagsConfig;
  team: AdminTeamMemberRecord[];
  loginLogs: AdminLoginLogRecord[];
  dataSource: 'firestore' | 'server_fallback';
}

export const ROLE_PERMISSIONS: Record<
  AdminRole,
  { label: string; description: string; read: AdminResource[]; write: AdminResource[] }
> = {
  super_admin: {
    label: 'Super Admin',
    description: 'Unrestricted access to all billing, data, feature flags, SEO, and team roles.',
    read: [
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
      'billing',
    ],
    write: [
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
      'billing',
    ],
  },
  admin: {
    label: 'Admin',
    description: 'Full operational control over billing, users, templates, SEO, and flags (cannot edit Super Admins).',
    read: [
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
      'billing',
    ],
    write: [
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
      'billing',
    ],
  },
  editor: {
    label: 'Editor',
    description: 'Manages invoice templates, SEO metadata, newsletter broadcasts, and announcements.',
    read: ['dashboard', 'analytics', 'newsletter', 'templates', 'seo', 'notifications'],
    write: ['newsletter', 'templates', 'seo', 'notifications'],
  },
  support: {
    label: 'Support',
    description: 'Handles support inbox replies, user lookups, invoice lookups, and subscriber assistance.',
    read: ['dashboard', 'subscribers', 'users', 'invoices', 'inbox'],
    write: ['inbox', 'users'],
  },
};

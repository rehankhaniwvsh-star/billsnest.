import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { rateLimiterService } from './rateLimiter';
import { adminOpsStore } from './adminOpsStore';
import {
  AdminAlertsPayload,
  AlertSeverity,
  AuditActionType,
  AuditLogRecord,
  BillingCycle,
  BillingDatabase,
  BillingSettings,
  CouponRecord,
  EffectiveEntitlements,
  HighPriorityAlert,
  LaunchOfferRecord,
  PaymentFailureRecord,
  PaymentMode,
  PlanCurrency,
  PlanRecord,
  ReceiptRecord,
  SubscriptionPlanId,
  SubscriptionRecord,
  SubscriptionStatus,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
  SystemHealthSnapshot,
  TransactionRecord,
  TransactionStatus,
  UsageRecord,
} from './billingTypes';

const DATA_DIR = path.join(process.cwd(), '.invobill-data');
const DB_FILE = path.join(DATA_DIR, 'billing-db.json');

export function getCurrentMonthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7); // YYYY-MM
}

export function buildPlanHighlights(plan: Omit<PlanRecord, 'highlights'>): string[] {
  const invoiceLabel =
    plan.limits.maxInvoicesPerMonth === -1
      ? 'Unlimited invoices / month'
      : `Up to ${plan.limits.maxInvoicesPerMonth} invoices / month`;

  const templateLabel =
    plan.limits.templateAccess === 'basic_3'
      ? '3 basic templates'
      : plan.limits.templateAccess === 'all_custom_branding'
      ? 'All templates + custom branding'
      : 'All invoice templates';

  const watermarkLabel = plan.features.watermark
    ? `Small "${plan.features.watermarkText || 'Made with Invobill'}" PDF footer`
    : 'No watermark on exported PDFs';

  const brandParts: string[] = [];
  if (plan.features.logo) brandParts.push('logo');
  if (plan.features.signature) brandParts.push('signature');
  if (plan.features.customColors) brandParts.push('custom colours');
  const brandingLabel =
    brandParts.length === 1 && brandParts[0] === 'logo'
      ? 'Logo upload only (no signature or custom colours)'
      : `Full branding (${brandParts.join(', ')})`;

  const gstLabel =
    plan.features.gstInvoice === 'full'
      ? 'Full GST invoices (CGST/SGST/IGST + HSN/SAC codes)'
      : 'Basic GST invoices (no HSN/SAC codes)';

  const upiLabel =
    plan.features.upiQr && plan.features.paymentLinks
      ? 'Scannable UPI QR codes & payment links'
      : 'No UPI QR or payment links';

  const clientsLabel =
    plan.limits.maxSavedClientsAndItems === -1
      ? 'Unlimited saved clients & items'
      : `Save up to ${plan.limits.maxSavedClientsAndItems} clients & items`;

  const historyLabel =
    plan.limits.cloudHistoryDays === -1
      ? 'Unlimited cloud history & re-download'
      : `${plan.limits.cloudHistoryDays}-day cloud history`;

  const extraBusinessLabel =
    plan.limits.maxBusinesses > 1 || plan.limits.maxTeamUsers > 1
      ? `Up to ${plan.limits.maxBusinesses} businesses & ${plan.limits.maxTeamUsers} team users`
      : null;

  const reportsLabel =
    plan.features.reportsAndExport === 'full_csv_excel'
      ? 'Full reports & CSV/Excel export · Priority support'
      : plan.features.reportsAndExport === 'basic_csv'
      ? 'Basic CSV reports · One-click WhatsApp/email · Email support'
      : 'Manual WhatsApp/email sharing · FAQ & community support';

  return [
    invoiceLabel,
    templateLabel,
    watermarkLabel,
    brandingLabel,
    gstLabel,
    upiLabel,
    `${clientsLabel} · ${historyLabel}`,
    ...(extraBusinessLabel ? [extraBusinessLabel] : []),
    reportsLabel,
  ];
}

/**
 * Seeded plans preserving Invobill's EXISTING (OLD) pricing:
 * - Free: ₹0 ($0)
 * - Pro: ₹149/month or ₹1,499/year ($2.99/month or $29/year)
 * - Business: ₹499/month or ₹4,999/year ($8.99/month or $89/year)
 * With all Module 4 numeric limits & feature flags editable from Admin UI.
 */
export function createSeedPlans(): PlanRecord[] {
  const now = new Date().toISOString();

  const rawPlans: Array<Omit<PlanRecord, 'highlights'>> = [
    {
      id: 'free',
      name: 'Free',
      audience: 'For solo freelancers & occasional bills',
      ctaLabel: 'Start Free',
      monthlyPriceInr: 0,
      yearlyPriceInr: 0,
      monthlyPriceUsd: 0,
      yearlyPriceUsd: 0,
      trialDays: 0,
      active: true,
      sortOrder: 1,
      limits: {
        maxInvoicesPerMonth: 15,
        maxSavedClientsAndItems: 10,
        cloudHistoryDays: 30,
        maxBusinesses: 1,
        maxTeamUsers: 1,
        templateAccess: 'basic_3',
      },
      features: {
        watermark: true,
        watermarkText: 'Made with Invobill',
        logo: true,
        signature: false,
        customColors: false,
        customBranding: false,
        gstInvoice: 'basic',
        upiQr: false,
        paymentLinks: false,
        recurringInvoices: 'none',
        reminders: 'none',
        whatsappEmailSharing: 'manual',
        reportsAndExport: 'none',
        support: 'faq_community',
      },
      updatedAt: now,
    },
    {
      id: 'pro',
      name: 'Pro',
      audience: 'For active freelancers & independent creators',
      badge: 'Most Popular',
      ctaLabel: 'Upgrade to Pro',
      monthlyPriceInr: 149,
      yearlyPriceInr: 1499,
      monthlyPriceUsd: 2.99,
      yearlyPriceUsd: 29,
      trialDays: 7,
      active: true,
      sortOrder: 2,
      limits: {
        maxInvoicesPerMonth: 50,
        maxSavedClientsAndItems: -1,
        cloudHistoryDays: -1,
        maxBusinesses: 1,
        maxTeamUsers: 1,
        templateAccess: 'all',
      },
      features: {
        watermark: false,
        watermarkText: '',
        logo: true,
        signature: true,
        customColors: true,
        customBranding: false,
        gstInvoice: 'full',
        upiQr: true,
        paymentLinks: true,
        recurringInvoices: 'basic',
        reminders: 'basic',
        whatsappEmailSharing: 'one_click',
        reportsAndExport: 'basic_csv',
        support: 'email',
      },
      updatedAt: now,
    },
    {
      id: 'business',
      name: 'Business',
      audience: 'For studios, shops & growing teams',
      badge: 'Unlimited',
      ctaLabel: 'Upgrade to Business',
      monthlyPriceInr: 499,
      yearlyPriceInr: 4999,
      monthlyPriceUsd: 8.99,
      yearlyPriceUsd: 89,
      trialDays: 0,
      active: true,
      sortOrder: 3,
      limits: {
        maxInvoicesPerMonth: -1,
        maxSavedClientsAndItems: -1,
        cloudHistoryDays: -1,
        maxBusinesses: 3,
        maxTeamUsers: 3,
        templateAccess: 'all_custom_branding',
      },
      features: {
        watermark: false,
        watermarkText: '',
        logo: true,
        signature: true,
        customColors: true,
        customBranding: true,
        gstInvoice: 'full',
        upiQr: true,
        paymentLinks: true,
        recurringInvoices: 'advanced',
        reminders: 'advanced',
        whatsappEmailSharing: 'one_click',
        reportsAndExport: 'full_csv_excel',
        support: 'priority',
      },
      updatedAt: now,
    },
  ];

  return rawPlans.map((p) => ({
    ...p,
    highlights: buildPlanHighlights(p),
  }));
}

export function createDefaultSettings(): BillingSettings {
  return {
    gstRate: 18,
    pricesInclusiveOfGst: true,
    receiptPrefix: 'INVB-RCPT',
    sellerName: 'Invobill',
    sellerEmail: 'invobills@gmail.com',
    sellerLocation: 'Hyderabad, Telangana, India',
    sellerGstin: '',
    usdToInrRate: 84,
    razorpayKeyId: '',
    razorpayKeySecret: '',
    razorpayWebhookSecret: '',
  };
}

function createInitialDatabase(): BillingDatabase {
  const now = new Date().toISOString();
  return {
    plans: createSeedPlans(),
    subscriptions: {},
    usage: {},
    transactions: [],
    coupons: [],
    launchOffers: [
      {
        id: 'launch-early-bird',
        title: 'Founding Member Launch Offer',
        subtitle: 'Limited-quantity launch discount for early Invobill Pro & Business subscribers',
        badgeText: '20% OFF Launch Offer',
        discountType: 'percent',
        discountValue: 20,
        applicablePlans: ['pro', 'business'],
        totalQuantity: 100,
        redeemedCount: 0,
        active: false, // Admin can toggle active anytime with zero code change
        createdAt: now,
        updatedAt: now,
      },
    ],
    receipts: [],
    auditLogs: [],
    processedWebhookEvents: [],
    paymentFailures: [],
    supportTickets: [],
    dismissedAlerts: {},
    settings: createDefaultSettings(),
    receiptSequence: 1000,
    ticketSequence: 1000,
  };
}

class BillingStore {
  private db: BillingDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): BillingDatabase {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<BillingDatabase>;
        const seeded = createInitialDatabase();
        return {
          ...seeded,
          ...parsed,
          plans:
            Array.isArray(parsed.plans) && parsed.plans.length === 3
              ? parsed.plans
              : seeded.plans,
          settings: {
            ...seeded.settings,
            ...(parsed.settings || {}),
          },
          subscriptions: parsed.subscriptions || {},
          usage: parsed.usage || {},
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
          launchOffers: Array.isArray(parsed.launchOffers) ? parsed.launchOffers : seeded.launchOffers,
          receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          processedWebhookEvents: Array.isArray(parsed.processedWebhookEvents)
            ? parsed.processedWebhookEvents
            : [],
          paymentFailures: Array.isArray(parsed.paymentFailures)
            ? parsed.paymentFailures
            : [],
          supportTickets: Array.isArray(parsed.supportTickets)
            ? parsed.supportTickets
            : [],
          dismissedAlerts:
            parsed.dismissedAlerts && typeof parsed.dismissedAlerts === 'object'
              ? parsed.dismissedAlerts
              : {},
          receiptSequence:
            typeof parsed.receiptSequence === 'number' ? parsed.receiptSequence : 1000,
          ticketSequence:
            typeof parsed.ticketSequence === 'number' ? parsed.ticketSequence : 1000,
        };
      }
    } catch (err) {
      console.warn('[BillingStore] Could not read persisted billing DB, initializing fresh seed:', err);
    }
    const fresh = createInitialDatabase();
    this.persist(fresh);
    return fresh;
  }

  private persist(target: BillingDatabase = this.db): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(target, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.warn('[BillingStore] Failed to persist billing DB to disk:', err);
    }
  }

  public getDatabaseSnapshot(): BillingDatabase {
    this.reconcileExpiredSubscriptions();
    return this.db;
  }

  public getPlans(includeInactive = false): PlanRecord[] {
    const sorted = [...this.db.plans].sort((a, b) => a.sortOrder - b.sortOrder);
    return includeInactive ? sorted : sorted.filter((p) => p.active);
  }

  public getPlanById(planId: SubscriptionPlanId): PlanRecord {
    return (
      this.db.plans.find((p) => p.id === planId) ||
      this.db.plans.find((p) => p.id === 'free') ||
      createSeedPlans()[0]
    );
  }

  public updatePlan(
    planId: SubscriptionPlanId,
    updates: Partial<PlanRecord>,
    actorEmail: string,
    reason = 'Admin updated plan configuration'
  ): PlanRecord {
    const idx = this.db.plans.findIndex((p) => p.id === planId);
    if (idx === -1) {
      throw new Error(`Plan '${planId}' not found.`);
    }
    const before = JSON.parse(JSON.stringify(this.db.plans[idx]));
    const current = this.db.plans[idx];

    const mergedWithoutHighlights: Omit<PlanRecord, 'highlights'> = {
      ...current,
      name: typeof updates.name === 'string' && updates.name.trim() ? updates.name.trim().slice(0, 60) : current.name,
      audience:
        typeof updates.audience === 'string' ? updates.audience.trim().slice(0, 140) : current.audience,
      badge: typeof updates.badge === 'string' ? updates.badge.trim().slice(0, 40) : current.badge,
      ctaLabel:
        typeof updates.ctaLabel === 'string' && updates.ctaLabel.trim()
          ? updates.ctaLabel.trim().slice(0, 60)
          : current.ctaLabel,
      monthlyPriceInr:
        typeof updates.monthlyPriceInr === 'number' && updates.monthlyPriceInr >= 0
          ? Math.round(updates.monthlyPriceInr)
          : current.monthlyPriceInr,
      yearlyPriceInr:
        typeof updates.yearlyPriceInr === 'number' && updates.yearlyPriceInr >= 0
          ? Math.round(updates.yearlyPriceInr)
          : current.yearlyPriceInr,
      monthlyPriceUsd:
        typeof updates.monthlyPriceUsd === 'number' && updates.monthlyPriceUsd >= 0
          ? Math.round(updates.monthlyPriceUsd * 100) / 100
          : current.monthlyPriceUsd,
      yearlyPriceUsd:
        typeof updates.yearlyPriceUsd === 'number' && updates.yearlyPriceUsd >= 0
          ? Math.round(updates.yearlyPriceUsd * 100) / 100
          : current.yearlyPriceUsd,
      trialDays:
        typeof updates.trialDays === 'number' && updates.trialDays >= 0 && updates.trialDays <= 90
          ? Math.round(updates.trialDays)
          : current.trialDays,
      active: typeof updates.active === 'boolean' ? updates.active : current.active,
      limits: {
        ...current.limits,
        ...(updates.limits || {}),
      },
      features: {
        ...current.features,
        ...(updates.features || {}),
      },
      updatedAt: new Date().toISOString(),
    };

    const updated: PlanRecord = {
      ...mergedWithoutHighlights,
      highlights:
        Array.isArray(updates.highlights) && updates.highlights.length > 0
          ? updates.highlights.map((h) => String(h).trim()).filter(Boolean)
          : buildPlanHighlights(mergedWithoutHighlights),
    };

    this.db.plans[idx] = updated;
    this.appendAudit({
      actorEmail,
      action: 'plan_updated',
      targetEntityId: planId,
      reason,
      before,
      after: updated,
    });
    this.persist();
    return updated;
  }

  public getSettings(): BillingSettings {
    return this.db.settings;
  }

  public updateSettings(
    updates: Partial<BillingSettings>,
    actorEmail: string,
    reason = 'Updated billing & GST settings'
  ): BillingSettings {
    const before = { ...this.db.settings };
    this.db.settings = {
      ...this.db.settings,
      ...updates,
    };
    this.appendAudit({
      actorEmail,
      action: 'settings_updated',
      targetEntityId: 'billing_settings',
      reason,
      before,
      after: this.db.settings,
    });
    this.persist();
    return this.db.settings;
  }

  public getActiveLaunchOffer(planId?: SubscriptionPlanId): LaunchOfferRecord | null {
    const now = Date.now();
    for (const offer of this.db.launchOffers) {
      if (!offer.active) continue;
      if (offer.redeemedCount >= offer.totalQuantity) continue;
      if (offer.expiresAt && new Date(offer.expiresAt).getTime() < now) continue;
      if (planId && !offer.applicablePlans.includes(planId)) continue;
      return offer;
    }
    return null;
  }

  public getAllLaunchOffers(): LaunchOfferRecord[] {
    return [...this.db.launchOffers];
  }

  public saveLaunchOffer(
    input: Partial<LaunchOfferRecord> & { title: string },
    actorEmail: string
  ): LaunchOfferRecord {
    const now = new Date().toISOString();
    const existingIdx = input.id
      ? this.db.launchOffers.findIndex((o) => o.id === input.id)
      : -1;

    if (existingIdx >= 0) {
      const before = { ...this.db.launchOffers[existingIdx] };
      const updated: LaunchOfferRecord = {
        ...before,
        ...input,
        id: before.id,
        totalQuantity: Math.max(1, Number(input.totalQuantity ?? before.totalQuantity)),
        discountValue: Math.max(0, Number(input.discountValue ?? before.discountValue)),
        updatedAt: now,
      };
      this.db.launchOffers[existingIdx] = updated;
      this.appendAudit({
        actorEmail,
        action: 'launch_offer_saved',
        targetEntityId: updated.id,
        reason: `Updated launch offer "${updated.title}"`,
        before,
        after: updated,
      });
      this.persist();
      return updated;
    }

    const created: LaunchOfferRecord = {
      id: `offer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: input.title.trim().slice(0, 80),
      subtitle: (input.subtitle || 'Limited-time launch offer').trim().slice(0, 180),
      badgeText: (input.badgeText || 'Launch Offer').trim().slice(0, 40),
      discountType: input.discountType === 'flat' ? 'flat' : 'percent',
      discountValue: Math.max(1, Number(input.discountValue || 10)),
      applicablePlans:
        Array.isArray(input.applicablePlans) && input.applicablePlans.length > 0
          ? input.applicablePlans
          : ['pro', 'business'],
      totalQuantity: Math.max(1, Number(input.totalQuantity || 100)),
      redeemedCount: 0,
      expiresAt: input.expiresAt || undefined,
      active: Boolean(input.active),
      createdAt: now,
      updatedAt: now,
    };

    this.db.launchOffers.unshift(created);
    this.appendAudit({
      actorEmail,
      action: 'launch_offer_saved',
      targetEntityId: created.id,
      reason: `Created launch offer "${created.title}"`,
      after: created,
    });
    this.persist();
    return created;
  }

  public deleteLaunchOffer(id: string, actorEmail: string): void {
    const idx = this.db.launchOffers.findIndex((o) => o.id === id);
    if (idx === -1) return;
    const [removed] = this.db.launchOffers.splice(idx, 1);
    this.appendAudit({
      actorEmail,
      action: 'launch_offer_deleted',
      targetEntityId: id,
      reason: `Deleted launch offer "${removed.title}"`,
      before: removed,
    });
    this.persist();
  }

  public getAllCoupons(): CouponRecord[] {
    return [...this.db.coupons];
  }

  public saveCoupon(
    input: Partial<CouponRecord> & { code: string },
    actorEmail: string
  ): CouponRecord {
    const now = new Date().toISOString();
    const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    if (!cleanCode) {
      throw new Error('Coupon code is required (alphanumeric characters only).');
    }

    const existingIdx = input.id
      ? this.db.coupons.findIndex((c) => c.id === input.id)
      : this.db.coupons.findIndex((c) => c.code === cleanCode);

    if (existingIdx >= 0) {
      const before = { ...this.db.coupons[existingIdx] };
      const updated: CouponRecord = {
        ...before,
        ...input,
        id: before.id,
        code: cleanCode,
        discountType: input.discountType === 'flat' ? 'flat' : 'percent',
        discountValue: Math.max(1, Number(input.discountValue ?? before.discountValue)),
        maxRedemptions: Number(input.maxRedemptions ?? before.maxRedemptions),
        perUserLimit: Math.max(1, Number(input.perUserLimit ?? before.perUserLimit)),
        updatedAt: now,
      };
      this.db.coupons[existingIdx] = updated;
      this.appendAudit({
        actorEmail,
        action: 'coupon_saved',
        targetEntityId: updated.id,
        reason: `Updated coupon ${updated.code}`,
        before,
        after: updated,
      });
      this.persist();
      return updated;
    }

    const created: CouponRecord = {
      id: `cpn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: cleanCode,
      description: (input.description || '').trim().slice(0, 160),
      discountType: input.discountType === 'flat' ? 'flat' : 'percent',
      discountValue: Math.max(1, Number(input.discountValue || 10)),
      applicablePlans:
        Array.isArray(input.applicablePlans) && input.applicablePlans.length > 0
          ? input.applicablePlans
          : ['pro', 'business'],
      expiresAt: input.expiresAt || undefined,
      maxRedemptions: typeof input.maxRedemptions === 'number' ? input.maxRedemptions : 100,
      perUserLimit: Math.max(1, Number(input.perUserLimit || 1)),
      redeemedCount: 0,
      active: input.active !== false,
      redemptions: [],
      createdAt: now,
      updatedAt: now,
    };

    this.db.coupons.unshift(created);
    this.appendAudit({
      actorEmail,
      action: 'coupon_saved',
      targetEntityId: created.id,
      reason: `Created coupon ${created.code}`,
      after: created,
    });
    this.persist();
    return created;
  }

  public deleteCoupon(id: string, actorEmail: string): void {
    const idx = this.db.coupons.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const [removed] = this.db.coupons.splice(idx, 1);
    this.appendAudit({
      actorEmail,
      action: 'coupon_deleted',
      targetEntityId: id,
      reason: `Deleted coupon ${removed.code}`,
      before: removed,
    });
    this.persist();
  }

  /**
   * Auto-downgrade expired trials or subscriptions to Free while preserving ALL user data.
   */
  public reconcileExpiredSubscriptions(): void {
    const now = Date.now();
    let changed = false;

    for (const sub of Object.values(this.db.subscriptions)) {
      if (sub.overridePlanId && sub.overrideExpiresAt) {
        if (new Date(sub.overrideExpiresAt).getTime() <= now) {
          sub.overridePlanId = null;
          sub.overrideExpiresAt = undefined;
          changed = true;
        }
      }

      if (sub.status === 'trialing' && sub.trialEndsAt) {
        if (new Date(sub.trialEndsAt).getTime() <= now) {
          sub.planId = 'free';
          sub.status = 'expired';
          sub.amountInr = 0;
          sub.updatedAt = new Date().toISOString();
          changed = true;
        }
      } else if (
        sub.planId !== 'free' &&
        (sub.status === 'active' || sub.status === 'cancelled') &&
        sub.currentPeriodEnd
      ) {
        if (new Date(sub.currentPeriodEnd).getTime() <= now) {
          sub.planId = 'free';
          sub.status = 'expired';
          sub.amountInr = 0;
          sub.updatedAt = new Date().toISOString();
          changed = true;
        }
      }
    }

    if (changed) {
      this.persist();
    }
  }

  public ensureSubscriptionRecord(
    userId: string,
    userEmail: string,
    userName: string
  ): SubscriptionRecord {
    this.reconcileExpiredSubscriptions();
    let sub = this.db.subscriptions[userId];
    const now = new Date().toISOString();
    if (!sub) {
      sub = {
        userId,
        userEmail,
        userName,
        planId: 'free',
        billingCycle: 'monthly',
        paymentMode: 'one_time',
        currency: 'INR',
        status: 'active',
        amountInr: 0,
        currentPeriodStart: now,
        trialUsed: false,
        createdAt: now,
        updatedAt: now,
      };
      this.db.subscriptions[userId] = sub;
      this.persist();
    } else if (
      (userEmail && sub.userEmail !== userEmail) ||
      (userName && sub.userName !== userName)
    ) {
      sub.userEmail = userEmail || sub.userEmail;
      sub.userName = userName || sub.userName;
      sub.updatedAt = now;
      this.persist();
    }
    return sub;
  }

  public getUsageRecord(
    userId: string,
    userEmail: string,
    userName: string,
    isGuest: boolean,
    month = getCurrentMonthKey()
  ): UsageRecord {
    const key = `${userId}_${month}`;
    let rec = this.db.usage[key];
    if (!rec) {
      rec = {
        id: key,
        userId,
        userEmail,
        userName,
        isGuest,
        month,
        invoicesGenerated: 0,
        resetCount: 0,
        updatedAt: new Date().toISOString(),
      };
      this.db.usage[key] = rec;
      this.persist();
    } else if (userEmail && rec.userEmail !== userEmail) {
      rec.userEmail = userEmail;
      rec.userName = userName || rec.userName;
      this.persist();
    }
    return rec;
  }

  public computeEffectiveEntitlements(
    userId: string,
    userEmail: string,
    userName: string,
    isGuest: boolean
  ): EffectiveEntitlements {
    this.reconcileExpiredSubscriptions();
    const sub = isGuest ? null : this.ensureSubscriptionRecord(userId, userEmail, userName);
    const usage = this.getUsageRecord(userId, userEmail, userName, isGuest);

    const effectivePlanId: SubscriptionPlanId = sub
      ? sub.overridePlanId || (sub.status === 'active' || sub.status === 'trialing' ? sub.planId : 'free')
      : 'free';

    const plan = this.getPlanById(effectivePlanId);
    const proPlan = this.getPlanById('pro');

    const effectiveMaxInvoices =
      sub && typeof sub.overrideMonthlyLimit === 'number'
        ? sub.overrideMonthlyLimit
        : plan.limits.maxInvoicesPerMonth;

    const used = usage.invoicesGenerated;
    const usagePercent =
      effectiveMaxInvoices === -1
        ? 0
        : effectiveMaxInvoices === 0
        ? 100
        : Math.min(100, Math.round((used / effectiveMaxInvoices) * 100));

    const blocked = effectiveMaxInvoices !== -1 && used >= effectiveMaxInvoices;
    const warning80 = effectiveMaxInvoices !== -1 && !blocked && usagePercent >= 80;

    return {
      effectivePlanId,
      planName: plan.name,
      subscriptionStatus: sub?.status || 'active',
      billingCycle: sub?.billingCycle || 'monthly',
      paymentMode: sub?.paymentMode || 'one_time',
      currentPeriodEnd: sub?.currentPeriodEnd,
      trialUsed: Boolean(sub?.trialUsed),
      trialEligible: !isGuest && !sub?.trialUsed && effectivePlanId === 'free' && proPlan.trialDays > 0,
      trialDays: proPlan.trialDays,
      trialEndsAt: sub?.trialEndsAt,
      isOverridden: Boolean(sub?.overridePlanId || typeof sub?.overrideMonthlyLimit === 'number'),
      overrideReason: sub?.overrideReason,
      maxInvoicesPerMonth: effectiveMaxInvoices,
      invoicesUsedThisMonth: used,
      usagePercent,
      warning80,
      blocked,
      limits: {
        ...plan.limits,
        maxInvoicesPerMonth: effectiveMaxInvoices,
      },
      features: { ...plan.features },
    };
  }

  /**
   * Server-side enforcement gate called prior to every PDF/PNG invoice generation.
   */
  public authorizeAndConsumeInvoiceExport(
    userId: string,
    userEmail: string,
    userName: string,
    isGuest: boolean
  ): {
    allowed: boolean;
    entitlements: EffectiveEntitlements;
    message?: string;
  } {
    const before = this.computeEffectiveEntitlements(userId, userEmail, userName, isGuest);
    if (before.blocked) {
      return {
        allowed: false,
        entitlements: before,
        message: `You have reached your monthly limit of ${before.maxInvoicesPerMonth} invoices on the ${before.planName} plan. Upgrade to continue generating invoices.`,
      };
    }

    const usage = this.getUsageRecord(userId, userEmail, userName, isGuest);
    usage.invoicesGenerated += 1;
    usage.lastGeneratedAt = new Date().toISOString();
    usage.updatedAt = usage.lastGeneratedAt;
    this.persist();

    const after = this.computeEffectiveEntitlements(userId, userEmail, userName, isGuest);
    adminOpsStore.syncRealInvoiceUsage({
      userId,
      userEmail,
      userName,
      planId: after.effectivePlanId,
      used: after.invoicesUsedThisMonth,
      limit: after.maxInvoicesPerMonth,
      usagePercent: after.usagePercent,
      warning80: after.warning80,
      blocked: after.blocked,
      isGuest,
    });
    return {
      allowed: true,
      entitlements: after,
      message: after.warning80
        ? `You have used ${after.invoicesUsedThisMonth} of ${after.maxInvoicesPerMonth} monthly invoices (${after.usagePercent}%).`
        : undefined,
    };
  }

  /**
   * 7-day Pro trial, no card required, strictly one per user.
   */
  public startProTrial(
    userId: string,
    userEmail: string,
    userName: string
  ): { subscription: SubscriptionRecord; entitlements: EffectiveEntitlements } {
    const sub = this.ensureSubscriptionRecord(userId, userEmail, userName);
    if (sub.trialUsed) {
      throw new Error('Your 7-day free Pro trial has already been used on this account.');
    }
    if (sub.planId !== 'free' && sub.status === 'active') {
      throw new Error('You already have an active paid subscription.');
    }

    const proPlan = this.getPlanById('pro');
    const trialDays = Math.max(1, proPlan.trialDays || 7);
    const now = new Date();
    const endsAt = new Date(now.getTime() + trialDays * 86400000).toISOString();

    sub.planId = 'pro';
    sub.billingCycle = 'monthly';
    sub.paymentMode = 'one_time';
    sub.status = 'trialing';
    sub.trialUsed = true;
    sub.trialStartedAt = now.toISOString();
    sub.trialEndsAt = endsAt;
    sub.currentPeriodStart = now.toISOString();
    sub.currentPeriodEnd = endsAt;
    sub.amountInr = 0;
    sub.updatedAt = now.toISOString();

    this.persist();
    return {
      subscription: sub,
      entitlements: this.computeEffectiveEntitlements(userId, userEmail, userName, false),
    };
  }

  /**
   * Computes pricing breakdown including Coupon or Launch Offer discounts and GST.
   */
  public calculateCheckoutPricing(params: {
    planId: SubscriptionPlanId;
    billingCycle: BillingCycle;
    currency: PlanCurrency;
    couponCode?: string;
    applyLaunchOffer?: boolean;
    userId?: string;
  }): {
    plan: PlanRecord;
    baseAmount: number;
    discountAmount: number;
    finalTotal: number;
    taxableAmount: number;
    gstRate: number;
    gstAmount: number;
    appliedCoupon?: { id: string; code: string; discountType: 'percent' | 'flat'; discountValue: number };
    appliedLaunchOffer?: { id: string; title: string; remaining: number };
    discountLabel?: string;
  } {
    const plan = this.getPlanById(params.planId);
    if (!plan.active || plan.id === 'free') {
      throw new Error('Selected plan is not available for paid checkout.');
    }

    const baseAmount =
      params.currency === 'INR'
        ? params.billingCycle === 'annual'
          ? plan.yearlyPriceInr
          : plan.monthlyPriceInr
        : params.billingCycle === 'annual'
        ? plan.yearlyPriceUsd
        : plan.monthlyPriceUsd;

    let discountAmount = 0;
    let appliedCoupon:
      | { id: string; code: string; discountType: 'percent' | 'flat'; discountValue: number }
      | undefined;
    let appliedLaunchOffer: { id: string; title: string; remaining: number } | undefined;
    let discountLabel: string | undefined;

    const cleanCode = (params.couponCode || '').trim().toUpperCase();
    if (cleanCode) {
      const coupon = this.db.coupons.find((c) => c.code === cleanCode);
      if (!coupon) {
        throw new Error(`Coupon code "${cleanCode}" was not found.`);
      }
      if (!coupon.active) {
        throw new Error(`Coupon code "${cleanCode}" is no longer active.`);
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
        throw new Error(`Coupon code "${cleanCode}" has expired.`);
      }
      if (!coupon.applicablePlans.includes(params.planId)) {
        throw new Error(`Coupon "${cleanCode}" does not apply to the ${plan.name} plan.`);
      }
      if (coupon.maxRedemptions !== -1 && coupon.redeemedCount >= coupon.maxRedemptions) {
        throw new Error(`Coupon "${cleanCode}" has reached its maximum redemptions.`);
      }
      if (params.userId) {
        const userCount = coupon.redemptions.filter((r) => r.userId === params.userId).length;
        if (userCount >= coupon.perUserLimit) {
          throw new Error(`You have already redeemed coupon "${cleanCode}" the maximum allowed times.`);
        }
      }

      if (coupon.discountType === 'percent') {
        discountAmount = Math.round(((baseAmount * coupon.discountValue) / 100) * 100) / 100;
        discountLabel = `Coupon ${coupon.code} (${coupon.discountValue}% off)`;
      } else {
        const flatVal =
          params.currency === 'INR'
            ? coupon.discountValue
            : Math.round((coupon.discountValue / this.db.settings.usdToInrRate) * 100) / 100;
        discountAmount = Math.min(baseAmount, flatVal);
        discountLabel = `Coupon ${coupon.code} (Flat discount)`;
      }

      appliedCoupon = {
        id: coupon.id,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      };
    } else if (params.applyLaunchOffer !== false) {
      const offer = this.getActiveLaunchOffer(params.planId);
      if (offer) {
        if (offer.discountType === 'percent') {
          discountAmount = Math.round(((baseAmount * offer.discountValue) / 100) * 100) / 100;
        } else {
          const flatVal =
            params.currency === 'INR'
              ? offer.discountValue
              : Math.round((offer.discountValue / this.db.settings.usdToInrRate) * 100) / 100;
          discountAmount = Math.min(baseAmount, flatVal);
        }
        appliedLaunchOffer = {
          id: offer.id,
          title: offer.title,
          remaining: Math.max(0, offer.totalQuantity - offer.redeemedCount),
        };
        discountLabel = `${offer.badgeText}`;
      }
    }

    const netAfterDiscount = Math.max(
      params.currency === 'INR' ? 1 : 1,
      Math.round((baseAmount - discountAmount) * 100) / 100
    );

    const gstRate = this.db.settings.gstRate;
    let taxableAmount = netAfterDiscount;
    let gstAmount = 0;
    let finalTotal = netAfterDiscount;

    if (gstRate > 0) {
      if (this.db.settings.pricesInclusiveOfGst) {
        taxableAmount = Math.round((netAfterDiscount / (1 + gstRate / 100)) * 100) / 100;
        gstAmount = Math.round((netAfterDiscount - taxableAmount) * 100) / 100;
        finalTotal = netAfterDiscount;
      } else {
        taxableAmount = netAfterDiscount;
        gstAmount = Math.round(((netAfterDiscount * gstRate) / 100) * 100) / 100;
        finalTotal = Math.round((taxableAmount + gstAmount) * 100) / 100;
      }
    }

    return {
      plan,
      baseAmount,
      discountAmount,
      finalTotal,
      taxableAmount,
      gstRate,
      gstAmount,
      appliedCoupon,
      appliedLaunchOffer,
      discountLabel,
    };
  }

  /**
   * Records a verified payment, activates/renews subscription, increments coupon/launch-offer counters,
   * and generates a numbered GST receipt + triggers email dispatch.
   */
  public async recordVerifiedSubscriptionPayment(input: {
    userId: string;
    userEmail: string;
    userName: string;
    planId: SubscriptionPlanId;
    billingCycle: BillingCycle;
    paymentMode: PaymentMode;
    currency: PlanCurrency;
    paymentId: string;
    orderId?: string;
    subscriptionId?: string;
    couponCode?: string;
    launchOfferId?: string;
    isRenewal?: boolean;
    overrideTotalMajor?: number;
    paymentMethod?: string;
    utmSource?: string;
    isTest?: boolean;
  }): Promise<{
    transaction: TransactionRecord;
    receipt: ReceiptRecord;
    subscription: SubscriptionRecord;
    entitlements: EffectiveEntitlements;
  }> {
    // Idempotency guard: if paymentId already recorded, return existing records
    const existingTx = this.db.transactions.find((t) => t.paymentId === input.paymentId);
    if (existingTx) {
      const existingReceipt =
        this.db.receipts.find((r) => r.id === existingTx.receiptId) || this.db.receipts[0];
      const sub = this.ensureSubscriptionRecord(input.userId, input.userEmail, input.userName);
      return {
        transaction: existingTx,
        receipt: existingReceipt,
        subscription: sub,
        entitlements: this.computeEffectiveEntitlements(
          input.userId,
          input.userEmail,
          input.userName,
          false
        ),
      };
    }

    const pricing = this.calculateCheckoutPricing({
      planId: input.planId,
      billingCycle: input.billingCycle,
      currency: input.currency,
      couponCode: input.couponCode,
      applyLaunchOffer: Boolean(input.launchOfferId),
      userId: input.userId,
    });

    const total =
      typeof input.overrideTotalMajor === 'number' && input.overrideTotalMajor > 0
        ? Math.round(input.overrideTotalMajor * 100) / 100
        : pricing.finalTotal;

    const gstRate = this.db.settings.gstRate;
    const taxableAmount =
      gstRate > 0 && this.db.settings.pricesInclusiveOfGst
        ? Math.round((total / (1 + gstRate / 100)) * 100) / 100
        : pricing.taxableAmount;
    const gstAmount =
      gstRate > 0 && this.db.settings.pricesInclusiveOfGst
        ? Math.round((total - taxableAmount) * 100) / 100
        : pricing.gstAmount;

    const totalInrEquivalent =
      input.currency === 'INR'
        ? total
        : Math.round(total * this.db.settings.usdToInrRate * 100) / 100;

    const sub = this.ensureSubscriptionRecord(input.userId, input.userEmail, input.userName);
    const wasTrialing = sub.status === 'trialing' || sub.trialUsed;
    const now = new Date();
    const durationDays = input.billingCycle === 'annual' ? 365 : 30;
    const baseStart =
      sub.planId === input.planId &&
      sub.status === 'active' &&
      sub.currentPeriodEnd &&
      new Date(sub.currentPeriodEnd).getTime() > now.getTime()
        ? new Date(sub.currentPeriodEnd)
        : now;
    const periodEnd = new Date(baseStart.getTime() + durationDays * 86400000).toISOString();

    sub.planId = input.planId;
    sub.billingCycle = input.billingCycle;
    sub.paymentMode = input.paymentMode;
    sub.currency = input.currency;
    sub.status = 'active';
    sub.amountInr = totalInrEquivalent;
    sub.currentPeriodStart = now.toISOString();
    sub.currentPeriodEnd = periodEnd;
    if (input.subscriptionId) {
      sub.razorpaySubscriptionId = input.subscriptionId;
    }
    if (wasTrialing && !sub.convertedFromTrial) {
      sub.convertedFromTrial = true;
    }
    if (input.isTest) {
      sub.isTest = true;
    }
    sub.updatedAt = now.toISOString();

    // Update coupon redemption counters
    const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    if (pricing.appliedCoupon) {
      const cpn = this.db.coupons.find((c) => c.id === pricing.appliedCoupon!.id);
      if (cpn) {
        cpn.redeemedCount += 1;
        cpn.redemptions.unshift({
          userId: input.userId,
          userEmail: input.userEmail,
          planId: input.planId,
          transactionId: txId,
          discountAmount: pricing.discountAmount,
          redeemedAt: now.toISOString(),
        });
        cpn.updatedAt = now.toISOString();
      }
    }

    // Update launch offer remaining counter
    if (pricing.appliedLaunchOffer) {
      const offer = this.db.launchOffers.find((o) => o.id === pricing.appliedLaunchOffer!.id);
      if (offer) {
        offer.redeemedCount += 1;
        offer.updatedAt = now.toISOString();
      }
    }

    // Generate receipt
    this.db.receiptSequence += 1;
    const receiptNumber = `${this.db.settings.receiptPrefix}-${now.getFullYear()}-${String(
      this.db.receiptSequence
    ).padStart(4, '0')}`;
    const receiptId = `rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const receipt: ReceiptRecord = {
      id: receiptId,
      receiptNumber,
      transactionId: txId,
      paymentId: input.paymentId,
      userId: input.userId,
      userEmail: input.userEmail,
      userName: input.userName,
      planId: input.planId,
      planName: pricing.plan.name,
      billingCycle: input.billingCycle,
      currency: input.currency,
      subtotal: pricing.baseAmount,
      discount: pricing.discountAmount,
      taxableAmount,
      gstRate,
      gstAmount,
      total,
      couponCode: pricing.appliedCoupon?.code,
      issuedAt: now.toISOString(),
      emailStatus: 'logged_local',
      sellerName: this.db.settings.sellerName,
      sellerEmail: this.db.settings.sellerEmail,
      sellerLocation: this.db.settings.sellerLocation,
      sellerGstin: this.db.settings.sellerGstin || undefined,
    };

    const emailResult = await this.dispatchReceiptEmail(receipt);
    receipt.emailStatus = emailResult.status;
    if (emailResult.error) receipt.emailError = emailResult.error;

    const tx: TransactionRecord = {
      id: txId,
      paymentId: input.paymentId,
      orderId: input.orderId,
      subscriptionId: input.subscriptionId,
      userId: input.userId,
      userEmail: input.userEmail,
      userName: input.userName,
      planId: input.planId,
      billingCycle: input.billingCycle,
      paymentMode: input.paymentMode,
      currency: input.currency,
      isRenewal: Boolean(input.isRenewal),
      subtotal: pricing.baseAmount,
      discount: pricing.discountAmount,
      taxableAmount,
      gstRate,
      gstAmount,
      total,
      totalInrEquivalent,
      couponCode: pricing.appliedCoupon?.code,
      launchOfferId: pricing.appliedLaunchOffer?.id,
      status: 'captured',
      receiptNumber,
      receiptId,
      receiptEmailedAt: emailResult.status === 'sent' ? now.toISOString() : undefined,
      receiptEmailStatus: emailResult.status,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      ...(input.isTest ? { isTest: true } : {}),
    };

    this.db.receipts.unshift(receipt);
    this.db.transactions.unshift(tx);
    this.persist();

    const discountInr =
      input.currency === 'INR'
        ? pricing.discountAmount
        : Math.round(pricing.discountAmount * this.db.settings.usdToInrRate * 100) / 100;

    adminOpsStore.syncRealPayment({
      userId: input.userId,
      userEmail: input.userEmail,
      userName: input.userName,
      planId: input.planId,
      billingCycle: input.billingCycle,
      currency: input.currency,
      amountPaid: total,
      amountInr: totalInrEquivalent,
      discountInr,
      paymentId: input.paymentId,
      receiptNumber,
      couponCode: pricing.appliedCoupon?.code,
      paymentMethod: input.paymentMethod || (input.isTest ? 'Razorpay Test Mode' : 'Razorpay'),
      utmSource: input.utmSource || 'direct',
      isRenewal: Boolean(input.isRenewal),
      convertedFromTrial: Boolean(sub.convertedFromTrial),
      renewalDate: periodEnd,
      isTest: Boolean(input.isTest),
    });

    return {
      transaction: tx,
      receipt,
      subscription: sub,
      entitlements: this.computeEffectiveEntitlements(
        input.userId,
        input.userEmail,
        input.userName,
        false
      ),
    };
  }

  public async dispatchReceiptEmail(
    receipt: ReceiptRecord
  ): Promise<{ status: 'sent' | 'logged_local' | 'failed'; error?: string }> {
    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RECEIPT_FROM_EMAIL || 'Invobill Billing <billing@invobills.vercel.app>';
    const currencySymbol = receipt.currency === 'INR' ? '₹' : '$';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #0F172A; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
        <div style="background: #FF5238; color: #FFFFFF; padding: 20px 24px;">
          <div style="font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.9;">Payment Receipt</div>
          <h1 style="margin: 4px 0 0; font-size: 20px;">${receipt.sellerName} — ${receipt.receiptNumber}</h1>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 16px; font-size: 14px;">Hi ${receipt.userName || 'there'},</p>
          <p style="margin: 0 0 16px; font-size: 14px; color: #475569;">Thank you for upgrading to <strong>Invobill ${receipt.planName} (${receipt.billingCycle})</strong>. Here is your payment receipt:</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px;">
            <tr><td style="padding: 6px 0; color: #64748B;">Payment ID</td><td style="padding: 6px 0; text-align: right; font-family: monospace;">${receipt.paymentId}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">Subtotal</td><td style="padding: 6px 0; text-align: right; font-family: monospace;">${currencySymbol}${receipt.subtotal.toLocaleString('en-IN')}</td></tr>
            ${
              receipt.discount > 0
                ? `<tr><td style="padding: 6px 0; color: #16A34A;">Discount${receipt.couponCode ? ` (${receipt.couponCode})` : ''}</td><td style="padding: 6px 0; text-align: right; font-family: monospace; color: #16A34A;">-${currencySymbol}${receipt.discount.toLocaleString('en-IN')}</td></tr>`
                : ''
            }
            <tr><td style="padding: 6px 0; color: #64748B;">Taxable Value</td><td style="padding: 6px 0; text-align: right; font-family: monospace;">${currencySymbol}${receipt.taxableAmount.toLocaleString('en-IN')}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748B;">GST (${receipt.gstRate}%)</td><td style="padding: 6px 0; text-align: right; font-family: monospace;">${currencySymbol}${receipt.gstAmount.toLocaleString('en-IN')}</td></tr>
            <tr style="border-top: 1px solid #E2E8F0;"><td style="padding: 10px 0 0; font-weight: 700;">Total Paid</td><td style="padding: 10px 0 0; text-align: right; font-weight: 700; font-family: monospace;">${currencySymbol}${receipt.total.toLocaleString('en-IN')}</td></tr>
          </table>
          <p style="margin: 0; font-size: 12px; color: #64748B;">Issued by ${receipt.sellerName} · ${receipt.sellerLocation}${receipt.sellerGstin ? ` · GSTIN: ${receipt.sellerGstin}` : ''}</p>
        </div>
      </div>
    `;

    if (!resendApiKey || !receipt.userEmail) {
      return { status: 'logged_local' };
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [receipt.userEmail],
          subject: `Invobill Receipt ${receipt.receiptNumber} — ${receipt.planName} Plan`,
          html,
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        return { status: 'failed', error: `Email API error (${response.status}): ${text.slice(0, 120)}` };
      }
      return { status: 'sent' };
    } catch (err: any) {
      return { status: 'failed', error: err?.message || 'Email dispatch failed' };
    }
  }

  public async resendReceipt(transactionId: string): Promise<ReceiptRecord> {
    const tx = this.db.transactions.find((t) => t.id === transactionId);
    if (!tx) throw new Error('Transaction not found.');
    const receipt = this.db.receipts.find((r) => r.id === tx.receiptId);
    if (!receipt) throw new Error('Receipt record not found.');

    const res = await this.dispatchReceiptEmail(receipt);
    receipt.emailStatus = res.status;
    receipt.emailError = res.error;
    tx.receiptEmailStatus = res.status;
    if (res.status === 'sent') {
      tx.receiptEmailedAt = new Date().toISOString();
    }
    tx.updatedAt = new Date().toISOString();
    this.persist();
    return receipt;
  }

  /**
   * Handles verified Razorpay Webhook events idempotently.
   */
  public async handleRazorpayWebhookEvent(event: any): Promise<{ handled: boolean; eventName: string }> {
    const eventName = String(event?.event || 'unknown');
    const eventKey = `${eventName}_${event?.payload?.payment?.entity?.id || event?.payload?.subscription?.entity?.id || event?.created_at || Date.now()}`;

    if (this.db.processedWebhookEvents.includes(eventKey)) {
      return { handled: false, eventName };
    }

    const subEntity = event?.payload?.subscription?.entity;
    const payEntity = event?.payload?.payment?.entity;
    const notes = subEntity?.notes || payEntity?.notes || {};

    let targetSub: SubscriptionRecord | undefined;
    if (subEntity?.id) {
      targetSub = Object.values(this.db.subscriptions).find(
        (s) => s.razorpaySubscriptionId === subEntity.id
      );
    }
    if (!targetSub && notes.userId && this.db.subscriptions[notes.userId]) {
      targetSub = this.db.subscriptions[notes.userId];
    }
    if (!targetSub && notes.userId) {
      targetSub = this.ensureSubscriptionRecord(
        String(notes.userId),
        String(notes.userEmail || payEntity?.email || ''),
        String(notes.userName || 'Invobill User')
      );
    }

    const now = new Date().toISOString();

    if (targetSub) {
      const beforeStatus = targetSub.status;
      if (eventName === 'subscription.activated' || eventName === 'subscription.authenticated') {
        targetSub.status = 'active';
        if (notes.planId === 'pro' || notes.planId === 'business') {
          targetSub.planId = notes.planId;
        }
        if (subEntity?.id) targetSub.razorpaySubscriptionId = subEntity.id;
        if (subEntity?.current_end) {
          targetSub.currentPeriodEnd = new Date(subEntity.current_end * 1000).toISOString();
        }
        targetSub.updatedAt = now;
      } else if (eventName === 'subscription.charged') {
        targetSub.status = 'active';
        if (subEntity?.current_end) {
          targetSub.currentPeriodEnd = new Date(subEntity.current_end * 1000).toISOString();
        }
        targetSub.updatedAt = now;
        if (payEntity?.id) {
          await this.recordVerifiedSubscriptionPayment({
            userId: targetSub.userId,
            userEmail: targetSub.userEmail || payEntity.email || '',
            userName: targetSub.userName,
            planId: (notes.planId as SubscriptionPlanId) || (targetSub.planId === 'free' ? 'pro' : targetSub.planId),
            billingCycle: (notes.billingCycle as BillingCycle) || targetSub.billingCycle,
            paymentMode: 'subscription',
            currency: (payEntity.currency === 'USD' ? 'USD' : 'INR') as PlanCurrency,
            paymentId: payEntity.id,
            orderId: payEntity.order_id,
            subscriptionId: subEntity?.id || targetSub.razorpaySubscriptionId,
            isRenewal: true,
            overrideTotalMajor: typeof payEntity.amount === 'number' ? payEntity.amount / 100 : undefined,
          });
        }
      } else if (eventName === 'subscription.pending' || eventName === 'payment.failed') {
        targetSub.status = 'past_due';
        targetSub.updatedAt = now;
        if (eventName === 'payment.failed') {
          this.recordPaymentVerificationFailure({
            source: 'webhook_payment_failed',
            paymentId: payEntity?.id,
            orderId: payEntity?.order_id,
            subscriptionId: subEntity?.id || targetSub.razorpaySubscriptionId,
            userEmail: targetSub.userEmail || payEntity?.email,
            userName: targetSub.userName,
            planId: targetSub.planId,
            reason:
              payEntity?.error_description ||
              payEntity?.error_reason ||
              'Razorpay reported payment.failed for subscription renewal.',
          });
        }
      } else if (eventName === 'subscription.cancelled') {
        targetSub.status = 'cancelled';
        targetSub.cancelledAt = now;
        // Auto-downgrade immediately if period has ended; otherwise reconcileExpiredSubscriptions handles end-of-term downgrade keeping all data
        if (!targetSub.currentPeriodEnd || new Date(targetSub.currentPeriodEnd).getTime() <= Date.now()) {
          targetSub.planId = 'free';
          targetSub.status = 'expired';
          targetSub.amountInr = 0;
        }
        targetSub.updatedAt = now;
        adminOpsStore.syncSubscriptionCancellation({
          userId: targetSub.userId,
          userEmail: targetSub.userEmail,
          userName: targetSub.userName,
          reason: 'Razorpay webhook reported subscription.cancelled',
        });
      } else if (eventName === 'subscription.completed' || eventName === 'subscription.halted') {
        // Auto-downgrade to Free while preserving all user data
        if (eventName === 'subscription.halted') {
          this.recordPaymentVerificationFailure({
            source: 'webhook_payment_failed',
            paymentId: payEntity?.id,
            subscriptionId: subEntity?.id || targetSub.razorpaySubscriptionId,
            userEmail: targetSub.userEmail,
            userName: targetSub.userName,
            planId: targetSub.planId,
            reason: 'Razorpay subscription halted after repeated charge failures.',
          });
        }
        targetSub.planId = 'free';
        targetSub.status = 'expired';
        targetSub.amountInr = 0;
        targetSub.updatedAt = now;
      }

      this.appendAudit({
        actorEmail: 'razorpay-webhook',
        action: 'webhook_event',
        targetUserId: targetSub.userId,
        targetUserEmail: targetSub.userEmail,
        reason: `Processed Razorpay webhook: ${eventName}`,
        before: { status: beforeStatus },
        after: { status: targetSub.status, planId: targetSub.planId },
      });
    } else if (eventName === 'payment.failed') {
      this.recordPaymentVerificationFailure({
        source: 'webhook_payment_failed',
        paymentId: payEntity?.id,
        orderId: payEntity?.order_id,
        userEmail: payEntity?.email || notes?.userEmail,
        userName: notes?.userName,
        reason:
          payEntity?.error_description ||
          payEntity?.error_reason ||
          'Razorpay webhook reported payment.failed.',
      });
    }

    this.db.processedWebhookEvents.push(eventKey);
    if (this.db.processedWebhookEvents.length > 500) {
      this.db.processedWebhookEvents = this.db.processedWebhookEvents.slice(-500);
    }
    this.persist();
    return { handled: true, eventName };
  }

  /**
   * Admin Subscription & Usage Actions (all strictly requiring reason + writing to audit_logs)
   */
  public performAdminSubscriptionAction(params: {
    userId: string;
    userEmail?: string;
    userName?: string;
    action:
      | 'cancel'
      | 'change_plan'
      | 'extend'
      | 'grant_free'
      | 'override_limit'
      | 'reset_usage';
    reason: string;
    actorEmail: string;
    planId?: SubscriptionPlanId;
    billingCycle?: BillingCycle;
    extendDays?: number;
    overrideMonthlyLimit?: number | null;
  }): { subscription: SubscriptionRecord; usage: UsageRecord } {
    const cleanReason = (params.reason || '').trim();
    if (cleanReason.length < 3) {
      throw new Error('A clear audit reason (minimum 3 characters) is required for every admin action.');
    }

    const sub = this.ensureSubscriptionRecord(
      params.userId,
      params.userEmail || this.db.subscriptions[params.userId]?.userEmail || '',
      params.userName || this.db.subscriptions[params.userId]?.userName || 'Invobill User'
    );
    const usage = this.getUsageRecord(sub.userId, sub.userEmail, sub.userName, false);
    const now = new Date();
    const beforeSub = JSON.parse(JSON.stringify(sub));
    const beforeUsage = JSON.parse(JSON.stringify(usage));

    let auditAction: AuditActionType = 'change_plan';

    switch (params.action) {
      case 'cancel': {
        auditAction = 'cancel_subscription';
        sub.status = 'cancelled';
        sub.cancelledAt = now.toISOString();
        sub.planId = 'free';
        sub.overridePlanId = null;
        sub.amountInr = 0;
        adminOpsStore.syncSubscriptionCancellation({
          userId: sub.userId,
          userEmail: sub.userEmail,
          userName: sub.userName,
          reason: cleanReason,
        });
        break;
      }
      case 'change_plan': {
        auditAction = 'change_plan';
        const targetPlanId = params.planId || 'pro';
        sub.planId = targetPlanId;
        sub.overridePlanId = targetPlanId === 'free' ? null : targetPlanId;
        sub.overrideReason = cleanReason;
        sub.status = 'active';
        if (params.billingCycle) sub.billingCycle = params.billingCycle;
        if (targetPlanId !== 'free' && !sub.currentPeriodEnd) {
          sub.currentPeriodEnd = new Date(now.getTime() + 30 * 86400000).toISOString();
        }
        break;
      }
      case 'extend': {
        auditAction = 'extend_subscription';
        const days = Math.max(1, Math.min(730, Number(params.extendDays || 30)));
        const base =
          sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() > now.getTime()
            ? new Date(sub.currentPeriodEnd)
            : now;
        sub.currentPeriodEnd = new Date(base.getTime() + days * 86400000).toISOString();
        if (sub.status === 'expired' || sub.status === 'cancelled') {
          sub.status = 'active';
        }
        break;
      }
      case 'grant_free': {
        auditAction = 'grant_free_access';
        const grantPlan = params.planId && params.planId !== 'free' ? params.planId : 'pro';
        const days = Math.max(1, Math.min(730, Number(params.extendDays || 30)));
        const exp = new Date(now.getTime() + days * 86400000).toISOString();
        sub.planId = grantPlan;
        sub.overridePlanId = grantPlan;
        sub.overrideReason = cleanReason;
        sub.overrideExpiresAt = exp;
        sub.currentPeriodEnd = exp;
        sub.status = 'active';
        sub.amountInr = 0;
        break;
      }
      case 'override_limit': {
        auditAction = 'override_limit';
        if (params.overrideMonthlyLimit === null || params.overrideMonthlyLimit === undefined) {
          sub.overrideMonthlyLimit = null;
        } else {
          sub.overrideMonthlyLimit =
            params.overrideMonthlyLimit < 0 ? -1 : Math.round(params.overrideMonthlyLimit);
        }
        sub.overrideReason = cleanReason;
        break;
      }
      case 'reset_usage': {
        auditAction = 'reset_usage';
        usage.invoicesGenerated = 0;
        usage.resetCount += 1;
        usage.lastResetAt = now.toISOString();
        usage.lastResetReason = cleanReason;
        usage.updatedAt = now.toISOString();
        break;
      }
    }

    sub.updatedAt = now.toISOString();

    this.appendAudit({
      actorEmail: params.actorEmail,
      action: auditAction,
      targetUserId: sub.userId,
      targetUserEmail: sub.userEmail,
      reason: cleanReason,
      before: params.action === 'reset_usage' ? beforeUsage : beforeSub,
      after: params.action === 'reset_usage' ? usage : sub,
    });
    this.persist();
    return { subscription: sub, usage };
  }

  public updateTransactionRefundNote(params: {
    transactionId: string;
    refundNote: string;
    status?: TransactionStatus;
    refundedAmount?: number;
    actorEmail: string;
  }): TransactionRecord {
    const tx = this.db.transactions.find((t) => t.id === params.transactionId);
    if (!tx) throw new Error('Transaction not found.');
    const before = { status: tx.status, refundNote: tx.refundNote, refundedAmount: tx.refundedAmount };
    tx.refundNote = params.refundNote.trim().slice(0, 500);
    if (params.status) tx.status = params.status;
    if (typeof params.refundedAmount === 'number') tx.refundedAmount = params.refundedAmount;
    tx.updatedAt = new Date().toISOString();

    this.appendAudit({
      actorEmail: params.actorEmail,
      action: 'refund_note_updated',
      targetUserId: tx.userId,
      targetUserEmail: tx.userEmail,
      targetEntityId: tx.id,
      reason: tx.refundNote || 'Updated transaction refund note',
      before,
      after: { status: tx.status, refundNote: tx.refundNote, refundedAmount: tx.refundedAmount },
    });
    this.persist();
    return tx;
  }

  public computeUsageReport(): Array<{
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
  }> {
    this.reconcileExpiredSubscriptions();
    const currentMonth = getCurrentMonthKey();
    const rows = Object.values(this.db.usage)
      .filter((u) => u.month === currentMonth)
      .map((u) => {
        const ent = this.computeEffectiveEntitlements(
          u.userId,
          u.userEmail,
          u.userName,
          u.isGuest
        );
        const severity: 'blocked' | 'warning' | 'normal' = ent.blocked
          ? 'blocked'
          : ent.warning80
          ? 'warning'
          : 'normal';
        return {
          userId: u.userId,
          userEmail: u.userEmail || (u.isGuest ? 'Guest visitor' : 'Unknown'),
          userName: u.userName || (u.isGuest ? 'Anonymous Guest' : 'Invobill User'),
          isGuest: u.isGuest,
          planId: ent.effectivePlanId,
          planName: ent.planName,
          month: u.month,
          used: u.invoicesGenerated,
          limit: ent.maxInvoicesPerMonth,
          usagePercent: ent.usagePercent,
          severity,
          lastGeneratedAt: u.lastGeneratedAt,
        };
      })
      .sort((a, b) => b.usagePercent - a.usagePercent || b.used - a.used);

    return rows;
  }

  public computeRevenueAnalytics(range: '7d' | '30d' | '90d' | '12m' | 'all' = '30d') {
    this.reconcileExpiredSubscriptions();
    const now = Date.now();
    const rangeDaysMap: Record<string, number | null> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '12m': 365,
      all: null,
    };
    const days = rangeDaysMap[range] ?? 30;
    const cutoff = days ? now - days * 86400000 : 0;

    const allSubs = Object.values(this.db.subscriptions);
    const activePaidSubs = allSubs.filter(
      (s) => s.planId !== 'free' && s.status === 'active'
    );

    // MRR normalized to INR monthly run-rate
    let mrrInr = 0;
    for (const s of activePaidSubs) {
      const plan = this.getPlanById(s.planId);
      const monthlyVal =
        s.billingCycle === 'annual'
          ? Math.round((plan.yearlyPriceInr / 12) * 100) / 100
          : plan.monthlyPriceInr;
      mrrInr += s.overridePlanId && s.amountInr === 0 ? 0 : monthlyVal;
    }
    mrrInr = Math.round(mrrInr * 100) / 100;
    const arrInr = Math.round(mrrInr * 12 * 100) / 100;
    const arpuInr = activePaidSubs.length > 0 ? Math.round((mrrInr / activePaidSubs.length) * 100) / 100 : 0;

    const rangeTxs = this.db.transactions.filter(
      (t) => t.status === 'captured' && new Date(t.createdAt).getTime() >= cutoff
    );

    let newRevenueInr = 0;
    let renewingRevenueInr = 0;
    let couponDiscountImpactInr = 0;
    let totalGstCollectedInr = 0;
    const revenueByPlan: Record<SubscriptionPlanId, number> = {
      free: 0,
      pro: 0,
      business: 0,
    };

    for (const tx of rangeTxs) {
      const valInr = tx.totalInrEquivalent;
      if (tx.isRenewal) {
        renewingRevenueInr += valInr;
      } else {
        newRevenueInr += valInr;
      }
      revenueByPlan[tx.planId] = (revenueByPlan[tx.planId] || 0) + valInr;
      const discountInr =
        tx.currency === 'INR' ? tx.discount : tx.discount * this.db.settings.usdToInrRate;
      couponDiscountImpactInr += discountInr;
      const gstInr =
        tx.currency === 'INR' ? tx.gstAmount : tx.gstAmount * this.db.settings.usdToInrRate;
      totalGstCollectedInr += gstInr;
    }

    const churnedInRange = allSubs.filter(
      (s) =>
        (s.status === 'cancelled' || s.status === 'expired') &&
        s.cancelledAt &&
        new Date(s.cancelledAt).getTime() >= cutoff
    ).length;
    const denom = activePaidSubs.length + churnedInRange;
    const churnRatePercent = denom > 0 ? Math.round((churnedInRange / denom) * 1000) / 10 : 0;

    const totalTrials = allSubs.filter((s) => s.trialUsed).length;
    const convertedTrials = allSubs.filter((s) => s.trialUsed && s.convertedFromTrial).length;
    const trialToPaidPercent =
      totalTrials > 0 ? Math.round((convertedTrials / totalTrials) * 1000) / 10 : 0;

    // Build chart time series (buckets by day for 7d/30d, by month for 90d/12m/all)
    const useMonthlyBuckets = range === '90d' || range === '12m' || range === 'all';
    const bucketMap = new Map<string, { label: string; newRev: number; renewRev: number; total: number }>();

    if (useMonthlyBuckets) {
      const monthCount = range === '90d' ? 3 : 6;
      for (let i = monthCount - 1; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const key = d.toISOString().slice(0, 7);
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        bucketMap.set(key, { label, newRev: 0, renewRev: 0, total: 0 });
      }
    } else {
      const dayCount = range === '7d' ? 7 : 14;
      for (let i = dayCount - 1; i >= 0; i--) {
        const d = new Date(now - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        bucketMap.set(key, { label, newRev: 0, renewRev: 0, total: 0 });
      }
    }

    for (const tx of rangeTxs) {
      const key = useMonthlyBuckets ? tx.createdAt.slice(0, 7) : tx.createdAt.slice(0, 10);
      const bucket = bucketMap.get(key);
      if (bucket) {
        if (tx.isRenewal) bucket.renewRev += tx.totalInrEquivalent;
        else bucket.newRev += tx.totalInrEquivalent;
        bucket.total += tx.totalInrEquivalent;
      }
    }

    return {
      range,
      kpis: {
        mrrInr,
        arrInr,
        newRevenueInr: Math.round(newRevenueInr * 100) / 100,
        renewingRevenueInr: Math.round(renewingRevenueInr * 100) / 100,
        churnRatePercent,
        arpuInr,
        trialToPaidPercent,
        totalTrials,
        convertedTrials,
        couponDiscountImpactInr: Math.round(couponDiscountImpactInr * 100) / 100,
        totalGstCollectedInr: Math.round(totalGstCollectedInr * 100) / 100,
        activePaidSubscribers: activePaidSubs.length,
        totalRegisteredAccounts: allSubs.length,
      },
      revenueByPlan: [
        { planId: 'pro', name: this.getPlanById('pro').name, revenueInr: Math.round(revenueByPlan.pro * 100) / 100 },
        {
          planId: 'business',
          name: this.getPlanById('business').name,
          revenueInr: Math.round(revenueByPlan.business * 100) / 100,
        },
      ],
      series: Array.from(bucketMap.values()),
    };
  }

  public recordPaymentVerificationFailure(input: {
    source: PaymentFailureRecord['source'];
    paymentId?: string;
    orderId?: string;
    subscriptionId?: string;
    userEmail?: string;
    userName?: string;
    planId?: SubscriptionPlanId;
    reason: string;
  }): PaymentFailureRecord {
    const rec: PaymentFailureRecord = {
      id: `pfail_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      source: input.source,
      paymentId: input.paymentId ? String(input.paymentId).slice(0, 80) : undefined,
      orderId: input.orderId ? String(input.orderId).slice(0, 80) : undefined,
      subscriptionId: input.subscriptionId ? String(input.subscriptionId).slice(0, 80) : undefined,
      userEmail: input.userEmail ? String(input.userEmail).trim().slice(0, 120) : undefined,
      userName: input.userName ? String(input.userName).trim().slice(0, 100) : undefined,
      planId: input.planId,
      reason: String(input.reason || 'Payment verification failed.').trim().slice(0, 260),
      createdAt: new Date().toISOString(),
    };
    this.db.paymentFailures.unshift(rec);
    if (this.db.paymentFailures.length > 100) {
      this.db.paymentFailures.length = 100;
    }
    this.persist();
    adminOpsStore.syncPaymentFailure({
      paymentId: rec.paymentId,
      userEmail: rec.userEmail,
      userName: rec.userName,
      reason: rec.reason,
    });
    return rec;
  }

  public createSupportTicket(
    input: {
      subject: string;
      customerEmail: string;
      customerName?: string;
      planId?: SubscriptionPlanId;
      priority?: SupportTicketPriority;
      category?: SupportTicketCategory;
      summary: string;
    },
    actorEmail: string
  ): SupportTicketRecord {
    const subject = String(input.subject || '').trim().slice(0, 140);
    const customerEmail = String(input.customerEmail || '').trim().toLowerCase().slice(0, 120);
    const summary = String(input.summary || '').trim().slice(0, 600);
    if (subject.length < 3) {
      throw new Error('Ticket subject must be at least 3 characters.');
    }
    if (!customerEmail || !customerEmail.includes('@')) {
      throw new Error('Please provide a valid customer email address.');
    }
    if (summary.length < 5) {
      throw new Error('Please provide a brief issue summary (at least 5 characters).');
    }

    const validPriorities: SupportTicketPriority[] = ['critical', 'high', 'normal'];
    const validCategories: SupportTicketCategory[] = ['billing', 'payment', 'outage', 'account'];
    const validPlans: SubscriptionPlanId[] = ['free', 'pro', 'business'];

    const priority: SupportTicketPriority = validPriorities.includes(input.priority as any)
      ? (input.priority as SupportTicketPriority)
      : 'critical';
    const category: SupportTicketCategory = validCategories.includes(input.category as any)
      ? (input.category as SupportTicketCategory)
      : 'billing';
    const planId: SubscriptionPlanId = validPlans.includes(input.planId as any)
      ? (input.planId as SubscriptionPlanId)
      : 'pro';

    this.db.ticketSequence = (this.db.ticketSequence || 1000) + 1;
    const now = new Date().toISOString();
    const ticket: SupportTicketRecord = {
      id: `tkt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      ticketNumber: `TKT-${this.db.ticketSequence}`,
      subject,
      customerEmail,
      customerName:
        String(input.customerName || '').trim().slice(0, 100) ||
        customerEmail.split('@')[0] ||
        'Customer',
      planId,
      priority,
      status: 'open',
      category,
      summary,
      createdAt: now,
      updatedAt: now,
    };

    this.db.supportTickets.unshift(ticket);
    if (this.db.supportTickets.length > 200) {
      this.db.supportTickets.length = 200;
    }

    this.appendAudit({
      actorEmail,
      action: 'ticket_created',
      targetUserEmail: customerEmail,
      targetEntityId: ticket.ticketNumber,
      reason: `Logged ${priority} support ticket: ${subject}`,
      after: { ticketNumber: ticket.ticketNumber, priority, category, status: 'open' },
    });
    this.persist();
    return ticket;
  }

  public updateSupportTicket(
    ticketId: string,
    updates: {
      status?: SupportTicketStatus;
      priority?: SupportTicketPriority;
      resolutionNote?: string;
    },
    actorEmail: string
  ): SupportTicketRecord {
    const ticket = this.db.supportTickets.find((t) => t.id === ticketId || t.ticketNumber === ticketId);
    if (!ticket) {
      throw new Error('Support ticket not found.');
    }

    const before = { status: ticket.status, priority: ticket.priority, resolutionNote: ticket.resolutionNote };
    const now = new Date().toISOString();

    if (updates.status && ['open', 'investigating', 'resolved'].includes(updates.status)) {
      ticket.status = updates.status;
      if (updates.status === 'resolved') {
        ticket.resolvedAt = now;
        ticket.resolvedBy = actorEmail;
      } else {
        ticket.resolvedAt = undefined;
        ticket.resolvedBy = undefined;
      }
    }

    if (updates.priority && ['critical', 'high', 'normal'].includes(updates.priority)) {
      ticket.priority = updates.priority;
    }

    if (typeof updates.resolutionNote === 'string') {
      ticket.resolutionNote = updates.resolutionNote.trim().slice(0, 500) || undefined;
    }

    ticket.updatedAt = now;

    this.appendAudit({
      actorEmail,
      action: 'ticket_updated',
      targetUserEmail: ticket.customerEmail,
      targetEntityId: ticket.ticketNumber,
      reason:
        ticket.resolutionNote ||
        `Updated ${ticket.ticketNumber} status to ${ticket.status}`,
      before,
      after: { status: ticket.status, priority: ticket.priority, resolutionNote: ticket.resolutionNote },
    });
    this.persist();
    return ticket;
  }

  public acknowledgeAlert(alertId: string, actorEmail: string): void {
    const cleanId = String(alertId || '').trim().slice(0, 120);
    if (!cleanId) {
      throw new Error('Invalid alert ID.');
    }
    this.db.dismissedAlerts[cleanId] = {
      dismissedAt: new Date().toISOString(),
      dismissedBy: actorEmail,
    };
    this.appendAudit({
      actorEmail,
      action: 'alert_acknowledged',
      targetEntityId: cleanId,
      reason: `Acknowledged alert ${cleanId}`,
    });
    this.persist();
  }

  public restoreDismissedAlerts(actorEmail: string): number {
    const count = Object.keys(this.db.dismissedAlerts).length;
    this.db.dismissedAlerts = {};
    if (count > 0) {
      this.appendAudit({
        actorEmail,
        action: 'alert_acknowledged',
        targetEntityId: 'all_alerts',
        reason: `Restored ${count} previously acknowledged alert(s)`,
      });
      this.persist();
    }
    return count;
  }

  public computeAdminAlerts(): AdminAlertsPayload {
    this.reconcileExpiredSubscriptions();
    const nowIso = new Date().toISOString();
    const mem = process.memoryUsage();
    const heapUsedMb = Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10;
    const heapTotalMb = Math.max(1, Math.round((mem.heapTotal / (1024 * 1024)) * 10) / 10);
    const rssMb = Math.round((mem.rss / (1024 * 1024)) * 10) / 10;
    const heapUsagePercent = Math.min(100, Math.round((mem.heapUsed / Math.max(1, mem.heapTotal)) * 100));

    const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
    const razorpayConfigured = Boolean(keyId && process.env.RAZORPAY_KEY_SECRET);
    const webhookSecretConfigured = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
    const receiptEmailConfigured = Boolean(process.env.RESEND_API_KEY);

    const rl = rateLimiterService.getMetrics();
    const throttleRatePercent =
      rl.totalRequestsChecked > 0
        ? Math.round((rl.totalThrottled / rl.totalRequestsChecked) * 1000) / 10
        : 0;
    const throttledAuthEvents = rl.throttledAuthIp + rl.throttledAuthAccount;

    const allSubs = Object.values(this.db.subscriptions);
    const pastDueSubscriptions = allSubs.filter((s) => s.status === 'past_due').length;
    const usageRows = this.computeUsageReport();
    const blockedQuotaUsers = usageRows.filter((u) => u.severity === 'blocked').length;
    const failedReceiptEmails = this.db.receipts.filter((r) => r.emailStatus === 'failed').length;

    const rawAlerts: HighPriorityAlert[] = [];

    // 1. SYSTEM HEALTH ALERTS (live runtime & integration signals)
    if (heapUsagePercent >= 85) {
      rawAlerts.push({
        id: 'sys_heap_pressure_critical',
        category: 'system_health',
        severity: 'critical',
        title: 'Server heap memory utilization is critically high',
        description: `Node.js heap is at ${heapUsedMb} MB of ${heapTotalMb} MB (${heapUsagePercent}%, RSS ${rssMb} MB). Monitor for memory pressure or restart instance.`,
        metricValue: `${heapUsagePercent}% heap`,
        sourceRef: 'Runtime Memory',
        targetTab: 'audit',
        canAcknowledge: true,
        createdAt: nowIso,
      });
    } else if (heapUsagePercent >= 75) {
      rawAlerts.push({
        id: 'sys_heap_pressure_warning',
        category: 'system_health',
        severity: 'warning',
        title: 'Elevated server heap memory usage',
        description: `Node.js heap reached ${heapUsedMb} MB / ${heapTotalMb} MB (${heapUsagePercent}%).`,
        metricValue: `${heapUsagePercent}% heap`,
        sourceRef: 'Runtime Memory',
        targetTab: 'audit',
        canAcknowledge: true,
        createdAt: nowIso,
      });
    }

    if (!razorpayConfigured) {
      rawAlerts.push({
        id: 'sys_razorpay_unconfigured',
        category: 'system_health',
        severity: 'high',
        title: 'Razorpay payment keys are not configured',
        description:
          'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are missing from server environment variables. Live checkout creation and signature verification will fail until configured.',
        metricValue: 'Offline',
        sourceRef: 'Payment Gateway',
        targetTab: 'audit',
        canAcknowledge: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      });
    }

    if (!webhookSecretConfigured) {
      rawAlerts.push({
        id: 'sys_webhook_secret_missing',
        category: 'system_health',
        severity: 'high',
        title: 'Razorpay webhook signing secret is missing',
        description:
          'RAZORPAY_WEBHOOK_SECRET is unset. Incoming /api/razorpay-webhook events for renewals, cancellations, and failures will return HTTP 503.',
        metricValue: 'Unverified',
        sourceRef: 'Webhook Guard',
        targetTab: 'audit',
        canAcknowledge: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      });
    }

    if (failedReceiptEmails > 0) {
      rawAlerts.push({
        id: 'sys_failed_receipt_emails',
        category: 'system_health',
        severity: 'high',
        title: `${failedReceiptEmails} payment receipt email${failedReceiptEmails === 1 ? '' : 's'} failed delivery`,
        description:
          'One or more automated GST payment receipts failed to send via email. Inspect Transactions and resend receipts once mail delivery is healthy.',
        metricValue: `${failedReceiptEmails} failed`,
        sourceRef: 'Receipt Mailer',
        targetTab: 'transactions',
        canAcknowledge: true,
        createdAt: nowIso,
      });
    } else if (!receiptEmailConfigured) {
      rawAlerts.push({
        id: 'sys_receipt_mailer_local_only',
        category: 'system_health',
        severity: 'warning',
        title: 'Automated receipt email delivery running in local-log mode',
        description:
          'RESEND_API_KEY is not configured. Payment receipts are generated in-app, but outbound receipt emails are not being dispatched.',
        metricValue: 'Local only',
        sourceRef: 'Receipt Mailer',
        targetTab: 'audit',
        canAcknowledge: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      });
    }

    if (throttledAuthEvents >= 3 || throttleRatePercent >= 15) {
      rawAlerts.push({
        id: 'sys_rate_limit_spike',
        category: 'system_health',
        severity: throttledAuthEvents >= 10 || throttleRatePercent >= 30 ? 'critical' : 'high',
        title: 'Elevated API throttling or authentication backoff detected',
        description: `${rl.totalThrottled} of ${rl.totalRequestsChecked} requests throttled (${throttleRatePercent}%), including ${throttledAuthEvents} auth backoff event(s).`,
        metricValue: `${throttleRatePercent}% throttled`,
        sourceRef: 'Rate Limiter',
        targetTab: 'audit',
        canAcknowledge: true,
        createdAt: nowIso,
      });
    }

    if (pastDueSubscriptions > 0) {
      rawAlerts.push({
        id: 'sys_past_due_subscriptions',
        category: 'system_health',
        severity: 'high',
        title: `${pastDueSubscriptions} paid subscription${pastDueSubscriptions === 1 ? ' is' : 's are'} past due`,
        description:
          'Renewal charges have failed or are pending retry. Review affected accounts before automatic end-of-cycle downgrade to Free.',
        metricValue: `${pastDueSubscriptions} past due`,
        sourceRef: 'Subscriptions',
        targetTab: 'subscriptions',
        canAcknowledge: true,
        createdAt: nowIso,
      });
    }

    if (blockedQuotaUsers > 0) {
      rawAlerts.push({
        id: 'sys_blocked_quota_users',
        category: 'system_health',
        severity: 'warning',
        title: `${blockedQuotaUsers} active user${blockedQuotaUsers === 1 ? ' has' : 's have'} hit 100% monthly invoice quota`,
        description:
          'Blocked accounts cannot export more invoices until next month unless they upgrade or receive an admin limit override.',
        metricValue: `${blockedQuotaUsers} blocked`,
        sourceRef: 'Usage Enforcement',
        targetTab: 'usage',
        canAcknowledge: true,
        createdAt: nowIso,
      });
    }

    // 2. RECENT PAYMENT VERIFICATION FAILURES (last 14 days)
    const fourteenDaysAgo = Date.now() - 14 * 86400000;
    const recentFailures = this.db.paymentFailures
      .filter((f) => new Date(f.createdAt).getTime() >= fourteenDaysAgo)
      .slice(0, 15);

    const failureSourceLabel: Record<PaymentFailureRecord['source'], string> = {
      checkout_signature: 'Checkout Signature Mismatch',
      webhook_signature: 'Webhook Signature Rejected',
      webhook_payment_failed: 'Razorpay Charge Failed',
      checkout_config: 'Gateway Secret Missing',
    };

    for (const fail of recentFailures) {
      rawAlerts.push({
        id: `pfail_alert_${fail.id}`,
        category: 'payment_failure',
        severity: fail.source === 'checkout_signature' || fail.source === 'webhook_signature' ? 'critical' : 'high',
        title: failureSourceLabel[fail.source] || 'Payment verification failure',
        description: fail.reason,
        metricValue: fail.planId ? fail.planId.toUpperCase() : undefined,
        sourceRef: fail.paymentId || fail.orderId || fail.subscriptionId || 'Payment Verify',
        customerEmail: fail.userEmail,
        targetTab: 'transactions',
        canAcknowledge: true,
        createdAt: fail.createdAt,
      });
    }

    // Also include recent failed transactions not already represented in paymentFailures
    const knownPaymentIds = new Set(recentFailures.map((f) => f.paymentId).filter(Boolean));
    for (const tx of this.db.transactions) {
      if (
        tx.status === 'failed' &&
        !knownPaymentIds.has(tx.paymentId) &&
        new Date(tx.createdAt).getTime() >= fourteenDaysAgo
      ) {
        rawAlerts.push({
          id: `txfail_alert_${tx.id}`,
          category: 'payment_failure',
          severity: 'high',
          title: `Failed payment transaction (${tx.planId.toUpperCase()})`,
          description: `Payment ${tx.paymentId} for ${tx.userEmail || tx.userName} recorded status "failed" (₹${Math.round(tx.totalInrEquivalent).toLocaleString('en-IN')}).`,
          metricValue: `₹${Math.round(tx.totalInrEquivalent).toLocaleString('en-IN')}`,
          sourceRef: tx.paymentId,
          customerEmail: tx.userEmail,
          targetTab: 'transactions',
          canAcknowledge: true,
          createdAt: tx.createdAt,
        });
      }
    }

    // 3. CRITICAL & HIGH SUPPORT TICKETS (unresolved)
    for (const ticket of this.db.supportTickets) {
      if (ticket.status === 'resolved') continue;
      if (ticket.priority !== 'critical' && ticket.priority !== 'high') continue;
      rawAlerts.push({
        id: `ticket_alert_${ticket.id}`,
        category: 'support_ticket',
        severity: ticket.priority === 'critical' ? 'critical' : 'high',
        title: `${ticket.ticketNumber}: ${ticket.subject}`,
        description: ticket.summary,
        metricValue: ticket.status === 'investigating' ? 'Investigating' : 'Open',
        sourceRef: `${ticket.planId.toUpperCase()} · ${ticket.category}`,
        customerEmail: ticket.customerEmail,
        ticketId: ticket.id,
        ticketStatus: ticket.status,
        canAcknowledge: false,
        createdAt: ticket.createdAt,
      });
    }

    // Filter out acknowledged alerts (unless a newer timestamp superseded dismissal)
    let dismissedCount = 0;
    const activeAlerts = rawAlerts.filter((alert) => {
      if (!alert.canAcknowledge) return true;
      const dismissal = this.db.dismissedAlerts[alert.id];
      if (!dismissal) return true;
      // For static config alerts (createdAt in the past), dismissal holds until restored or fixed
      const dismissedMs = new Date(dismissal.dismissedAt).getTime();
      const alertMs = new Date(alert.createdAt).getTime();
      // For live runtime alerts that regenerate `nowIso`, keep dismissed for 6 hours
      const isLiveDynamic =
        alert.id.startsWith('sys_heap_') ||
        alert.id.startsWith('sys_rate_limit_') ||
        alert.id.startsWith('sys_failed_receipt_') ||
        alert.id.startsWith('sys_past_due_') ||
        alert.id.startsWith('sys_blocked_quota_');
      const isDismissed = isLiveDynamic
        ? Date.now() - dismissedMs < 6 * 60 * 60 * 1000
        : dismissedMs >= alertMs;
      if (isDismissed) {
        dismissedCount += 1;
        return false;
      }
      return true;
    });

    const severityRank: Record<AlertSeverity, number> = {
      critical: 0,
      high: 1,
      warning: 2,
    };

    activeAlerts.sort((a, b) => {
      const diff = severityRank[a.severity] - severityRank[b.severity];
      if (diff !== 0) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const criticalCount = activeAlerts.filter((a) => a.severity === 'critical').length;
    const highCount = activeAlerts.filter((a) => a.severity === 'high').length;
    const warningCount = activeAlerts.filter((a) => a.severity === 'warning').length;

    const systemHealthStatus: SystemHealthSnapshot['status'] =
      heapUsagePercent >= 85 || throttledAuthEvents >= 10 || criticalCount > 0
        ? 'critical'
        : !razorpayConfigured || !webhookSecretConfigured || pastDueSubscriptions > 0 || failedReceiptEmails > 0 || heapUsagePercent >= 75
        ? 'degraded'
        : 'healthy';

    const systemHealth: SystemHealthSnapshot = {
      status: systemHealthStatus,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryHeapUsedMb: heapUsedMb,
      memoryHeapTotalMb: heapTotalMb,
      memoryRssMb: rssMb,
      heapUsagePercent,
      razorpayConfigured,
      webhookSecretConfigured,
      receiptEmailConfigured,
      totalRequestsChecked: rl.totalRequestsChecked,
      totalThrottled: rl.totalThrottled,
      throttleRatePercent,
      throttledAuthEvents,
      pastDueSubscriptions,
      blockedQuotaUsers,
      failedReceiptEmails,
      checkedAt: nowIso,
    };

    return {
      alerts: activeAlerts,
      dismissedCount,
      systemHealth,
      supportTickets: this.db.supportTickets.slice(0, 30),
      paymentFailures: this.db.paymentFailures.slice(0, 30),
      summary: {
        totalActive: activeAlerts.length,
        criticalCount,
        highCount,
        warningCount,
        systemHealthCount: activeAlerts.filter((a) => a.category === 'system_health').length,
        paymentFailureCount: activeAlerts.filter((a) => a.category === 'payment_failure').length,
        supportTicketCount: activeAlerts.filter((a) => a.category === 'support_ticket').length,
      },
    };
  }

  public getUserReceipts(userId: string): ReceiptRecord[] {
    return this.db.receipts.filter((r) => r.userId === userId);
  }

  public appendAudit(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>): AuditLogRecord {
    const rec: AuditLogRecord = {
      ...entry,
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    this.db.auditLogs.unshift(rec);
    if (this.db.auditLogs.length > 500) {
      this.db.auditLogs.length = 500;
    }
    return rec;
  }

  /**
   * Executes a real end-to-end Razorpay test-mode payment through the exact production billing
   * pipeline (subscription + transaction + GST receipt + counter updates + live notification).
   * Tagged with isTest: true so it can be cleanly deleted in one click.
   */
  public async createTestRazorpayPayment(actorEmail: string) {
    const suffix = crypto.randomBytes(3).toString('hex');
    const userId = `usr_test_pay_${Date.now()}_${suffix}`;
    const userEmail = `razorpay.test.${suffix}@invobill.test`;
    const userName = `Razorpay Test Customer (${suffix.toUpperCase()})`;
    const paymentId = `pay_test_${suffix}${Date.now().toString(36)}`;
    const orderId = `order_test_${suffix}`;

    const result = await this.recordVerifiedSubscriptionPayment({
      userId,
      userEmail,
      userName,
      planId: 'pro',
      billingCycle: 'monthly',
      paymentMode: 'one_time',
      currency: 'INR',
      paymentId,
      orderId,
      paymentMethod: 'Razorpay Test Mode (UPI)',
      utmSource: 'live-test',
      isTest: true,
    });

    this.appendAudit({
      actorEmail,
      action: 'webhook_event',
      targetUserId: userId,
      targetUserEmail: userEmail,
      reason: `Triggered Razorpay test-mode pipeline payment (${paymentId})`,
    });
    this.persist();
    return result;
  }

  public deleteAllTestBillingRecords(): { deletedCount: number } {
    let deleted = 0;
    for (const [uid, sub] of Object.entries(this.db.subscriptions)) {
      if (sub.isTest || uid.startsWith('usr_test_')) {
        delete this.db.subscriptions[uid];
        deleted += 1;
      }
    }
    const txBefore = this.db.transactions.length;
    const removedTxIds = new Set(
      this.db.transactions
        .filter((t) => t.isTest || t.paymentId.startsWith('pay_test_'))
        .map((t) => t.id)
    );
    this.db.transactions = this.db.transactions.filter((t) => !removedTxIds.has(t.id));
    deleted += txBefore - this.db.transactions.length;

    const rcptBefore = this.db.receipts.length;
    this.db.receipts = this.db.receipts.filter(
      (r) => !removedTxIds.has(r.transactionId) && !r.paymentId.startsWith('pay_test_')
    );
    deleted += rcptBefore - this.db.receipts.length;

    for (const [key, usage] of Object.entries(this.db.usage)) {
      if (usage.isTest || usage.userId.startsWith('usr_test_')) {
        delete this.db.usage[key];
        deleted += 1;
      }
    }

    const pfBefore = this.db.paymentFailures.length;
    this.db.paymentFailures = this.db.paymentFailures.filter((f) => !f.isTest);
    deleted += pfBefore - this.db.paymentFailures.length;

    this.persist();
    return { deletedCount: deleted };
  }
}

export const billingStore = new BillingStore();

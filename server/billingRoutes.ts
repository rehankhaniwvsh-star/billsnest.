import express from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { billingStore } from './billingStore';
import {
  buildGuestFingerprint,
  extractAdminActor,
  extractRequestUser,
} from './firebaseTokenAuth';
import type {
  BillingCycle,
  PaymentMode,
  PlanCurrency,
  SubscriptionPlanId,
  TransactionStatus,
} from './billingTypes';

export interface RawBodyRequest extends express.Request {
  rawBody?: Buffer;
}

function getRazorpayClient(): { client: Razorpay; keyId: string; keySecret: string } | null {
  const keyId = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
}

function escapeCsvCell(val: unknown): string {
  const str = val === undefined || val === null ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function createBillingRouter(): express.Router {
  const router = express.Router();

  // ------------------------------------------------------------------
  // 1. PUBLIC PLAN CATALOG & LAUNCH OFFER
  // ------------------------------------------------------------------
  router.get('/plans', (_req, res) => {
    const plans = billingStore.getPlans(false);
    const activeLaunchOffer = billingStore.getActiveLaunchOffer();
    const settings = billingStore.getSettings();
    res.json({
      success: true,
      plans,
      activeLaunchOffer,
      gst: {
        rate: settings.gstRate,
        pricesInclusiveOfGst: settings.pricesInclusiveOfGst,
      },
    });
  });

  // ------------------------------------------------------------------
  // 2. USER ENTITLEMENTS, USAGE & SERVER-SIDE EXPORT ENFORCEMENT
  // ------------------------------------------------------------------
  router.get('/billing/me', async (req, res) => {
    try {
      const fbUser = await extractRequestUser(req);
      const isGuest = !fbUser;
      const userId = fbUser ? fbUser.uid : buildGuestFingerprint(req);
      const userEmail = fbUser?.email || '';
      const userName = fbUser?.name || 'Guest';

      const entitlements = billingStore.computeEffectiveEntitlements(
        userId,
        userEmail,
        userName,
        isGuest
      );
      const receipts = isGuest ? [] : billingStore.getUserReceipts(userId);

      res.json({
        success: true,
        isGuest,
        entitlements,
        receipts,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Unable to fetch billing entitlements.',
      });
    }
  });

  // Server-side invoice export gate (counts usage per calendar month, blocks at 100%, warns at 80%)
  router.post('/billing/authorize-export', async (req, res) => {
    try {
      const fbUser = await extractRequestUser(req);
      const isGuest = !fbUser;
      const userId = fbUser ? fbUser.uid : buildGuestFingerprint(req);
      const userEmail = fbUser?.email || '';
      const userName = fbUser?.name || 'Guest';

      const result = billingStore.authorizeAndConsumeInvoiceExport(
        userId,
        userEmail,
        userName,
        isGuest
      );

      if (!result.allowed) {
        return res.status(403).json({
          success: false,
          allowed: false,
          code: 'MONTHLY_LIMIT_REACHED',
          error: result.message,
          entitlements: result.entitlements,
        });
      }

      return res.json({
        success: true,
        allowed: true,
        warning: result.message || null,
        entitlements: result.entitlements,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        allowed: false,
        error: err?.message || 'Unable to authorize invoice export.',
      });
    }
  });

  // ------------------------------------------------------------------
  // 3. 7-DAY PRO TRIAL (NO CARD REQUIRED, ONE PER USER)
  // ------------------------------------------------------------------
  router.post('/billing/start-trial', async (req, res) => {
    try {
      const fbUser = await extractRequestUser(req);
      if (!fbUser) {
        return res.status(401).json({
          success: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in with Google or email to start your 7-day free Pro trial.',
        });
      }

      const result = billingStore.startProTrial(fbUser.uid, fbUser.email, fbUser.name);
      return res.json({
        success: true,
        message: `Your ${result.entitlements.trialDays}-day free Pro trial is now active — no card required!`,
        subscription: result.subscription,
        entitlements: result.entitlements,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Unable to start Pro trial.',
      });
    }
  });

  // ------------------------------------------------------------------
  // 4. COUPON & LAUNCH OFFER VALIDATION
  // ------------------------------------------------------------------
  router.post('/billing/validate-coupon', async (req, res) => {
    try {
      const fbUser = await extractRequestUser(req);
      const {
        planId,
        billingCycle = 'monthly',
        currency = 'INR',
        couponCode = '',
        applyLaunchOffer = true,
      } = req.body || {};

      if (planId !== 'pro' && planId !== 'business') {
        return res.status(400).json({
          success: false,
          error: 'Please choose Pro or Business plan.',
        });
      }

      const pricing = billingStore.calculateCheckoutPricing({
        planId,
        billingCycle: billingCycle === 'annual' ? 'annual' : 'monthly',
        currency: currency === 'USD' ? 'USD' : 'INR',
        couponCode: typeof couponCode === 'string' ? couponCode : '',
        applyLaunchOffer: Boolean(applyLaunchOffer),
        userId: fbUser?.uid,
      });

      return res.json({
        success: true,
        pricing: {
          baseAmount: pricing.baseAmount,
          discountAmount: pricing.discountAmount,
          taxableAmount: pricing.taxableAmount,
          gstRate: pricing.gstRate,
          gstAmount: pricing.gstAmount,
          finalTotal: pricing.finalTotal,
          appliedCoupon: pricing.appliedCoupon || null,
          appliedLaunchOffer: pricing.appliedLaunchOffer || null,
          discountLabel: pricing.discountLabel || null,
        },
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Invalid coupon code.',
      });
    }
  });

  // ------------------------------------------------------------------
  // 5. RAZORPAY CHECKOUT (AUTO-RENEW SUBSCRIPTION OR ONE-TIME ORDER)
  // ------------------------------------------------------------------
  router.post('/billing/create-checkout', async (req, res) => {
    const rzpBundle = getRazorpayClient();
    if (!rzpBundle) {
      return res.status(503).json({
        success: false,
        code: 'RAZORPAY_AUTH_MISSING',
        error:
          'Razorpay credentials are not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your environment variables and redeploy.',
      });
    }

    try {
      const fbUser = await extractRequestUser(req);
      const {
        planId,
        billingCycle = 'monthly',
        currency = 'INR',
        paymentMode = 'one_time',
        couponCode = '',
        applyLaunchOffer = true,
        customerName = '',
        customerEmail = '',
      } = req.body || {};

      if (planId !== 'pro' && planId !== 'business') {
        return res.status(400).json({
          success: false,
          error: 'Only Pro and Business plans require payment.',
        });
      }

      const cleanCycle: BillingCycle = billingCycle === 'annual' ? 'annual' : 'monthly';
      const cleanCurrency: PlanCurrency = currency === 'USD' ? 'USD' : 'INR';
      const cleanMode: PaymentMode =
        paymentMode === 'subscription' ? 'subscription' : 'one_time';

      const pricing = billingStore.calculateCheckoutPricing({
        planId,
        billingCycle: cleanCycle,
        currency: cleanCurrency,
        couponCode: typeof couponCode === 'string' ? couponCode : '',
        applyLaunchOffer: Boolean(applyLaunchOffer),
        userId: fbUser?.uid,
      });

      const amountMinor = Math.max(100, Math.round(pricing.finalTotal * 100));
      const notes = {
        type: 'navobill_plan',
        planId,
        billingCycle: cleanCycle,
        paymentMode: cleanMode,
        userId: fbUser?.uid || 'guest',
        userEmail: fbUser?.email || String(customerEmail || ''),
        userName: fbUser?.name || String(customerName || ''),
        couponCode: pricing.appliedCoupon?.code || '',
        launchOfferId: pricing.appliedLaunchOffer?.id || '',
      };

      if (cleanMode === 'subscription') {
        // Create a Razorpay Plan matching the current server-calculated amount & cadence, then a Subscription
        const rzpPlan = await (rzpBundle.client.plans as any).create({
          period: cleanCycle === 'annual' ? 'yearly' : 'monthly',
          interval: 1,
          item: {
            name: `Navobill ${pricing.plan.name} (${cleanCycle === 'annual' ? 'Annual' : 'Monthly'})`,
            amount: amountMinor,
            currency: cleanCurrency,
            description: `Navobill ${pricing.plan.name} auto-renewing subscription`,
          },
          notes,
        });

        const rzpSub = await (rzpBundle.client.subscriptions as any).create({
          plan_id: rzpPlan.id,
          total_count: cleanCycle === 'annual' ? 5 : 60,
          quantity: 1,
          customer_notify: 1,
          notes,
        });

        return res.json({
          success: true,
          mode: 'subscription',
          subscription_id: rzpSub.id,
          razorpay_plan_id: rzpPlan.id,
          amount: amountMinor,
          currency: cleanCurrency,
          key_id: rzpBundle.keyId,
          pricing,
        });
      }

      // One-time order (UPI, cards, netbanking)
      const receiptRef = `sub_${planId}_${cleanCycle}_${Date.now()}`.slice(0, 38);
      const order = await rzpBundle.client.orders.create({
        amount: amountMinor,
        currency: cleanCurrency,
        receipt: receiptRef,
        notes,
      });

      return res.json({
        success: true,
        mode: 'one_time',
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: rzpBundle.keyId,
        pricing,
      });
    } catch (err: any) {
      const status = err?.statusCode === 401 ? 401 : 400;
      return res.status(status).json({
        success: false,
        error:
          err?.error?.description ||
          err?.message ||
          'Unable to create Razorpay checkout session.',
      });
    }
  });

  router.post('/billing/verify-checkout', async (req, res) => {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      billingStore.recordPaymentVerificationFailure({
        source: 'checkout_config',
        paymentId: req.body?.razorpay_payment_id,
        orderId: req.body?.razorpay_order_id,
        subscriptionId: req.body?.razorpay_subscription_id,
        userEmail: req.body?.customerEmail,
        userName: req.body?.customerName,
        planId: req.body?.planId === 'business' ? 'business' : 'pro',
        reason: 'Razorpay secret key is not configured on the server during payment verification.',
      });
      return res.status(503).json({
        success: false,
        code: 'RAZORPAY_AUTH_MISSING',
        error: 'Razorpay secret key is not configured on the server.',
      });
    }

    try {
      const fbUser = await extractRequestUser(req);
      const {
        paymentMode = 'one_time',
        razorpay_payment_id,
        razorpay_order_id,
        razorpay_subscription_id,
        razorpay_signature,
        planId,
        billingCycle = 'monthly',
        currency = 'INR',
        couponCode = '',
        launchOfferId = '',
        customerName = '',
        customerEmail = '',
      } = req.body || {};

      if (!razorpay_payment_id || !razorpay_signature) {
        billingStore.recordPaymentVerificationFailure({
          source: 'checkout_signature',
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id,
          subscriptionId: razorpay_subscription_id,
          userEmail: fbUser?.email || customerEmail,
          userName: fbUser?.name || customerName,
          planId: planId === 'business' ? 'business' : 'pro',
          reason: 'Missing Razorpay payment ID or signature parameters in verification request.',
        });
        return res.status(400).json({
          success: false,
          error: 'Missing Razorpay payment verification parameters.',
        });
      }

      const payloadToSign =
        paymentMode === 'subscription'
          ? `${razorpay_payment_id}|${razorpay_subscription_id}`
          : `${razorpay_order_id}|${razorpay_payment_id}`;

      const expectedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(payloadToSign)
        .digest('hex');

      const expectedBuf = Buffer.from(expectedSignature, 'utf8');
      const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');
      const valid =
        expectedBuf.length === actualBuf.length &&
        crypto.timingSafeEqual(expectedBuf, actualBuf);

      if (!valid) {
        billingStore.recordPaymentVerificationFailure({
          source: 'checkout_signature',
          paymentId: String(razorpay_payment_id),
          orderId: razorpay_order_id ? String(razorpay_order_id) : undefined,
          subscriptionId: razorpay_subscription_id ? String(razorpay_subscription_id) : undefined,
          userEmail: fbUser?.email || String(customerEmail || ''),
          userName: fbUser?.name || String(customerName || ''),
          planId: planId === 'business' ? 'business' : 'pro',
          reason: 'HMAC-SHA256 payment signature mismatch during checkout verification.',
        });
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'Payment signature verification failed. Payment not confirmed.',
        });
      }

      const userId = fbUser?.uid || `cust_${razorpay_payment_id}`;
      const userEmail = fbUser?.email || String(customerEmail || '');
      const userName = fbUser?.name || String(customerName || 'Navobill Customer');

      const record = await billingStore.recordVerifiedSubscriptionPayment({
        userId,
        userEmail,
        userName,
        planId: planId === 'business' ? 'business' : 'pro',
        billingCycle: billingCycle === 'annual' ? 'annual' : 'monthly',
        paymentMode: paymentMode === 'subscription' ? 'subscription' : 'one_time',
        currency: currency === 'USD' ? 'USD' : 'INR',
        paymentId: String(razorpay_payment_id),
        orderId: razorpay_order_id ? String(razorpay_order_id) : undefined,
        subscriptionId: razorpay_subscription_id ? String(razorpay_subscription_id) : undefined,
        couponCode: typeof couponCode === 'string' && couponCode ? couponCode : undefined,
        launchOfferId: typeof launchOfferId === 'string' && launchOfferId ? launchOfferId : undefined,
      });

      return res.json({
        success: true,
        verified: true,
        transaction: record.transaction,
        receipt: record.receipt,
        subscription: record.subscription,
        entitlements: record.entitlements,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to verify and activate subscription.',
      });
    }
  });

  // ------------------------------------------------------------------
  // 6. RAZORPAY WEBHOOK (RAW-BODY HMAC-SHA256 VERIFICATION)
  // ------------------------------------------------------------------
  router.post('/razorpay-webhook', async (req: RawBodyRequest, res) => {
    const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      return res.status(503).json({
        success: false,
        error: 'RAZORPAY_WEBHOOK_SECRET is not configured in environment variables.',
      });
    }

    const signature = String(req.headers['x-razorpay-signature'] || '');
    if (!signature) {
      return res.status(400).json({
        success: false,
        error: 'Missing X-Razorpay-Signature header.',
      });
    }

    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}), 'utf8');
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');
    const valid =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!valid) {
      billingStore.recordPaymentVerificationFailure({
        source: 'webhook_signature',
        paymentId: req.body?.payload?.payment?.entity?.id,
        subscriptionId: req.body?.payload?.subscription?.entity?.id,
        reason: `Rejected incoming Razorpay webhook (${String(req.body?.event || 'unknown')}) due to invalid X-Razorpay-Signature.`,
      });
      return res.status(400).json({
        success: false,
        error: 'Invalid Razorpay webhook signature.',
      });
    }

    try {
      const outcome = await billingStore.handleRazorpayWebhookEvent(req.body);
      return res.status(200).json({
        success: true,
        ...outcome,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Webhook processing error.',
      });
    }
  });

  // ------------------------------------------------------------------
  // 7. OWNER-GATED ADMIN BILLING ROUTES (/api/admin/billing/*)
  // ------------------------------------------------------------------
  const requireAdmin: express.RequestHandler = async (req, res, next) => {
    const check = await extractAdminActor(req);
    if (!check.authorized) {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_FORBIDDEN',
        error: 'Owner admin authentication required (Google sign-in as owner or verified Admin PIN).',
      });
    }
    (req as any).adminActorEmail = check.actorEmail;
    next();
  };

  router.get('/admin/billing/overview', requireAdmin, (req, res) => {
    const rangeParam = String(req.query.range || '30d');
    const validRange = (['7d', '30d', '90d', '12m', 'all'].includes(rangeParam)
      ? rangeParam
      : '30d') as '7d' | '30d' | '90d' | '12m' | 'all';

    const db = billingStore.getDatabaseSnapshot();
    const subscriptions = Object.values(db.subscriptions).map((sub) => {
      const ent = billingStore.computeEffectiveEntitlements(
        sub.userId,
        sub.userEmail,
        sub.userName,
        false
      );
      return {
        ...sub,
        effectivePlanId: ent.effectivePlanId,
        invoicesUsedThisMonth: ent.invoicesUsedThisMonth,
        effectiveMonthlyLimit: ent.maxInvoicesPerMonth,
        usagePercent: ent.usagePercent,
      };
    });

    res.json({
      success: true,
      plans: billingStore.getPlans(true),
      subscriptions,
      transactions: db.transactions,
      coupons: db.coupons,
      launchOffers: db.launchOffers,
      receipts: db.receipts,
      auditLogs: db.auditLogs,
      settings: db.settings,
      usageReport: billingStore.computeUsageReport(),
      analytics: billingStore.computeRevenueAnalytics(validRange),
      alertsPayload: billingStore.computeAdminAlerts(),
    });
  });

  router.get('/admin/billing/analytics', requireAdmin, (req, res) => {
    const rangeParam = String(req.query.range || '30d');
    const validRange = (['7d', '30d', '90d', '12m', 'all'].includes(rangeParam)
      ? rangeParam
      : '30d') as '7d' | '30d' | '90d' | '12m' | 'all';
    res.json({
      success: true,
      analytics: billingStore.computeRevenueAnalytics(validRange),
    });
  });

  router.put('/admin/billing/plans/:planId', requireAdmin, (req, res) => {
    try {
      const planId = req.params.planId as SubscriptionPlanId;
      if (!['free', 'pro', 'business'].includes(planId)) {
        return res.status(400).json({ success: false, error: 'Invalid plan ID.' });
      }
      const actorEmail = (req as any).adminActorEmail;
      const { reason, ...planUpdates } = req.body || {};
      const updated = billingStore.updatePlan(
        planId,
        planUpdates,
        actorEmail,
        typeof reason === 'string' && reason.trim() ? reason.trim() : `Updated ${planId} plan in Admin UI`
      );
      return res.json({ success: true, plan: updated, plans: billingStore.getPlans(true) });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update plan.' });
    }
  });

  router.post('/admin/billing/subscriptions/:userId/action', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const {
        action,
        reason,
        planId,
        billingCycle,
        extendDays,
        overrideMonthlyLimit,
        userEmail,
        userName,
      } = req.body || {};

      const result = billingStore.performAdminSubscriptionAction({
        userId: req.params.userId,
        userEmail,
        userName,
        action,
        reason,
        actorEmail,
        planId,
        billingCycle,
        extendDays,
        overrideMonthlyLimit,
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Action failed.' });
    }
  });

  router.patch('/admin/billing/transactions/:txId/refund-note', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const { refundNote = '', status, refundedAmount } = req.body || {};
      const updated = billingStore.updateTransactionRefundNote({
        transactionId: req.params.txId,
        refundNote: String(refundNote),
        status: status as TransactionStatus | undefined,
        refundedAmount: typeof refundedAmount === 'number' ? refundedAmount : undefined,
        actorEmail,
      });
      return res.json({ success: true, transaction: updated });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Failed to update transaction.' });
    }
  });

  router.post('/admin/billing/transactions/:txId/resend-receipt', requireAdmin, async (req, res) => {
    try {
      const receipt = await billingStore.resendReceipt(req.params.txId);
      return res.json({ success: true, receipt });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to resend receipt.' });
    }
  });

  router.get('/admin/billing/transactions/export.csv', requireAdmin, (_req, res) => {
    const db = billingStore.getDatabaseSnapshot();
    const headers = [
      'Receipt Number',
      'Payment ID',
      'Order ID',
      'Subscription ID',
      'User Email',
      'User Name',
      'Plan',
      'Cycle',
      'Payment Mode',
      'Currency',
      'Subtotal',
      'Discount',
      'Taxable Amount',
      'GST Rate (%)',
      'GST Amount',
      'Total Paid',
      'Coupon Code',
      'Status',
      'Refund Note',
      'Date',
    ];
    const lines = [
      headers.join(','),
      ...db.transactions.map((t) =>
        [
          t.receiptNumber,
          t.paymentId,
          t.orderId || '',
          t.subscriptionId || '',
          t.userEmail,
          t.userName,
          t.planId,
          t.billingCycle,
          t.paymentMode,
          t.currency,
          t.subtotal,
          t.discount,
          t.taxableAmount,
          t.gstRate,
          t.gstAmount,
          t.total,
          t.couponCode || '',
          t.status,
          t.refundNote || '',
          t.createdAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="navobill-transactions-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(lines.join('\n'));
  });

  // Coupons CRUD
  router.post('/admin/billing/coupons', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const coupon = billingStore.saveCoupon(req.body, actorEmail);
      return res.status(201).json({ success: true, coupon, coupons: billingStore.getAllCoupons() });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to save coupon.' });
    }
  });

  router.put('/admin/billing/coupons/:id', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const coupon = billingStore.saveCoupon({ ...req.body, id: req.params.id }, actorEmail);
      return res.json({ success: true, coupon, coupons: billingStore.getAllCoupons() });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update coupon.' });
    }
  });

  router.delete('/admin/billing/coupons/:id', requireAdmin, (req, res) => {
    const actorEmail = (req as any).adminActorEmail;
    billingStore.deleteCoupon(req.params.id, actorEmail);
    return res.json({ success: true, coupons: billingStore.getAllCoupons() });
  });

  // Launch Offers CRUD
  router.post('/admin/billing/launch-offers', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const offer = billingStore.saveLaunchOffer(req.body, actorEmail);
      return res.status(201).json({
        success: true,
        offer,
        launchOffers: billingStore.getAllLaunchOffers(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to save launch offer.' });
    }
  });

  router.put('/admin/billing/launch-offers/:id', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const offer = billingStore.saveLaunchOffer({ ...req.body, id: req.params.id }, actorEmail);
      return res.json({
        success: true,
        offer,
        launchOffers: billingStore.getAllLaunchOffers(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update launch offer.' });
    }
  });

  router.delete('/admin/billing/launch-offers/:id', requireAdmin, (req, res) => {
    const actorEmail = (req as any).adminActorEmail;
    billingStore.deleteLaunchOffer(req.params.id, actorEmail);
    return res.json({ success: true, launchOffers: billingStore.getAllLaunchOffers() });
  });

  // Billing & GST Settings
  router.put('/admin/billing/settings', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const settings = billingStore.updateSettings(req.body || {}, actorEmail);
      return res.json({ success: true, settings });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update settings.' });
    }
  });

  // High-Priority Alerts & Critical Support Tickets
  router.get('/admin/billing/alerts', requireAdmin, (_req, res) => {
    return res.json({
      success: true,
      alertsPayload: billingStore.computeAdminAlerts(),
    });
  });

  router.post('/admin/billing/alerts/:alertId/acknowledge', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      billingStore.acknowledgeAlert(req.params.alertId, actorEmail);
      return res.json({
        success: true,
        alertsPayload: billingStore.computeAdminAlerts(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to acknowledge alert.' });
    }
  });

  router.post('/admin/billing/alerts/restore', requireAdmin, (req, res) => {
    const actorEmail = (req as any).adminActorEmail;
    const restoredCount = billingStore.restoreDismissedAlerts(actorEmail);
    return res.json({
      success: true,
      restoredCount,
      alertsPayload: billingStore.computeAdminAlerts(),
    });
  });

  router.post('/admin/billing/tickets', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const ticket = billingStore.createSupportTicket(req.body || {}, actorEmail);
      return res.status(201).json({
        success: true,
        ticket,
        alertsPayload: billingStore.computeAdminAlerts(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to create support ticket.' });
    }
  });

  router.patch('/admin/billing/tickets/:ticketId', requireAdmin, (req, res) => {
    try {
      const actorEmail = (req as any).adminActorEmail;
      const ticket = billingStore.updateSupportTicket(req.params.ticketId, req.body || {}, actorEmail);
      return res.json({
        success: true,
        ticket,
        alertsPayload: billingStore.computeAdminAlerts(),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update support ticket.' });
    }
  });

  return router;
}

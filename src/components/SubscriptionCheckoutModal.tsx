import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Check,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Sparkles,
  Tag,
  RefreshCw,
  Zap,
  Printer,
} from 'lucide-react';
import {
  BillingCycle,
  PlanCurrency,
  SubscriptionPlanId,
} from '../types';
import type {
  CheckoutPricingPreview,
  PaymentMode,
  ReceiptRecord,
} from '../types/billing';
import {
  formatPlanCurrency,
  getPlanPrice,
} from '../data/subscriptionPlans';
import { useAuth } from '../context/AuthContext';
import { useBilling } from '../context/BillingContext';
import { billingApi } from '../services/billingApi';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: unknown) => void) => void;
    };
  }
}

export interface InvoiceCheckoutPayload {
  invoiceNumber: string;
  clientName: string;
  clientEmail?: string;
  amountMajor: number;
  currency: PlanCurrency;
  businessName: string;
  onPaymentVerified: (paymentId: string, orderId: string) => void;
}

interface SubscriptionCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPlan?: SubscriptionPlanId;
  initialCycle?: BillingCycle;
  initialCurrency?: PlanCurrency;
  invoiceCheckout?: InvoiceCheckoutPayload | null;
}

export const SubscriptionCheckoutModal: React.FC<SubscriptionCheckoutModalProps> = ({
  isOpen,
  onClose,
  initialPlan = 'pro',
  initialCycle = 'monthly',
  initialCurrency = 'INR',
  invoiceCheckout = null,
}) => {
  const { currentUser, isAuthenticated, openAuthModal, upgradePlan } = useAuth();
  const { plans, activeLaunchOffer, entitlements, refreshBilling, startFreeTrial } = useBilling();

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>(
    initialPlan === 'free' ? 'pro' : initialPlan
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);
  const [currency, setCurrency] = useState<PlanCurrency>(initialCurrency);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('one_time');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [applyLaunchOffer, setApplyLaunchOffer] = useState(true);
  const [couponStatus, setCouponStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [pricingPreview, setPricingPreview] = useState<CheckoutPricingPreview | null>(null);

  const [customerName, setCustomerName] = useState<string>(currentUser?.name || '');
  const [customerEmail, setCustomerEmail] = useState<string>(currentUser?.email || '');

  const [isProcessing, setIsProcessing] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifiedReceipt, setVerifiedReceipt] = useState<{
    orderId?: string;
    subscriptionId?: string;
    paymentId: string;
    title: string;
    amountFormatted: string;
    receiptRecord?: ReceiptRecord;
  } | null>(null);

  const isInvoiceMode = !!invoiceCheckout;
  const paidPlans = plans.filter((p) => p.id !== 'free' && p.active);
  const planDef =
    paidPlans.find((p) => p.id === selectedPlan) ||
    paidPlans[0] ||
    plans.find((p) => p.id === 'pro') ||
    plans[0];

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPlan(initialPlan === 'free' ? 'pro' : initialPlan);
    setBillingCycle(initialCycle);
    setCurrency(initialCurrency);
    setPaymentMode('one_time');
    setCouponInput('');
    setAppliedCouponCode('');
    setCouponStatus(null);
    setApplyLaunchOffer(true);
    setCustomerName(invoiceCheckout?.clientName || currentUser?.name || '');
    setCustomerEmail(invoiceCheckout?.clientEmail || currentUser?.email || '');
    setErrorMsg(null);
    setVerifiedReceipt(null);
    setIsProcessing(false);
  }, [isOpen, initialPlan, initialCycle, initialCurrency, invoiceCheckout, currentUser]);

  const refreshPricingPreview = useCallback(
    async (codeOverride?: string) => {
      if (isInvoiceMode || !isOpen) return;
      const codeToUse = codeOverride !== undefined ? codeOverride : appliedCouponCode;
      try {
        const res = await billingApi.validateCoupon({
          planId: selectedPlan,
          billingCycle,
          currency,
          couponCode: codeToUse,
          applyLaunchOffer,
        });
        setPricingPreview(res.pricing);
      } catch {
        const fallbackBase = planDef ? getPlanPrice(planDef, currency, billingCycle) : 149;
        setPricingPreview({
          baseAmount: fallbackBase,
          discountAmount: 0,
          taxableAmount: Math.round((fallbackBase / 1.18) * 100) / 100,
          gstRate: 18,
          gstAmount: Math.round((fallbackBase - fallbackBase / 1.18) * 100) / 100,
          finalTotal: fallbackBase,
          appliedCoupon: null,
          appliedLaunchOffer: null,
          discountLabel: null,
        });
      }
    },
    [isInvoiceMode, isOpen, selectedPlan, billingCycle, currency, appliedCouponCode, applyLaunchOffer, planDef]
  );

  useEffect(() => {
    refreshPricingPreview();
  }, [refreshPricingPreview]);

  if (!isOpen) return null;

  const baseMajor = isInvoiceMode
    ? invoiceCheckout.amountMajor
    : pricingPreview?.baseAmount ?? (planDef ? getPlanPrice(planDef, currency, billingCycle) : 149);

  const finalMajor = isInvoiceMode
    ? invoiceCheckout.amountMajor
    : pricingPreview?.finalTotal ?? baseMajor;

  const orderCurrency: PlanCurrency = isInvoiceMode ? invoiceCheckout.currency : currency;
  const displayAmount = formatPlanCurrency(finalMajor, orderCurrency);

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    setCouponStatus(null);
    if (!clean) {
      setAppliedCouponCode('');
      await refreshPricingPreview('');
      return;
    }
    setValidatingCoupon(true);
    try {
      const res = await billingApi.validateCoupon({
        planId: selectedPlan,
        billingCycle,
        currency,
        couponCode: clean,
        applyLaunchOffer: false,
      });
      setAppliedCouponCode(clean);
      setPricingPreview(res.pricing);
      setCouponStatus({
        type: 'success',
        message: `${res.pricing.discountLabel || clean} applied — saving ${formatPlanCurrency(
          res.pricing.discountAmount,
          currency
        )}!`,
      });
    } catch (err: any) {
      setAppliedCouponCode('');
      setCouponStatus({
        type: 'error',
        message: err?.message || 'Coupon code is invalid or expired.',
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleStartTrialInModal = async () => {
    setErrorMsg(null);
    if (!isAuthenticated) {
      onClose();
      openAuthModal('signup');
      return;
    }
    setStartingTrial(true);
    const res = await startFreeTrial();
    setStartingTrial(false);
    if (res.success) {
      setVerifiedReceipt({
        paymentId: 'TRIAL-NO-CARD',
        title: `${entitlements.trialDays}-Day Free Pro Trial Activated`,
        amountFormatted: formatPlanCurrency(0, 'INR'),
      });
    } else {
      setErrorMsg(res.message);
    }
  };

  const ensureRazorpayScriptLoaded = (): Promise<boolean> => {
    if (typeof window.Razorpay === 'function') return Promise.resolve(true);
    return new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );
      if (existing) {
        let checks = 0;
        const timer = window.setInterval(() => {
          checks += 1;
          if (typeof window.Razorpay === 'function') {
            window.clearInterval(timer);
            resolve(true);
          } else if (checks >= 25) {
            window.clearInterval(timer);
            resolve(false);
          }
        }, 120);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(typeof window.Razorpay === 'function');
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleRazorpayPay = async () => {
    setErrorMsg(null);

    if (!isInvoiceMode && !isAuthenticated) {
      onClose();
      openAuthModal('signin');
      return;
    }

    const orderAmountMinor = Math.round(finalMajor * 100);
    if (orderAmountMinor < 100) {
      setErrorMsg('Minimum payable amount is 100 paise / 1.00 unit.');
      return;
    }

    setIsProcessing(true);

    const scriptReady = await ensureRazorpayScriptLoaded();
    if (!scriptReady || typeof window.Razorpay !== 'function') {
      setErrorMsg(
        'Razorpay checkout script is unavailable right now. Please check your connection or disable script blockers.'
      );
      setIsProcessing(false);
      return;
    }

    try {
      if (isInvoiceMode) {
        // Invoice client payment flow (existing behavior preserved)
        const receiptRef = `inv_${invoiceCheckout.invoiceNumber}_${Date.now()}`.slice(0, 38);
        const orderRes = await fetch('/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            amount: orderAmountMinor,
            currency: orderCurrency,
            receipt: receiptRef,
            invoiceId: invoiceCheckout.invoiceNumber,
            notes: { type: 'invoice_payment', invoiceNumber: invoiceCheckout.invoiceNumber },
          }),
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok || !orderData.success || !orderData.order_id) {
          throw new Error(orderData.error || 'Could not create Razorpay order.');
        }

        let paymentHandled = false;
        const rzp = new window.Razorpay({
          key: orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || '',
          amount: orderData.amount,
          currency: orderData.currency,
          name: invoiceCheckout.businessName || 'Invobill',
          description: `Payment for Invoice ${invoiceCheckout.invoiceNumber}`,
          order_id: orderData.order_id,
          prefill: { name: customerName, email: customerEmail },
          theme: { color: '#FF5238' },
          modal: {
            ondismiss: () => {
              if (!paymentHandled) {
                setIsProcessing(false);
                setErrorMsg('Checkout cancelled. No amount was charged.');
              }
            },
          },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            paymentHandled = true;
            const verifyRes = await fetch('/api/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                currency: orderCurrency,
                amount: orderAmountMinor,
                invoiceId: invoiceCheckout.invoiceNumber,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              setErrorMsg(verifyData.error || 'Payment verification failed.');
              setIsProcessing(false);
              return;
            }
            invoiceCheckout.onPaymentVerified(
              response.razorpay_payment_id,
              response.razorpay_order_id
            );
            setVerifiedReceipt({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              title: `Invoice ${invoiceCheckout.invoiceNumber} Paid`,
              amountFormatted: displayAmount,
            });
            setIsProcessing(false);
          },
        });
        rzp.open();
        return;
      }

      // Subscription / Plan Upgrade Flow (Supports Auto-Renew Subscription & One-Time Order)
      const checkoutRes = await billingApi.createCheckout({
        planId: selectedPlan,
        billingCycle,
        currency,
        paymentMode,
        couponCode: appliedCouponCode,
        applyLaunchOffer: !appliedCouponCode && applyLaunchOffer,
        customerName,
        customerEmail,
      });

      if ((checkoutRes as any).isMock || typeof window.Razorpay !== 'function') {
        // Instant simulated test payment for zero-config / test environments
        const mockPaymentId = `pay_mock_${Date.now()}`;
        const mockSignature = `mock_sig_${Date.now()}`;
        const verified = await billingApi.verifyCheckout({
          paymentMode: checkoutRes.mode,
          razorpay_payment_id: mockPaymentId,
          razorpay_order_id: checkoutRes.order_id,
          razorpay_subscription_id: checkoutRes.subscription_id,
          razorpay_signature: mockSignature,
          planId: selectedPlan,
          billingCycle,
          currency,
          couponCode: appliedCouponCode || undefined,
          launchOfferId: checkoutRes.pricing.appliedLaunchOffer?.id,
          customerName,
          customerEmail,
        });

        await upgradePlan({
          planId: selectedPlan,
          billingCycle,
          currency,
          amount: verified.transaction.total,
          orderId: checkoutRes.order_id || checkoutRes.subscription_id,
          paymentId: mockPaymentId,
        });
        await refreshBilling();

        setVerifiedReceipt({
          orderId: checkoutRes.order_id,
          subscriptionId: checkoutRes.subscription_id,
          paymentId: mockPaymentId,
          title: `${planDef.name} Plan Activated (Test Mode)`,
          amountFormatted: formatPlanCurrency(verified.transaction.total, currency),
          receiptRecord: verified.receipt,
        });
        setIsProcessing(false);
        return;
      }

      let paymentHandled = false;
      const rzpOptions: Record<string, unknown> = {
        key: checkoutRes.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || '',
        name: 'Invobill',
        description: `${planDef.name} Plan (${billingCycle === 'annual' ? 'Annual' : 'Monthly'}${
          checkoutRes.mode === 'subscription' ? ' · Auto-Renew' : ' · One-Time'
        })`,
        prefill: {
          name: customerName || currentUser?.name || 'Invobill Customer',
          email: customerEmail || currentUser?.email || '',
        },
        theme: { color: '#FF5238' },
        modal: {
          ondismiss: () => {
            if (!paymentHandled) {
              setIsProcessing(false);
              setErrorMsg('Checkout cancelled. No amount was charged.');
            }
          },
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id?: string;
          razorpay_subscription_id?: string;
          razorpay_signature: string;
        }) => {
          paymentHandled = true;
          try {
            const verified = await billingApi.verifyCheckout({
              paymentMode: checkoutRes.mode,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_subscription_id:
                response.razorpay_subscription_id || checkoutRes.subscription_id,
              razorpay_signature: response.razorpay_signature,
              planId: selectedPlan,
              billingCycle,
              currency,
              couponCode: appliedCouponCode || undefined,
              launchOfferId: checkoutRes.pricing.appliedLaunchOffer?.id,
              customerName,
              customerEmail,
            });

            await upgradePlan({
              planId: selectedPlan,
              billingCycle,
              currency,
              amount: verified.transaction.total,
              orderId: response.razorpay_order_id || checkoutRes.subscription_id,
              paymentId: response.razorpay_payment_id,
            });
            await refreshBilling();

            setVerifiedReceipt({
              orderId: response.razorpay_order_id,
              subscriptionId: response.razorpay_subscription_id || checkoutRes.subscription_id,
              paymentId: response.razorpay_payment_id,
              title: `${planDef.name} Plan Activated`,
              amountFormatted: formatPlanCurrency(verified.transaction.total, currency),
              receiptRecord: verified.receipt,
            });
            setIsProcessing(false);
          } catch (verifyErr: any) {
            setErrorMsg(
              verifyErr?.message || 'Payment verification failed. Contact invobills@gmail.com if charged.'
            );
            setIsProcessing(false);
          }
        },
      };

      if (checkoutRes.mode === 'subscription' && checkoutRes.subscription_id) {
        rzpOptions.subscription_id = checkoutRes.subscription_id;
      } else {
        rzpOptions.amount = checkoutRes.amount;
        rzpOptions.currency = checkoutRes.currency;
        rzpOptions.order_id = checkoutRes.order_id;
      }

      const rzp = new window.Razorpay(rzpOptions);
      rzp.on('payment.failed', (failureResp: any) => {
        const reason =
          failureResp?.error?.description ||
          failureResp?.error?.reason ||
          'Payment could not be completed.';
        setErrorMsg(`Payment failed: ${reason}`);
        setIsProcessing(false);
      });
      rzp.open();
    } catch (err: any) {
      const rawMsg = err?.message || 'Unable to initiate Razorpay checkout.';
      const friendlyMsg = rawMsg.includes('Razorpay credentials')
        ? 'Payment Gateway Setup Required: Razorpay API keys are not configured on the server yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to your environment variables.'
        : rawMsg;
      setErrorMsg(friendlyMsg);
      setIsProcessing(false);
    }
  };

  const handlePrintReceipt = () => {
    if (!verifiedReceipt?.receiptRecord) return;
    const r = verifiedReceipt.receiptRecord;
    const cur = r.currency === 'INR' ? '₹' : '$';
    const w = window.open('', '_blank', 'width=640,height=760');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>Receipt ${r.receiptNumber}</title>
      <style>body{font-family:system-ui,-apple-system,sans-serif;padding:32px;color:#0f172a;} .box{max-width:540px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;padding:24px;} table{width:100%;border-collapse:collapse;margin-top:16px;} td{padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;} .num{text-align:right;font-family:monospace;}</style>
      </head><body><div class="box">
      <div style="font-size:11px;text-transform:uppercase;color:#ff5238;font-weight:700;">Tax Payment Receipt</div>
      <h1 style="margin:4px 0 0;font-size:20px;">${r.sellerName} · ${r.receiptNumber}</h1>
      <p style="font-size:12px;color:#64748b;margin:4px 0 16px;">Issued ${new Date(r.issuedAt).toLocaleString()} · ${r.sellerLocation}</p>
      <table>
        <tr><td>Customer</td><td class="num">${r.userName} (${r.userEmail})</td></tr>
        <tr><td>Plan</td><td class="num">${r.planName} (${r.billingCycle})</td></tr>
        <tr><td>Payment ID</td><td class="num">${r.paymentId}</td></tr>
        <tr><td>Subtotal</td><td class="num">${cur}${r.subtotal}</td></tr>
        ${r.discount > 0 ? `<tr><td>Discount</td><td class="num">-${cur}${r.discount}</td></tr>` : ''}
        <tr><td>Taxable Value</td><td class="num">${cur}${r.taxableAmount}</td></tr>
        <tr><td>GST (${r.gstRate}%)</td><td class="num">${cur}${r.gstAmount}</td></tr>
        <tr><td><strong>Total Paid</strong></td><td class="num"><strong>${cur}${r.total}</strong></td></tr>
      </table></div><script>window.print();</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[var(--foreground)]">
                {isInvoiceMode
                  ? `Pay Invoice ${invoiceCheckout.invoiceNumber}`
                  : 'Upgrade Invobill Plan'}
              </h3>
              <p className="text-[11px] text-[var(--muted-foreground)]">
                Razorpay Checkout · Auto-Renew or One-Time UPI, Cards &amp; Netbanking
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
            aria-label="Close checkout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {verifiedReceipt ? (
            <div className="space-y-5 text-center py-2">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div>
                <h4 className="text-lg font-extrabold text-[var(--foreground)]">
                  {verifiedReceipt.title}
                </h4>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">
                  {verifiedReceipt.receiptRecord
                    ? `Receipt ${verifiedReceipt.receiptRecord.receiptNumber} generated${
                        verifiedReceipt.receiptRecord.emailStatus === 'sent'
                          ? ` and emailed to ${verifiedReceipt.receiptRecord.userEmail}.`
                          : ' and saved to your account.'
                      }`
                    : 'Your plan entitlements are now active immediately.'}
                </p>
              </div>

              <div className="bg-[var(--background)] border border-[var(--border)] rounded-xl p-4 text-left space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">Amount Paid</span>
                  <span className="font-mono font-bold text-[var(--foreground)] tabular-nums">
                    {verifiedReceipt.amountFormatted}
                  </span>
                </div>
                {verifiedReceipt.receiptRecord && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-[var(--muted-foreground)]">Receipt Number</span>
                      <span className="font-mono text-[11px] text-[var(--foreground)]">
                        {verifiedReceipt.receiptRecord.receiptNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--muted-foreground)]">
                        GST ({verifiedReceipt.receiptRecord.gstRate}%)
                      </span>
                      <span className="font-mono text-[11px] text-[var(--foreground)] tabular-nums">
                        {formatPlanCurrency(
                          verifiedReceipt.receiptRecord.gstAmount,
                          verifiedReceipt.receiptRecord.currency
                        )}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--muted-foreground)] shrink-0">Payment ID</span>
                  <span className="font-mono text-[11px] text-[var(--foreground)] truncate">
                    {verifiedReceipt.paymentId}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {verifiedReceipt.receiptRecord && (
                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Receipt</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white cursor-pointer"
                >
                  Continue to Invobill
                </button>
              </div>
            </div>
          ) : (
            <>
              {!isInvoiceMode ? (
                <>
                  {/* 7-Day Free Pro Trial Shortcut */}
                  {!entitlements.trialUsed && entitlements.effectivePlanId === 'free' && (
                    <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--accent)]/45 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-extrabold text-[var(--foreground)] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                          <span>Try Pro free for {entitlements.trialDays} days</span>
                        </div>
                        <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                          No credit card required · One trial per account · Full UPI QR &amp; zero watermark
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={startingTrial}
                        onClick={handleStartTrialInModal}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        {startingTrial ? 'Activating...' : 'Start Free Trial'}
                      </button>
                    </div>
                  )}

                  {/* Plan Selector */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {paidPlans.map((plan) => {
                      const active = selectedPlan === plan.id;
                      const priceStr = formatPlanCurrency(
                        getPlanPrice(plan, currency, billingCycle),
                        currency
                      );
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlan(plan.id)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--primary)] bg-[var(--accent)]/55'
                              : 'border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-[var(--foreground)]">
                              {plan.name}
                            </span>
                            {entitlements.effectivePlanId === plan.id && (
                              <span className="text-[10px] font-bold text-emerald-700">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-base font-extrabold text-[var(--foreground)] mt-1 tabular-nums">
                            {priceStr}
                            <span className="text-[11px] font-sans font-medium text-[var(--muted-foreground)]">
                              /{billingCycle === 'annual' ? 'yr' : 'mo'}
                            </span>
                          </div>
                          <div className="text-[10.5px] text-[var(--muted-foreground)] mt-0.5">
                            {plan.limits.maxInvoicesPerMonth < 0
                              ? 'Unlimited invoices/mo'
                              : `${plan.limits.maxInvoicesPerMonth} invoices/mo`}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Billing Cycle + Currency Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--background)] border border-[var(--border)] rounded-xl p-2.5">
                    <div className="inline-flex rounded-lg p-0.5 bg-[var(--muted)]">
                      {(['monthly', 'annual'] as const).map((cycle) => (
                        <button
                          key={cycle}
                          type="button"
                          onClick={() => setBillingCycle(cycle)}
                          className={`px-3 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            billingCycle === cycle
                              ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                              : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          {cycle === 'monthly' ? 'Monthly' : 'Annual (Save 16%)'}
                        </button>
                      ))}
                    </div>

                    <div className="inline-flex rounded-lg p-0.5 bg-[var(--muted)]">
                      {(['INR', 'USD'] as const).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => setCurrency(cur)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            currency === cur
                              ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                              : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          {cur === 'INR' ? '₹ INR' : '$ USD'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Payment Mode: One-Time vs Auto-Renewing Subscription */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('one_time')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        paymentMode === 'one_time'
                          ? 'border-[var(--primary)] bg-[var(--accent)]/35'
                          : 'border-[var(--border)] bg-[var(--background)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
                        <Zap className="w-3.5 h-3.5 text-[var(--primary)]" />
                        <span>One-Time Payment</span>
                      </div>
                      <p className="text-[10.5px] text-[var(--muted-foreground)] mt-0.5">
                        Instant UPI, Cards or Netbanking · No auto-debit
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode('subscription')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        paymentMode === 'subscription'
                          ? 'border-[var(--primary)] bg-[var(--accent)]/35'
                          : 'border-[var(--border)] bg-[var(--background)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
                        <RefreshCw className="w-3.5 h-3.5 text-[var(--primary)]" />
                        <span>Auto-Renew Subscription</span>
                      </div>
                      <p className="text-[10.5px] text-[var(--muted-foreground)] mt-0.5">
                        Hands-free renewal via Razorpay · Cancel anytime
                      </p>
                    </button>
                  </div>

                  {/* Coupon Code & Launch Offer */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Have a coupon code?"
                          className="w-full pl-8 pr-3 py-2 text-xs font-mono uppercase bg-[var(--background)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={validatingCoupon}
                        onClick={handleApplyCoupon}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer whitespace-nowrap"
                      >
                        {validatingCoupon ? 'Checking...' : appliedCouponCode ? 'Update' : 'Apply'}
                      </button>
                    </div>

                    {couponStatus && (
                      <p
                        className={`text-[11px] font-medium ${
                          couponStatus.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {couponStatus.message}
                      </p>
                    )}

                    {activeLaunchOffer &&
                      activeLaunchOffer.applicablePlans.includes(selectedPlan) &&
                      !appliedCouponCode && (
                        <label className="flex items-center justify-between gap-2 text-[11px] bg-emerald-500/8 border border-emerald-500/20 rounded-lg px-3 py-2 cursor-pointer">
                          <span className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
                            <input
                              type="checkbox"
                              checked={applyLaunchOffer}
                              onChange={(e) => setApplyLaunchOffer(e.target.checked)}
                            />
                            <span>
                              Apply {activeLaunchOffer.badgeText} (
                              {Math.max(
                                0,
                                activeLaunchOffer.totalQuantity - activeLaunchOffer.redeemedCount
                              )}{' '}
                              spots left)
                            </span>
                          </span>
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        </label>
                      )}
                  </div>

                  {/* Price & GST Breakdown */}
                  {pricingPreview && (
                    <div className="bg-[var(--background)] border border-[var(--border)] rounded-xl p-3.5 space-y-1.5 text-xs">
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>
                          {planDef.name} ({billingCycle === 'annual' ? 'Annual' : 'Monthly'})
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatPlanCurrency(pricingPreview.baseAmount, currency)}
                        </span>
                      </div>
                      {pricingPreview.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-600 font-semibold">
                          <span>{pricingPreview.discountLabel || 'Discount'}</span>
                          <span className="font-mono tabular-nums">
                            -{formatPlanCurrency(pricingPreview.discountAmount, currency)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[var(--muted-foreground)] text-[11px]">
                        <span>
                          Taxable Value + GST ({pricingPreview.gstRate}%)
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatPlanCurrency(pricingPreview.taxableAmount, currency)} +{' '}
                          {formatPlanCurrency(pricingPreview.gstAmount, currency)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-[var(--border)] pt-2 font-extrabold text-[var(--foreground)]">
                        <span>Total Payable</span>
                        <span className="font-mono text-sm text-[var(--primary)] tabular-nums">
                          {formatPlanCurrency(pricingPreview.finalTotal, currency)}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-[var(--background)] border border-[var(--border)] rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-foreground)]">Billed By</span>
                    <span className="font-bold text-[var(--foreground)]">
                      {invoiceCheckout.businessName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-foreground)]">Client</span>
                    <span className="font-semibold text-[var(--foreground)]">
                      {invoiceCheckout.clientName}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border)] pt-2">
                    <span className="font-bold text-[var(--foreground)]">Payable Total</span>
                    <span className="font-mono text-base font-extrabold text-[var(--primary)] tabular-nums">
                      {displayAmount}
                    </span>
                  </div>
                </div>
              )}

              {/* Billing Contact Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full px-3 py-2 text-xs bg-[var(--background)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--foreground)] mb-1">
                    Receipt Email
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-3 py-2 text-xs bg-[var(--background)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Pay Button */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleRazorpayPay}
                  disabled={isProcessing}
                  className="w-full py-3 px-4 rounded-xl text-xs font-extrabold bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white shadow-md transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Opening Razorpay Checkout...</span>
                    </>
                  ) : !isInvoiceMode && !isAuthenticated ? (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>Sign In to Pay {displayAmount}</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span className="tabular-nums">
                        {paymentMode === 'subscription' && !isInvoiceMode
                          ? `Subscribe (${displayAmount}/${billingCycle === 'annual' ? 'yr' : 'mo'})`
                          : `Pay ${displayAmount} with Razorpay`}
                      </span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[10.5px] text-[var(--muted-foreground)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Server-verified HMAC signature · Automatic GST receipt emailed</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

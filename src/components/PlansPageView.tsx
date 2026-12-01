import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  BillingCycle,
  BrandSettings,
  PlanCurrency,
  SubscriptionPlanId,
} from '../types';
import {
  buildComparisonRowsFromPlans,
  formatPlanCurrency,
  getPlanPrice,
} from '../data/subscriptionPlans';
import { useAuth } from '../context/AuthContext';
import { useBilling } from '../context/BillingContext';
import { BrandLogo } from './BrandLogo';
import { PlanCard } from './PlanCard';

interface PlansPageViewProps {
  brand: BrandSettings;
  onBackToLanding: () => void;
  onSelectPlan: (
    planId: SubscriptionPlanId,
    cycle: BillingCycle,
    currency: PlanCurrency
  ) => void;
  onOpenGenerator: () => void;
  onOpenDashboard: () => void;
}

export const PlansPageView: React.FC<PlansPageViewProps> = ({
  brand,
  onBackToLanding,
  onSelectPlan,
  onOpenGenerator,
  onOpenDashboard,
}) => {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { plans, activeLaunchOffer, entitlements, startFreeTrial } = useBilling();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [currency, setCurrency] = useState<PlanCurrency>('INR');
  const [startingTrial, setStartingTrial] = useState(false);
  const [trialFeedback, setTrialFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const freePlan = plans.find((p) => p.id === 'free') || plans[0];
  const proPlan = plans.find((p) => p.id === 'pro') || plans[1];
  const bizPlan = plans.find((p) => p.id === 'business') || plans[2];
  const comparisonRows = buildComparisonRowsFromPlans(plans);
  const launchRemaining = activeLaunchOffer
    ? Math.max(0, activeLaunchOffer.totalQuantity - activeLaunchOffer.redeemedCount)
    : 0;

  const handleStartTrial = async () => {
    setTrialFeedback(null);
    if (!isAuthenticated) {
      openAuthModal('signup');
      return;
    }
    setStartingTrial(true);
    const res = await startFreeTrial();
    setStartingTrial(false);
    setTrialFeedback({
      type: res.success ? 'success' : 'error',
      message: res.message,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] pb-20">
      {/* Dedicated Top Bar */}
      <header className="sticky top-0 z-40 bg-[var(--card)]/95 backdrop-blur-md border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToLanding}
              className="shrink-0 cursor-pointer flex items-center"
              title="Return to Home"
            >
              <BrandLogo
                brandName={brand.brandName || 'Invobill'}
                size="sm"
                showTagline={false}
              />
            </button>

            <button
              type="button"
              onClick={onBackToLanding}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--accent)] text-[var(--primary)] border border-[var(--primary)]/20 whitespace-nowrap font-mono tabular-nums">
              <Sparkles className="w-3 h-3" />
              <span>
                {entitlements.planName}
                {entitlements.subscriptionStatus === 'trialing' ? ' (Trial)' : ''} ·{' '}
                {entitlements.maxInvoicesPerMonth < 0
                  ? `${entitlements.invoicesUsedThisMonth} / ∞`
                  : `${entitlements.invoicesUsedThisMonth}/${entitlements.maxInvoicesPerMonth}/mo`}
              </span>
            </span>

            {isAuthenticated && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] border border-[var(--border)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenGenerator}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Create Invoice</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 pt-12 space-y-10">
        {/* Heading + Switches */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-block text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">
              Plans &amp; Subscriptions
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--foreground)] tracking-tight">
              Pick the plan that scales with your billing
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              Start on {freePlan?.name || 'Free'} (₹0, up to{' '}
              {freePlan?.limits.maxInvoicesPerMonth ?? 15} invoices/month), try{' '}
              {proPlan?.name || 'Pro'} free for {proPlan?.trialDays ?? 7} days with no card (
              {formatPlanCurrency(proPlan?.monthlyPriceInr ?? 149, 'INR')}/month or{' '}
              {formatPlanCurrency(proPlan?.yearlyPriceInr ?? 1499, 'INR')}/year,{' '}
              {proPlan?.limits.maxInvoicesPerMonth ?? 50} invoices/month, watermark-free PDFs &amp;
              UPI QR), or choose {bizPlan?.name || 'Business'} (
              {formatPlanCurrency(bizPlan?.monthlyPriceInr ?? 499, 'INR')}/month or{' '}
              {formatPlanCurrency(bizPlan?.yearlyPriceInr ?? 4999, 'INR')}/year) for unlimited
              invoices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              className="inline-flex items-center p-1 rounded-xl bg-[var(--muted)] border border-[var(--border)]"
              role="group"
              aria-label="Currency selector"
            >
              {(['INR', 'USD'] as const).map((cur) => {
                const active = currency === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {cur === 'INR' ? '₹ INR' : '$ USD'}
                  </button>
                );
              })}
            </div>

            <div
              className="inline-flex items-center p-1 rounded-xl bg-[var(--muted)] border border-[var(--border)]"
              role="group"
              aria-label="Billing cycle selector"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  billingCycle === 'annual'
                    ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                <span>Annual</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-extrabold">
                  Save 16%
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Active Launch Offer */}
        {activeLaunchOffer && launchRemaining > 0 && (
          <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--accent)]/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[var(--foreground)]">
                  {activeLaunchOffer.title}
                </span>
                <span className="text-[11px] font-bold text-[var(--primary)]">
                  {activeLaunchOffer.badgeText}
                </span>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                {activeLaunchOffer.subtitle}
              </p>
            </div>
            <div className="font-mono text-xs font-extrabold text-[var(--foreground)] tabular-nums">
              {launchRemaining} / {activeLaunchOffer.totalQuantity} remaining
            </div>
          </div>
        )}

        {trialFeedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
              trialFeedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}
          >
            {trialFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{trialFeedback.message}</span>
          </div>
        )}

        {/* 3 Live Plan Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              billingCycle={billingCycle}
              currency={currency}
              isCurrent={entitlements.effectivePlanId === plan.id}
              currentBillingCycle={entitlements.billingCycle}
              trialEligible={!entitlements.trialUsed && entitlements.effectivePlanId === 'free'}
              startingTrial={startingTrial}
              onStartTrial={handleStartTrial}
              onPrimaryAction={
                plan.id === 'free'
                  ? onOpenGenerator
                  : () => onSelectPlan(plan.id, billingCycle, currency)
              }
            />
          ))}
        </div>

        {/* Live Detailed Plan Comparison Matrix */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--muted)]/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--primary)]" />
              <h2 className="text-sm font-bold text-[var(--foreground)]">
                Detailed Plan Comparison
              </h2>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-foreground)]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Razorpay Subscriptions &amp; One-Time UPI/Cards · Auto GST Receipts</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  <th className="py-3.5 px-6">Capability</th>
                  <th className="py-3.5 px-5 font-mono tabular-nums">
                    {freePlan?.name || 'Free'} ({formatPlanCurrency(0, currency)})
                  </th>
                  <th className="py-3.5 px-5 text-[var(--primary)] font-mono tabular-nums">
                    {proPlan?.name || 'Pro'} (
                    {formatPlanCurrency(
                      proPlan ? getPlanPrice(proPlan, currency, billingCycle) : 149,
                      currency
                    )}
                    )
                  </th>
                  <th className="py-3.5 px-5 font-mono tabular-nums">
                    {bizPlan?.name || 'Business'} (
                    {formatPlanCurrency(
                      bizPlan ? getPlanPrice(bizPlan, currency, billingCycle) : 499,
                      currency
                    )}
                    )
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {comparisonRows.map((row) => (
                  <tr key={row.label} className="hover:bg-[var(--muted)]/30 transition-colors">
                    <td className="py-3 px-6 font-semibold text-[var(--foreground)]">
                      {row.label}
                    </td>
                    <td className="py-3 px-5 text-[var(--muted-foreground)] tabular-nums">
                      {row.free}
                    </td>
                    <td className="py-3 px-5 font-semibold text-[var(--foreground)] bg-[var(--accent)]/25 tabular-nums">
                      {row.pro}
                    </td>
                    <td className="py-3 px-5 font-semibold text-[var(--foreground)] tabular-nums">
                      {row.business}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};

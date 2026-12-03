import React from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import type { BillingCycle, PlanCurrency } from '../types';
import type { PlanRecord } from '../types/billing';
import { formatPlanCurrency, getPlanPrice } from '../data/subscriptionPlans';

interface PlanCardProps {
  plan: PlanRecord;
  billingCycle: BillingCycle;
  currency: PlanCurrency;
  isCurrent?: boolean;
  currentBillingCycle?: BillingCycle;
  trialEligible?: boolean;
  startingTrial?: boolean;
  previewMode?: boolean;
  onPrimaryAction?: () => void;
  onStartTrial?: () => void;
}

export const PlanCard: React.FC<PlanCardProps> = ({
  plan,
  billingCycle,
  currency,
  isCurrent = false,
  currentBillingCycle,
  trialEligible = false,
  startingTrial = false,
  previewMode = false,
  onPrimaryAction,
  onStartTrial,
}) => {
  const isPopular = plan.id === 'pro';
  const amount = getPlanPrice(plan, currency, billingCycle);
  const monthlyEquivalent =
    billingCycle === 'annual' && amount > 0
      ? Math.round((amount / 12) * 100) / 100
      : amount;
  const formattedMainPrice = formatPlanCurrency(amount, currency);
  const formattedMonthlyEq = formatPlanCurrency(monthlyEquivalent, currency);

  const highlights =
    Array.isArray(plan.highlights) && plan.highlights.length > 0
      ? plan.highlights
      : [
          plan.limits.maxInvoicesPerMonth < 0
            ? 'Unlimited invoices / month'
            : `Up to ${plan.limits.maxInvoicesPerMonth} invoices / month`,
          plan.features.watermark
            ? `Small "${plan.features.watermarkText || 'Made with Navobill'}" PDF footer`
            : 'No watermark on exported PDFs',
          plan.features.upiQr ? 'Scannable UPI QR & payment links' : 'No UPI QR or payment links',
        ];

  return (
    <div
      className={`relative rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
        isPopular
          ? 'bg-[var(--card)] border-2 border-[var(--primary)] shadow-xl'
          : 'bg-[var(--card)] border border-[var(--border)] shadow-sm'
      } ${!plan.active ? 'opacity-65' : ''}`}
    >
      <div>
        {/* Header Row */}
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold text-[var(--foreground)]">
                {plan.name}
              </h3>
              {!plan.active && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-neutral-200 text-neutral-700">
                  Hidden
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              {plan.audience}
            </p>
          </div>

          {isCurrent ? (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap shrink-0">
              Current Plan
            </span>
          ) : plan.badge ? (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[var(--accent)] text-[var(--primary)] border border-[var(--primary)]/20 whitespace-nowrap shrink-0">
              {plan.badge}
            </span>
          ) : null}
        </div>

        {/* Price Block */}
        <div className="pb-5 mb-5 border-b border-[var(--border)]">
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-extrabold tracking-tight text-[var(--foreground)] font-mono tabular-nums">
              {formattedMainPrice}
            </span>
            <span className="text-xs font-semibold text-[var(--muted-foreground)]">
              {amount === 0
                ? 'forever'
                : billingCycle === 'annual'
                ? '/ year'
                : '/ month'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted-foreground)] mt-1.5 tabular-nums">
            {amount === 0
              ? 'No credit card required · Instant browser setup'
              : billingCycle === 'annual'
              ? `${formattedMonthlyEq}/mo equivalent · Billed annually`
              : plan.trialDays > 0
              ? `${plan.trialDays}-day free trial available · No card required`
              : 'Auto-renew or one-time UPI/Card · GST receipt included'}
          </p>
        </div>

        {/* Feature Highlights */}
        <ul className="space-y-2.5 mb-7">
          {highlights.map((feature, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[var(--foreground)] leading-snug"
            >
              <span
                className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                  isPopular
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--accent)] text-[var(--primary)]'
                }`}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Actions */}
      <div className="space-y-2">
        {plan.id === 'pro' && plan.trialDays > 0 && (trialEligible || previewMode) && onStartTrial && (
          <button
            type="button"
            disabled={startingTrial || previewMode}
            onClick={onStartTrial}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold border border-[var(--primary)]/30 bg-[var(--accent)]/60 hover:bg-[var(--accent)] text-[var(--primary)] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {startingTrial
                ? 'Activating Trial...'
                : `Start ${plan.trialDays}-Day Free Trial (No Card)`}
            </span>
          </button>
        )}

        {plan.id === 'free' ? (
          <button
            type="button"
            disabled={previewMode}
            onClick={onPrimaryAction}
            className="w-full py-3 px-4 rounded-xl text-xs font-bold border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
          >
            <span>{isCurrent ? 'Open Invoice Studio' : plan.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={previewMode}
            onClick={onPrimaryAction}
            className={`w-full py-3 px-4 rounded-xl text-xs font-bold transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default ${
              isPopular
                ? 'bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white shadow-md'
                : 'bg-[#111116] hover:bg-[#23232e] text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200'
            }`}
          >
            <span>
              {isCurrent && currentBillingCycle === billingCycle
                ? `Extend ${plan.name}`
                : isCurrent
                ? `Switch to ${billingCycle === 'annual' ? 'Annual' : 'Monthly'}`
                : plan.ctaLabel}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import {
  TrendingUp,
  Users,
  Percent,
  Tag,
  ReceiptIndianRupee,
  RefreshCw,
  ArrowDownRight,
  Sparkles,
  Info,
} from 'lucide-react';
import type { RevenueAnalyticsData } from '../../types/billing';
import type { ManagedSubscriberRecord } from '../../types/adminOps';

interface AdminRevenueViewProps {
  analytics: RevenueAnalyticsData;
  range: '7d' | '30d' | '90d' | '12m' | 'all';
  onRangeChange: (next: '7d' | '30d' | '90d' | '12m' | 'all') => void;
  loading?: boolean;
  subscribers?: ManagedSubscriberRecord[];
}

const RANGE_OPTIONS: Array<{ value: '7d' | '30d' | '90d' | '12m' | 'all'; label: string }> = [
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: '90d', label: '90 Days' },
  { value: '12m', label: '12 Months' },
  { value: 'all', label: 'All Time' },
];

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export const AdminRevenueView: React.FC<AdminRevenueViewProps> = ({
  analytics,
  range,
  onRangeChange,
  loading = false,
  subscribers = [],
}) => {
  const { kpis, revenueByPlan, series } = analytics;
  const maxSeriesVal = Math.max(100, ...series.map((s) => s.total));
  const totalPlanRev = Math.max(
    1,
    revenueByPlan.reduce((sum, p) => sum + p.revenueInr, 0)
  );
  const totalRangeRev = kpis.newRevenueInr + kpis.renewingRevenueInr;

  const kpiCards = [
    {
      label: 'Monthly Recurring Revenue (MRR)',
      value: formatInr(kpis.mrrInr),
      sub: `${kpis.activePaidSubscribers} active paid subscribers`,
      formula: 'Sum of active paid monthly plan prices + (active annual plan prices ÷ 12) in INR.',
      icon: TrendingUp,
      accent: 'text-emerald-600',
    },
    {
      label: 'Annual Run Rate (ARR)',
      value: formatInr(kpis.arrInr),
      sub: 'MRR × 12 normalized run rate',
      formula: 'ARR = MRR × 12, computed strictly from active real subscriptions.',
      icon: Sparkles,
      accent: 'text-[#FF5238]',
    },
    {
      label: 'New vs Renewing Revenue',
      value: formatInr(totalRangeRev),
      sub: `New ${formatInr(kpis.newRevenueInr)} · Renew ${formatInr(kpis.renewingRevenueInr)}`,
      formula: 'Sum of captured Razorpay transactions in range split by isRenewal = false (New) vs true (Renewing).',
      icon: RefreshCw,
      accent: 'text-neutral-700',
    },
    {
      label: 'Monthly Churn Rate',
      value: `${kpis.churnRatePercent.toFixed(1)}%`,
      sub: 'Cancelled or expired paid plans',
      formula: '(Cancelled + Expired paid subscriptions in window) ÷ (Active + Churned paid subscriptions) × 100.',
      icon: ArrowDownRight,
      accent: kpis.churnRatePercent > 8 ? 'text-rose-600' : 'text-neutral-700',
    },
    {
      label: 'ARPU (Paid)',
      value: formatInr(kpis.arpuInr),
      sub: `${kpis.totalRegisteredAccounts} tracked accounts`,
      formula: 'ARPU = MRR ÷ Active Paid Subscribers (₹0 when no active paid subscribers exist).',
      icon: Users,
      accent: 'text-neutral-700',
    },
    {
      label: 'Trial-to-Paid Conversion',
      value: `${kpis.trialToPaidPercent.toFixed(1)}%`,
      sub: `${kpis.convertedTrials} of ${kpis.totalTrials} Pro trials converted`,
      formula: '(Converted Pro Trials ÷ Total Pro Trials Started) × 100 from real subscription records.',
      icon: Percent,
      accent: 'text-emerald-600',
    },
    {
      label: 'Coupon Discount Impact',
      value: formatInr(kpis.couponDiscountImpactInr),
      sub: 'Total promo discounts granted in range',
      formula: 'Sum of coupon & launch offer discount amounts across captured transactions in the selected window.',
      icon: Tag,
      accent: 'text-amber-600',
    },
    {
      label: 'GST Collected',
      value: formatInr(kpis.totalGstCollectedInr),
      sub: 'Included in issued GST receipts',
      formula: 'Sum of GST tax amounts recorded on verified captured payment receipts in INR.',
      icon: ReceiptIndianRupee,
      accent: 'text-neutral-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Range Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Revenue Overview</h2>
          <p className="text-xs text-neutral-500">
            Live subscription metrics, recurring run rate, trial conversions, and coupon impact.
          </p>
        </div>
        <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-white p-0.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={loading}
              onClick={() => onRangeChange(opt.value)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                range === opt.value
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 8-Card KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-xs font-medium text-neutral-500 leading-snug">{card.label}</p>
                  <span
                    className="relative group inline-flex items-center shrink-0"
                    title={card.formula}
                  >
                    <Info className="w-3.5 h-3.5 text-neutral-400 hover:text-neutral-700 cursor-help" />
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-56 rounded-lg bg-neutral-900 text-white text-[11px] leading-snug px-2.5 py-2 shadow-lg z-30">
                      {card.formula}
                    </span>
                  </span>
                </div>
                <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold text-neutral-900 font-mono tabular-nums tracking-tight">
                  {card.value}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* New vs Renewing Revenue Chart */}
        <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">New vs Renewing Revenue (INR)</h3>
              <p className="text-xs text-neutral-500">Captured payments over selected window</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-neutral-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FF5238]" />
                New
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                Renewing
              </span>
            </div>
          </div>

          {series.length === 0 || series.every((s) => s.total === 0) ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-neutral-200 rounded-lg bg-neutral-50/50 px-4">
              <p className="text-sm font-semibold text-neutral-700">No captured payments in this date range</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                Verified Razorpay checkouts and webhook subscription renewals will populate this revenue chart automatically.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(520, series.length * 56)} 220`}
                className="w-full h-56"
                role="img"
                aria-label="New versus renewing revenue bar chart"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                  const y = 180 - step * 150;
                  return (
                    <g key={step}>
                      <line
                        x1={48}
                        y1={y}
                        x2={Math.max(500, series.length * 56 - 12)}
                        y2={y}
                        stroke="#E5E7EB"
                        strokeDasharray={step === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={42}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#737373"
                        fontFamily="monospace"
                      >
                        {Math.round(maxSeriesVal * step)}
                      </text>
                    </g>
                  );
                })}

                {series.map((bucket, idx) => {
                  const slotWidth = Math.max(40, (Math.max(460, series.length * 56 - 60)) / series.length);
                  const x = 54 + idx * slotWidth;
                  const barW = Math.min(28, slotWidth * 0.56);
                  const newH = (bucket.newRev / maxSeriesVal) * 150;
                  const renewH = (bucket.renewRev / maxSeriesVal) * 150;
                  const renewY = 180 - renewH;
                  const newY = renewY - newH;

                  return (
                    <g key={bucket.label}>
                      {renewH > 0 && (
                        <rect
                          x={x}
                          y={renewY}
                          width={barW}
                          height={renewH}
                          rx={2}
                          fill="#16A34A"
                        >
                          <title>{`${bucket.label} Renewing: ${formatInr(bucket.renewRev)}`}</title>
                        </rect>
                      )}
                      {newH > 0 && (
                        <rect
                          x={x}
                          y={newY}
                          width={barW}
                          height={newH}
                          rx={2}
                          fill="#FF5238"
                        >
                          <title>{`${bucket.label} New: ${formatInr(bucket.newRev)}`}</title>
                        </rect>
                      )}
                      <text
                        x={x + barW / 2}
                        y={198}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#737373"
                      >
                        {bucket.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Revenue by Plan Breakdown */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Revenue by Plan</h3>
            <p className="text-xs text-neutral-500 mt-0.5">Distribution across tiers in INR</p>

            <div className="mt-5 space-y-4">
              {revenueByPlan.map((row) => {
                const pct =
                  totalRangeRev > 0 ? Math.round((row.revenueInr / totalPlanRev) * 100) : 0;
                const barColor =
                  row.planId === 'business'
                    ? 'bg-neutral-900'
                    : row.planId === 'pro'
                    ? 'bg-[#FF5238]'
                    : 'bg-neutral-300';

                return (
                  <div key={row.planId}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-neutral-800">{row.name}</span>
                      <span className="font-mono tabular-nums text-neutral-700">
                        {formatInr(row.revenueInr)}{' '}
                        <span className="text-neutral-400">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-neutral-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-neutral-200 grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-neutral-500">New Revenue</p>
              <p className="font-mono font-bold text-neutral-900 mt-0.5 tabular-nums">
                {formatInr(kpis.newRevenueInr)}
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Renewing Revenue</p>
              <p className="font-mono font-bold text-emerald-700 mt-0.5 tabular-nums">
                {formatInr(kpis.renewingRevenueInr)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 13 Additions: Attribution, Payment Methods, Billing Cycle Split & LTV */}
      {(() => {
        const paidSubs = subscribers.filter((s) => s.amountPaid > 0);
        const toInr = (s: ManagedSubscriberRecord) =>
          s.currency === 'USD' ? s.amountPaid * 84 : s.amountPaid;

        const utmMap = new Map<string, { rev: number; count: number }>();
        const methodMap = new Map<string, { rev: number; count: number }>();
        let monthlyRev = 0;
        let annualRev = 0;

        for (const s of paidSubs) {
          const rev = toInr(s);
          const src = (s.utmSource || 'direct').toLowerCase();
          const u = utmMap.get(src) || { rev: 0, count: 0 };
          u.rev += rev;
          u.count += 1;
          utmMap.set(src, u);

          const pm = s.paymentMethod || 'Razorpay';
          const m = methodMap.get(pm) || { rev: 0, count: 0 };
          m.rev += rev;
          m.count += 1;
          methodMap.set(pm, m);

          if (s.billingCycle === 'annual') annualRev += rev;
          else monthlyRev += rev;
        }

        const utmRows = Array.from(utmMap.entries())
          .map(([source, v]) => ({ source, ...v }))
          .sort((a, b) => b.rev - a.rev);
        const methodRows = Array.from(methodMap.entries())
          .map(([method, v]) => ({ method, ...v }))
          .sort((a, b) => b.rev - a.rev);

        const totalSubRev = Math.max(1, monthlyRev + annualRev);
        const annualShare = paidSubs.length > 0 ? Math.round((annualRev / totalSubRev) * 100) : 0;
        const monthlyShare = paidSubs.length > 0 ? 100 - annualShare : 0;
        // Strictly computed from real churn & ARPU — zero hardcoded fallback percentages
        const realChurnRatio = kpis.churnRatePercent > 0 ? kpis.churnRatePercent / 100 : 0;
        const estimatedLtv =
          kpis.arpuInr > 0 && realChurnRatio > 0
            ? kpis.arpuInr / realChurnRatio
            : paidSubs.length > 0
            ? (monthlyRev + annualRev) / paidSubs.length
            : 0;
        const activeCount = subscribers.filter((s) => s.status === 'active').length;
        const trialConvertedCount = subscribers.filter(
          (s) => s.convertedFromTrial && s.status === 'active'
        ).length;

        return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Revenue by UTM Source */}
            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-neutral-900">Revenue by UTM Source</h3>
              <p className="text-xs text-neutral-500 mt-0.5 mb-4">
                Paid subscriber revenue attributed by acquisition channel
              </p>
              {utmRows.length === 0 ? (
                <p className="text-xs text-neutral-400 py-6 text-center">
                  No UTM-attributed subscriber revenue yet.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  {utmRows.slice(0, 6).map((r) => {
                    const pct = Math.round((r.rev / totalSubRev) * 100);
                    return (
                      <div key={r.source}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="capitalize font-semibold text-neutral-800">
                            {r.source}{' '}
                            <span className="text-neutral-400 font-normal">({r.count})</span>
                          </span>
                          <span className="font-mono tabular-nums text-neutral-800">
                            {formatInr(r.rev)} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                          <div
                            className="h-full bg-[#FF5238] rounded-full"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payment Method Breakdown */}
            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-neutral-900">Payment Method Breakdown</h3>
              <p className="text-xs text-neutral-500 mt-0.5 mb-4">
                UPI, Cards, NetBanking &amp; AutoPay share
              </p>
              {methodRows.length === 0 ? (
                <p className="text-xs text-neutral-400 py-6 text-center">
                  No payment method data yet.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  {methodRows.slice(0, 6).map((r) => {
                    const pct = Math.round((r.rev / totalSubRev) * 100);
                    return (
                      <div key={r.method}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-neutral-800">
                            {r.method}{' '}
                            <span className="text-neutral-400 font-normal">({r.count})</span>
                          </span>
                          <span className="font-mono tabular-nums text-neutral-800">
                            {formatInr(r.rev)} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                          <div
                            className="h-full bg-neutral-900 rounded-full"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Billing Cycle Split & LTV Snapshot */}
            <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-neutral-900">Billing Cycle &amp; Unit Economics</h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Annual commitment mix and estimated customer lifetime value
                </p>

                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-700">Annual Plans</span>
                    <span className="font-mono tabular-nums font-bold text-neutral-900">
                      {formatInr(annualRev)} ({annualShare}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-neutral-100 overflow-hidden flex">
                    <div className="h-full bg-emerald-600" style={{ width: `${annualShare}%` }} />
                    <div className="h-full bg-[#FF5238]" style={{ width: `${monthlyShare}%` }} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-700">Monthly Plans</span>
                    <span className="font-mono tabular-nums font-bold text-neutral-900">
                      {formatInr(monthlyRev)} ({monthlyShare}%)
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-neutral-500 inline-flex items-center gap-1">
                    Estimated LTV
                    <span
                      className="relative group inline-flex items-center"
                      title="LTV = ARPU ÷ Monthly Churn Rate (or Average Real Paid Revenue per Subscriber when churn is 0%)."
                    >
                      <Info className="w-3 h-3 text-neutral-400 cursor-help" />
                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-0 bottom-full mb-2 w-52 rounded-lg bg-neutral-900 text-white text-[11px] leading-snug px-2.5 py-2 shadow-lg z-30">
                        ARPU ÷ Real Monthly Churn Rate (falls back to average real paid revenue when churn is 0%).
                      </span>
                    </span>
                  </p>
                  <p className="font-mono font-bold text-neutral-900 text-base mt-0.5 tabular-nums">
                    {estimatedLtv > 0 ? formatInr(estimatedLtv) : '₹0'}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-500">Trial-Converted Active</p>
                  <p className="font-mono font-bold text-emerald-700 text-base mt-0.5 tabular-nums">
                    {trialConvertedCount}{' '}
                    <span className="text-[11px] font-normal text-neutral-400">/ {activeCount}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

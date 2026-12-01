import React, { useState, useEffect } from 'react';
import { Save, CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';
import type { BillingCycle, PlanCurrency, SubscriptionPlanId } from '../../types';
import type {
  GstInvoiceLevel,
  PlanRecord,
  RecurringLevel,
  ReportsLevel,
  SharingMode,
  SupportLevel,
  TemplateAccessLevel,
} from '../../types/billing';
import { PlanCard } from '../PlanCard';
import { billingApi } from '../../services/billingApi';

interface AdminPlanEditorProps {
  plans: PlanRecord[];
  onSaved: (updatedPlans: PlanRecord[]) => void;
}

export const AdminPlanEditor: React.FC<AdminPlanEditorProps> = ({ plans, onSaved }) => {
  const [selectedId, setSelectedId] = useState<SubscriptionPlanId>(plans[1]?.id || plans[0]?.id || 'pro');
  const [draft, setDraft] = useState<PlanRecord>(() => plans.find((p) => p.id === selectedId) || plans[0]);
  const [highlightsText, setHighlightsText] = useState<string>('');
  const [reason, setReason] = useState('');
  const [previewCycle, setPreviewCycle] = useState<BillingCycle>('monthly');
  const [previewCurrency, setPreviewCurrency] = useState<PlanCurrency>('INR');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const found = plans.find((p) => p.id === selectedId) || plans[0];
    if (found) {
      setDraft(JSON.parse(JSON.stringify(found)));
      setHighlightsText((found.highlights || []).join('\n'));
      setStatusMsg(null);
    }
  }, [selectedId, plans]);

  if (!draft) return null;

  const updateLimit = <K extends keyof PlanRecord['limits']>(
    key: K,
    value: PlanRecord['limits'][K]
  ) => {
    setDraft((prev) => ({ ...prev, limits: { ...prev.limits, [key]: value } }));
  };

  const updateFeature = <K extends keyof PlanRecord['features']>(
    key: K,
    value: PlanRecord['features'][K]
  ) => {
    setDraft((prev) => ({ ...prev, features: { ...prev.features, [key]: value } }));
  };

  const livePreviewPlan: PlanRecord = {
    ...draft,
    highlights: highlightsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await billingApi.updatePlan(draft.id, {
        ...livePreviewPlan,
        reason: reason.trim() || `Updated ${draft.name} plan settings from Admin UI`,
      });
      onSaved(res.plans);
      setReason('');
      setStatusMsg({
        type: 'ok',
        text: `${res.plan.name} plan saved and published live to the public pricing page.`,
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'err',
        text: err?.message || 'Failed to save plan updates.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDraft = () => {
    const original = plans.find((p) => p.id === selectedId);
    if (original) {
      setDraft(JSON.parse(JSON.stringify(original)));
      setHighlightsText((original.highlights || []).join('\n'));
      setStatusMsg(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Plans Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const isSelected = p.id === selectedId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-white border-[#FF5238] ring-2 ring-[#FF5238]/15'
                  : 'bg-white border-neutral-200 hover:border-neutral-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-neutral-900">{p.name}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    p.active
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                  }`}
                >
                  {p.active ? 'Active' : 'Hidden'}
                </span>
              </div>
              <p className="mt-2 text-lg font-bold font-mono tabular-nums text-neutral-900">
                ₹{p.monthlyPriceInr.toLocaleString('en-IN')}
                <span className="text-xs font-normal text-neutral-500">/mo</span>
                {p.yearlyPriceInr > 0 && (
                  <span className="text-xs font-normal text-neutral-500">
                    {' '}
                    · ₹{p.yearlyPriceInr.toLocaleString('en-IN')}/yr
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {p.limits.maxInvoicesPerMonth < 0
                  ? 'Unlimited invoices/mo'
                  : `${p.limits.maxInvoicesPerMonth} invoices/mo`}{' '}
                · {p.features.watermark ? 'Watermark ON' : 'No watermark'} ·{' '}
                {p.features.upiQr ? 'UPI QR ON' : 'No UPI QR'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Editor + Live Preview Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="xl:col-span-8 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200">
            <div>
              <h3 className="text-base font-bold text-neutral-900">
                Edit {draft.name} Plan ({draft.id.toUpperCase()})
              </h3>
              <p className="text-xs text-neutral-500">
                Changes take effect immediately on public pricing, checkout, and server-side quota checks.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((prev) => ({ ...prev, active: e.target.checked }))}
                className="w-4 h-4 accent-[#FF5238]"
              />
              <span>Plan Active on Site</span>
            </label>
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Identity & Pricing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Plan Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Badge</label>
              <input
                type="text"
                value={draft.badge || ''}
                onChange={(e) => setDraft((p) => ({ ...p, badge: e.target.value }))}
                placeholder="e.g. Most Popular"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Trial Days</label>
              <input
                type="number"
                min={0}
                max={90}
                value={draft.trialDays}
                onChange={(e) => setDraft((p) => ({ ...p, trialDays: Number(e.target.value) || 0 }))}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Audience Subtitle</label>
              <input
                type="text"
                value={draft.audience}
                onChange={(e) => setDraft((p) => ({ ...p, audience: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Primary CTA Label</label>
              <input
                type="text"
                value={draft.ctaLabel}
                onChange={(e) => setDraft((p) => ({ ...p, ctaLabel: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
          </div>

          {/* Pricing Numbers */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-3">
              Pricing (INR & USD)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Monthly (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={draft.monthlyPriceInr}
                  onChange={(e) => setDraft((p) => ({ ...p, monthlyPriceInr: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Yearly (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={draft.yearlyPriceInr}
                  onChange={(e) => setDraft((p) => ({ ...p, yearlyPriceInr: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Monthly ($)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.monthlyPriceUsd}
                  onChange={(e) => setDraft((p) => ({ ...p, monthlyPriceUsd: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Yearly ($)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.yearlyPriceUsd}
                  onChange={(e) => setDraft((p) => ({ ...p, yearlyPriceUsd: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
            </div>
          </div>

          {/* Numeric Limits */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-3">
              Numeric Limits (Use -1 for Unlimited)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Max Invoices / Month
                </label>
                <input
                  type="number"
                  min={-1}
                  value={draft.limits.maxInvoicesPerMonth}
                  onChange={(e) => updateLimit('maxInvoicesPerMonth', Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Saved Clients & Items
                </label>
                <input
                  type="number"
                  min={-1}
                  value={draft.limits.maxSavedClientsAndItems}
                  onChange={(e) => updateLimit('maxSavedClientsAndItems', Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Cloud History (Days)
                </label>
                <input
                  type="number"
                  min={-1}
                  value={draft.limits.cloudHistoryDays}
                  onChange={(e) => updateLimit('cloudHistoryDays', Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Businesses
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.limits.maxBusinesses}
                  onChange={(e) => updateLimit('maxBusinesses', Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Team Users
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.limits.maxTeamUsers}
                  onChange={(e) => updateLimit('maxTeamUsers', Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Template Access
                </label>
                <select
                  value={draft.limits.templateAccess}
                  onChange={(e) => updateLimit('templateAccess', e.target.value as TemplateAccessLevel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="basic_3">3 Basic Templates</option>
                  <option value="all">All Templates</option>
                  <option value="all_custom_branding">All + Custom Branding</option>
                </select>
              </div>
            </div>
          </div>

          {/* Feature Flags */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-3">
              Feature Flags & Capabilities
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              {(
                [
                  ['watermark', 'PDF Watermark'],
                  ['logo', 'Business Logo'],
                  ['signature', 'Signature'],
                  ['customColors', 'Custom Colours'],
                  ['customBranding', 'Custom Branding'],
                  ['upiQr', 'UPI QR Code'],
                  ['paymentLinks', 'Payment Links'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 p-2.5 rounded-lg border border-neutral-200 bg-neutral-50/70 text-xs font-medium text-neutral-800 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft.features[key])}
                    onChange={(e) => updateFeature(key, e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#FF5238]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Watermark Text
                </label>
                <input
                  type="text"
                  value={draft.features.watermarkText}
                  onChange={(e) => updateFeature('watermarkText', e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  GST Invoice Level
                </label>
                <select
                  value={draft.features.gstInvoice}
                  onChange={(e) => updateFeature('gstInvoice', e.target.value as GstInvoiceLevel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="basic">Basic (No HSN/SAC)</option>
                  <option value="full">Full (CGST/SGST/IGST + HSN/SAC)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Recurring Invoices
                </label>
                <select
                  value={draft.features.recurringInvoices}
                  onChange={(e) => updateFeature('recurringInvoices', e.target.value as RecurringLevel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="none">None</option>
                  <option value="basic">Basic</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Payment Reminders
                </label>
                <select
                  value={draft.features.reminders}
                  onChange={(e) => updateFeature('reminders', e.target.value as RecurringLevel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="none">None</option>
                  <option value="basic">Basic</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  WhatsApp / Email Sharing
                </label>
                <select
                  value={draft.features.whatsappEmailSharing}
                  onChange={(e) => updateFeature('whatsappEmailSharing', e.target.value as SharingMode)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="manual">Manual Only</option>
                  <option value="one_click">One-Click</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Reports & Export
                </label>
                <select
                  value={draft.features.reportsAndExport}
                  onChange={(e) => updateFeature('reportsAndExport', e.target.value as ReportsLevel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="none">None</option>
                  <option value="basic_csv">Basic (CSV)</option>
                  <option value="full_csv_excel">Full (CSV / Excel)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Support</label>
                <select
                  value={draft.features.support}
                  onChange={(e) => updateFeature('support', e.target.value as SupportLevel)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#FF5238]"
                >
                  <option value="faq_community">FAQ / Community</option>
                  <option value="email">Email Support</option>
                  <option value="priority">Priority Support</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card Highlights */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Pricing Card Bullet Highlights (one per line)
            </label>
            <textarea
              rows={5}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238] leading-relaxed"
            />
          </div>

          {/* Audit Reason + Actions */}
          <div className="pt-4 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Change Reason (logged in Audit Log)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Updated monthly invoice cap or annual discount"
                className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetDraft}
                className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save & Publish Plan'}
              </button>
            </div>
          </div>
        </form>

        {/* Live Pricing Card Preview */}
        <div className="xl:col-span-4 space-y-3 xl:sticky xl:top-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Live Public Card Preview
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewCycle((c) => (c === 'monthly' ? 'annual' : 'monthly'))}
                  className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  {previewCycle === 'monthly' ? 'Monthly' : 'Annual'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCurrency((c) => (c === 'INR' ? 'USD' : 'INR'))}
                  className="px-2 py-1 rounded border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  {previewCurrency}
                </button>
              </div>
            </div>
            <PlanCard
              plan={livePreviewPlan}
              billingCycle={previewCycle}
              currency={previewCurrency}
              previewMode
              onStartTrial={() => {}}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

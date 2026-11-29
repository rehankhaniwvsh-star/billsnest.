import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileDown,
  QrCode,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  FOUNDER_NAME,
  FOUNDER_ROLE,
  GST_DISCLAIMER,
  INVOICE_TEMPLATES,
  InvoiceTemplateDefinition,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  WHAT_IS_INVOBILL,
} from '../../data/seoPages';
import { formatAmountInWords } from '../../utils/indianAmountWords';
import type { GstTaxMode } from '../../types';

interface InvoiceTemplatePageProps {
  template: InvoiceTemplateDefinition;
  onNavigate: (path: string) => void;
  onUseTemplate: (template: InvoiceTemplateDefinition) => void;
}

/**
 * Reusable single template component powering all /templates/:slug pages.
 * Adding a new template in src/data/seoPages.ts automatically creates a full
 * SEO/AEO/GEO template page with live preview, guide, and FAQ.
 */
export const InvoiceTemplatePage: React.FC<InvoiceTemplatePageProps> = ({
  template,
  onNavigate,
  onUseTemplate,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const sample = template.sampleInvoice;
  const [previewGstMode, setPreviewGstMode] = useState<GstTaxMode>(sample.gstMode || 'single');

  useEffect(() => {
    setPreviewGstMode(sample.gstMode || 'single');
  }, [template.slug, sample.gstMode]);

  const subtotal = sample.items.reduce((acc, item) => acc + item.quantity * item.rate, 0);
  const taxAmount = (subtotal * (sample.taxRate || 0)) / 100;
  const discount = sample.discountAmount || 0;
  const total = Math.max(0, subtotal + taxAmount - discount);
  const hasHsnColumn = sample.items.some((item) => Boolean(item.hsnCode));
  const isGstTemplate = Boolean(sample.gstMode && sample.gstMode !== 'single');

  const otherTemplates = INVOICE_TEMPLATES.filter((t) => t.slug !== template.slug);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const handleUseTemplateWithPreviewMode = () => {
    if (isGstTemplate) {
      onUseTemplate({
        ...template,
        sampleInvoice: {
          ...sample,
          gstMode: previewGstMode,
        },
      });
      return;
    }
    onUseTemplate(template);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)]">
      {/* Top Hero + Breadcrumb + Live Preview Split */}
      <section className="px-5 sm:px-6 pt-8 pb-14 border-b border-[var(--border)] bg-grid-mesh">
        <div className="max-w-6xl mx-auto space-y-8">
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted-foreground)]">
            <ol className="flex items-center gap-1.5 flex-wrap">
              {template.meta.breadcrumbs.map((crumb, idx) => {
                const isLast = idx === template.meta.breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.path}>
                    {idx > 0 && (
                      <li aria-hidden="true">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </li>
                    )}
                    <li aria-current={isLast ? 'page' : undefined}>
                      {isLast ? (
                        <span className="font-semibold text-[var(--foreground)]">{crumb.name}</span>
                      ) : (
                        <a
                          href={crumb.path}
                          onClick={(e) => handleLinkClick(e, crumb.path)}
                          className="hover:text-[var(--foreground)] transition-colors"
                        >
                          {crumb.name}
                        </a>
                      )}
                    </li>
                  </React.Fragment>
                );
              })}
            </ol>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 items-start">
            {/* Left Copy & CTA */}
            <div className="space-y-5">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
                {template.badge} · Free PDF · No Signup
              </p>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight leading-[1.14] text-[#1A202C] dark:text-white">
                {template.meta.h1}
              </h1>

              {/* Visible Author Byline & Last Updated Date */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-orange-600" />
                  <span>
                    By <strong className="text-[var(--foreground)]">{FOUNDER_NAME}</strong> ·{' '}
                    {FOUNDER_ROLE}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-orange-600" />
                  <span>
                    Last updated:{' '}
                    <time
                      dateTime={LAST_UPDATED_ISO}
                      className="font-semibold text-[var(--foreground)]"
                    >
                      {LAST_UPDATED_DISPLAY}
                    </time>
                  </span>
                </span>
              </div>

              <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                {WHAT_IS_INVOBILL}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleUseTemplateWithPreviewMode}
                  className="btn-pill-dark inline-flex items-center gap-2.5 pl-5 pr-3 py-3 text-sm font-bold cursor-pointer group"
                >
                  <span>Use {template.shortTitle} Free</span>
                  <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-white group-hover:bg-white group-hover:text-black transition-colors">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <a
                  href="/templates"
                  onClick={(e) => handleLinkClick(e, '/templates')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-xs sm:text-sm font-semibold text-[var(--foreground)] transition-colors"
                >
                  <span>All {INVOICE_TEMPLATES.length} Templates</span>
                </a>
              </div>

              <div className="pt-3 flex flex-wrap gap-4 text-xs text-[var(--muted-foreground)]">
                <span className="inline-flex items-center gap-1.5">
                  <FileDown className="w-4 h-4 text-orange-600" />
                  <span>Instant A4 PDF &amp; PNG</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-orange-600" />
                  <span>Scannable UPI QR</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>No signup required</span>
                </span>
              </div>
            </div>

            {/* Right Live Sample Invoice Preview Card */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xl overflow-hidden">
              <div
                className="px-5 py-3 flex items-center justify-between text-white"
                style={{ backgroundColor: sample.themeColor || '#FF5238' }}
              >
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-semibold opacity-85">
                    {isGstTemplate ? 'TAX INVOICE · Live Sample Preview' : 'Live Sample Preview'}
                  </p>
                  <p className="text-sm font-extrabold">{sample.businessName}</p>
                </div>
                <span className="font-mono text-xs font-bold bg-black/20 px-2.5 py-1 rounded-md">
                  {sample.invoiceNumber}
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-4 text-xs">
                {isGstTemplate && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
                    <span className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                      Preview GST Split:
                    </span>
                    <div className="inline-flex rounded-lg border border-[var(--border)] p-0.5 bg-[var(--background)] text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPreviewGstMode('cgst_sgst')}
                        className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                          previewGstMode === 'cgst_sgst'
                            ? 'bg-[#1E3A8A] text-white'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        CGST + SGST (Intra-State)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewGstMode('igst')}
                        className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                          previewGstMode === 'igst'
                            ? 'bg-[#1E3A8A] text-white'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        IGST (Inter-State)
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 pb-3 border-b border-[var(--border)]">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                      From
                    </p>
                    <p className="font-bold text-[var(--foreground)] mt-0.5">
                      {sample.businessName}
                    </p>
                    {sample.gstNumber && (
                      <p className="text-[11px] font-mono text-[var(--foreground)]/80 mt-0.5">
                        GSTIN: {sample.gstNumber}
                      </p>
                    )}
                    <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                      {sample.businessAddress}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Bill To
                    </p>
                    <p className="font-bold text-[var(--foreground)] mt-0.5">
                      {sample.clientName}
                    </p>
                    {sample.clientGst && (
                      <p className="text-[11px] font-mono text-[var(--foreground)]/80 mt-0.5">
                        GSTIN: {sample.clientGst}
                      </p>
                    )}
                    <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                      {sample.clientAddress}
                    </p>
                    {sample.placeOfSupply && (
                      <p className="text-[11px] font-semibold text-[var(--foreground)]/80 mt-1">
                        Place of Supply: {sample.placeOfSupply}
                      </p>
                    )}
                  </div>
                </div>

                {/* Sample Line Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                        <th className="py-1.5 pr-2 font-bold">Item / Description</th>
                        {hasHsnColumn && <th className="py-1.5 px-2 font-bold">HSN/SAC</th>}
                        <th className="py-1.5 px-2 font-bold text-right">Qty</th>
                        <th className="py-1.5 pl-2 font-bold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]/60">
                      {sample.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2 pr-2 font-medium text-[var(--foreground)]">
                            {item.description}
                          </td>
                          {hasHsnColumn && (
                            <td className="py-2 px-2 font-mono text-[11px] text-[var(--muted-foreground)]">
                              {item.hsnCode || '—'}
                            </td>
                          )}
                          <td className="py-2 px-2 text-right font-mono text-[var(--muted-foreground)]">
                            {item.quantity}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono font-semibold text-[var(--foreground)]">
                            {sample.currency}
                            {(item.quantity * item.rate).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Math Breakdown */}
                <div className="pt-3 border-t border-[var(--border)] space-y-1.5">
                  <div className="flex justify-between text-[var(--muted-foreground)]">
                    <span>Taxable Subtotal</span>
                    <span className="font-mono">
                      {sample.currency}
                      {subtotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {sample.taxRate > 0 && previewGstMode === 'cgst_sgst' && (
                    <>
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>CGST ({sample.taxRate / 2}%)</span>
                        <span className="font-mono">
                          {sample.currency}
                          {(taxAmount / 2).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>SGST ({sample.taxRate / 2}%)</span>
                        <span className="font-mono">
                          {sample.currency}
                          {(taxAmount / 2).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </>
                  )}
                  {sample.taxRate > 0 && previewGstMode === 'igst' && (
                    <div className="flex justify-between text-[var(--muted-foreground)]">
                      <span>IGST ({sample.taxRate}%)</span>
                      <span className="font-mono">
                        {sample.currency}
                        {taxAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                  {sample.taxRate > 0 && previewGstMode === 'single' && (
                    <div className="flex justify-between text-[var(--muted-foreground)]">
                      <span>Tax / GST ({sample.taxRate}%)</span>
                      <span className="font-mono">
                        {sample.currency}
                        {taxAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Advance / Discount</span>
                      <span className="font-mono">
                        -{sample.currency}
                        {discount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline pt-2 border-t border-[var(--border)]">
                    <span className="font-bold uppercase tracking-wider text-[11px] text-[var(--muted-foreground)]">
                      Balance Due
                    </span>
                    <span className="text-xl font-black font-mono text-[var(--foreground)]">
                      {sample.currency}
                      {total.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {sample.showAmountInWords && (
                    <div className="pt-2 text-[11px] text-[var(--foreground)]/85 bg-[var(--background)] border border-[var(--border)] rounded-lg px-3 py-2">
                      <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--muted-foreground)] block">
                        Amount in Words (Indian Format)
                      </span>
                      <span className="font-semibold">
                        {formatAmountInWords(total, sample.currency)}
                      </span>
                    </div>
                  )}
                </div>

                {sample.notes && (
                  <p className="text-[11px] text-[var(--muted-foreground)] bg-[var(--background)] border border-[var(--border)] rounded-xl p-3 leading-relaxed">
                    {sample.notes}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleUseTemplateWithPreviewMode}
                  className="w-full py-2.5 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Open &amp; Customize This Template Free</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AEO Direct Question Section + Included Fields */}
      <section className="px-5 sm:px-6 py-12 sm:py-16">
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              {template.introQuestion}
            </h2>
            <p className="text-sm sm:text-base text-[var(--foreground)]/90 leading-relaxed">
              {template.introAnswer}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-7 space-y-4">
            <h2 className="text-lg sm:text-xl font-extrabold text-[var(--foreground)]">
              What fields are included in this {template.shortTitle.toLowerCase()}?
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-[var(--muted-foreground)]">
              {template.includedFields.map((field, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{field}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 3-Step How to Fill Guide */}
          <div className="space-y-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              How to fill this {template.shortTitle.toLowerCase()} in 3 steps
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {template.howToFillSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 space-y-2.5"
                >
                  <span className="inline-flex w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 font-mono font-bold text-xs items-center justify-center">
                    0{idx + 1}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {template.showGstNote && (
            <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/25 bg-amber-500/5 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
              <strong className="text-[var(--foreground)]">Important GST note:</strong>{' '}
              {GST_DISCLAIMER}
            </div>
          )}
        </div>
      </section>

      {/* Template FAQs */}
      <section className="px-5 sm:px-6 py-12 sm:py-16 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-4xl mx-auto space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            {template.shortTitle} FAQs
          </h2>
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--background)] overflow-hidden">
            {template.faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--muted)]/50 transition-colors"
                  >
                    <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                      {faq.question}
                    </h3>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--muted-foreground)] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Related Templates Strip */}
      <section className="px-5 sm:px-6 py-12 border-t border-[var(--border)]">
        <div className="max-w-6xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-[var(--foreground)]">
              More Free Indian Invoice &amp; Bill Templates
            </h2>
            <a
              href="/templates"
              onClick={(e) => handleLinkClick(e, '/templates')}
              className="text-xs font-bold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Browse all {INVOICE_TEMPLATES.length} templates</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {otherTemplates.slice(0, 5).map((other) => (
              <a
                key={other.slug}
                href={other.path}
                onClick={(e) => handleLinkClick(e, other.path)}
                className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-orange-500/40 transition-colors flex flex-col justify-between gap-2"
              >
                <span className="text-xs font-bold text-[var(--foreground)]">
                  {other.shortTitle}
                </span>
                <span className="text-[11px] text-orange-600 font-semibold inline-flex items-center gap-1">
                  <span>View format</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

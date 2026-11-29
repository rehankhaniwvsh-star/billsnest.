import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import {
  CORE_PAGES,
  GST_DISCLAIMER,
  HOME_FAQS,
  INVOICE_TEMPLATES,
  InvoiceTemplateDefinition,
  WHAT_IS_INVOBILL,
} from '../../data/seoPages';

interface TemplatesHubPageProps {
  onNavigate: (path: string) => void;
  onUseTemplate: (template: InvoiceTemplateDefinition) => void;
}

export const TemplatesHubPage: React.FC<TemplatesHubPageProps> = ({
  onNavigate,
  onUseTemplate,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const meta = CORE_PAGES['/templates'];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)]">
      {/* Breadcrumb + Hero Header */}
      <section className="px-5 sm:px-6 pt-8 pb-12 border-b border-[var(--border)] bg-grid-mesh">
        <div className="max-w-6xl mx-auto space-y-6">
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted-foreground)]">
            <ol className="flex items-center gap-1.5 flex-wrap">
              <li>
                <a
                  href="/"
                  onClick={(e) => handleLinkClick(e, '/')}
                  className="hover:text-[var(--foreground)] transition-colors"
                >
                  Home
                </a>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5" />
              </li>
              <li aria-current="page" className="font-semibold text-[var(--foreground)]">
                Templates
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              Free India-Ready Formats · No Signup · No Watermark
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight leading-[1.14] text-[#1A202C] dark:text-white">
              {meta.h1}
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              {WHAT_IS_INVOBILL} Pick any ready-made template below to preview realistic Indian line items, follow our quick filling guide, or open it directly in the invoice maker.
            </p>
          </div>
        </div>
      </section>

      {/* Reusable Templates Grid */}
      <section className="px-5 sm:px-6 py-12 sm:py-16">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {INVOICE_TEMPLATES.map((tpl) => {
              const sampleSubtotal = tpl.sampleInvoice.items.reduce(
                (acc, item) => acc + item.quantity * item.rate,
                0
              );
              const taxAmt = (sampleSubtotal * (tpl.sampleInvoice.taxRate || 0)) / 100;
              const grandTotal = Math.max(
                0,
                sampleSubtotal + taxAmt - (tpl.sampleInvoice.discountAmount || 0)
              );

              return (
                <article
                  key={tpl.slug}
                  className="group rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 flex flex-col justify-between gap-5 hover:border-orange-500/40 hover:shadow-lg transition-all"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-600 bg-orange-500/10 border border-orange-500/20 px-2.5 py-1 rounded-md">
                        <FileText className="w-3.5 h-3.5" />
                        <span>{tpl.badge}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[var(--muted-foreground)]">
                        PDF · ₹0
                      </span>
                    </div>

                    <div>
                      <h2 className="text-lg font-extrabold text-[var(--foreground)] group-hover:text-orange-600 transition-colors">
                        <a
                          href={tpl.path}
                          onClick={(e) => handleLinkClick(e, tpl.path)}
                        >
                          {tpl.name}
                        </a>
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)] mt-1">
                        Best for: {tpl.audience}
                      </p>
                    </div>

                    {/* Mini Live Preview Snapshot */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                        <span className="font-bold text-[var(--foreground)] truncate">
                          {tpl.sampleInvoice.businessName}
                        </span>
                        <span className="font-mono text-[10px] text-orange-600 font-bold shrink-0">
                          {tpl.sampleInvoice.invoiceNumber}
                        </span>
                      </div>
                      <div className="space-y-1 text-[11px] text-[var(--muted-foreground)]">
                        {tpl.sampleInvoice.items.slice(0, 2).map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-2">
                            <span className="truncate">{item.description}</span>
                            <span className="font-mono text-[var(--foreground)] shrink-0">
                              {tpl.sampleInvoice.currency}
                              {(item.quantity * item.rate).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between font-bold text-[var(--foreground)]">
                        <span className="text-[11px] text-[var(--muted-foreground)]">Sample Total</span>
                        <span className="font-mono">
                          {tpl.sampleInvoice.currency}
                          {grandTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs text-[var(--muted-foreground)]">
                      {tpl.includedFields.slice(0, 3).map((field, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{field}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2.5 pt-2 border-t border-[var(--border)]">
                    <button
                      type="button"
                      onClick={() => onUseTemplate(tpl)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--foreground)] hover:opacity-90 text-[var(--background)] text-xs font-bold transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                      <span>Use Free</span>
                    </button>
                    <a
                      href={tpl.path}
                      onClick={(e) => handleLinkClick(e, tpl.path)}
                      className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-xs font-semibold text-[var(--foreground)] transition-colors whitespace-nowrap"
                    >
                      <span>Preview &amp; Guide</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Honest GST Note */}
          <div className="mt-10 p-4 sm:p-5 rounded-2xl border border-amber-500/25 bg-amber-500/5 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
            <strong className="text-[var(--foreground)]">Note on GST &amp; tax fields:</strong>{' '}
            {GST_DISCLAIMER}
          </div>
        </div>
      </section>

      {/* Template Hub FAQs */}
      <section className="px-5 sm:px-6 py-12 sm:py-16 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              Frequently Asked Questions About Free Invoice Templates
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Clear answers about pricing, signup requirements, watermarks, GST fields, and mobile PDF downloads.
            </p>
          </div>

          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--background)] overflow-hidden">
            {HOME_FAQS.map((faq, idx) => {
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
    </main>
  );
};

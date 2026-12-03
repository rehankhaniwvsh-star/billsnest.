import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  Scale,
  User,
} from 'lucide-react';
import {
  COMPARE_FAQS,
  COMPARE_ROWS,
  CORE_PAGES,
  FOUNDER_NAME,
  FOUNDER_ROLE,
  GST_DISCLAIMER,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  WHAT_IS_NAVOBILL,
} from '../../data/seoPages';

interface ComparePageProps {
  onNavigate: (path: string) => void;
}

export const ComparePage: React.FC<ComparePageProps> = ({ onNavigate }) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const meta = CORE_PAGES['/compare'];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)]">
      {/* Header & Breadcrumb */}
      <section className="px-5 sm:px-6 pt-8 pb-12 border-b border-[var(--border)] bg-grid-mesh">
        <div className="max-w-6xl mx-auto space-y-5">
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted-foreground)]">
            <ol className="flex items-center gap-1.5 flex-wrap">
              {meta.breadcrumbs.map((crumb, idx) => {
                const isLast = idx === meta.breadcrumbs.length - 1;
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

          <div className="max-w-3xl space-y-3.5">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600 inline-flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              <span>Honest Invoice Software Comparison · India</span>
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.16] text-[#1A202C] dark:text-white">
              {meta.h1}
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              {WHAT_IS_NAVOBILL}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)] pt-1">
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
                  <time dateTime={LAST_UPDATED_ISO} className="font-semibold text-[var(--foreground)]">
                    {LAST_UPDATED_DISPLAY}
                  </time>
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Verification Notice + Side-by-Side Table */}
      <section className="px-5 sm:px-6 py-12 sm:py-16">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5 flex items-start gap-3 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-[var(--foreground)]">Verification note:</strong> Third-party
              pricing, free limits, and plan features change over time. Rather than guessing, every
              competitor detail that should be checked against the vendor’s live pricing page is
              explicitly marked <code className="font-mono font-bold text-amber-700 dark:text-amber-400">[VERIFY]</code>.
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              How does Navobill compare with Vyapar, Zoho Invoice, and Refrens?
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed max-w-3xl">
              Navobill is built for speed—open your mobile or desktop browser, pick an Indian
              template, and export a clean PDF without mandatory signup. Vyapar, Zoho Invoice, and
              Refrens are broader platforms that may suit shops needing full inventory or CRM
              suites.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[780px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--muted)]/60">
                    <th className="py-4 px-4 font-extrabold text-[var(--foreground)] w-[18%]">
                      Criterion
                    </th>
                    <th className="py-4 px-4 font-extrabold text-orange-600 bg-orange-500/5 w-[22%]">
                      Navobill
                    </th>
                    <th className="py-4 px-4 font-extrabold text-[var(--foreground)] w-[20%]">
                      Vyapar
                    </th>
                    <th className="py-4 px-4 font-extrabold text-[var(--foreground)] w-[20%]">
                      Zoho Invoice
                    </th>
                    <th className="py-4 px-4 font-extrabold text-[var(--foreground)] w-[20%]">
                      Refrens
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {COMPARE_ROWS.map((row, idx) => (
                    <tr key={idx} className="align-top">
                      <th className="py-4 px-4 font-bold text-[var(--foreground)] bg-[var(--background)]/40">
                        {row.criterion}
                      </th>
                      <td className="py-4 px-4 font-medium text-[var(--foreground)] bg-orange-500/5 leading-relaxed">
                        {row.navobill}
                      </td>
                      <td className="py-4 px-4 text-[var(--muted-foreground)] leading-relaxed">
                        {row.vyapar}
                      </td>
                      <td className="py-4 px-4 text-[var(--muted-foreground)] leading-relaxed">
                        {row.zohoInvoice}
                      </td>
                      <td className="py-4 px-4 text-[var(--muted-foreground)] leading-relaxed">
                        {row.refrens}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CTA Card */}
          <div className="rounded-2xl border border-orange-500/25 bg-orange-500/5 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
                Try Before You Commit
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--foreground)]">
                Test Navobill right now — no signup needed
              </h2>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                Create a GST or freelance PDF invoice with CGST/SGST/IGST, HSN/SAC, and Amount in
                Words in under two minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <a
                href="/invoice-generator"
                onClick={(e) => handleLinkClick(e, '/invoice-generator')}
                className="btn-pill-dark inline-flex items-center gap-2 pl-5 pr-3 py-2.5 text-xs sm:text-sm font-bold"
              >
                <span>Open Invoice Generator</span>
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </a>
              <a
                href="/templates/gst-invoice"
                onClick={(e) => handleLinkClick(e, '/templates/gst-invoice')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-xs sm:text-sm font-semibold text-[var(--foreground)] transition-colors"
              >
                <span>Preview GST Format</span>
              </a>
            </div>
          </div>

          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
            <strong className="text-[var(--foreground)]">Note:</strong> {GST_DISCLAIMER}
          </p>
        </div>
      </section>

      {/* Comparison FAQs */}
      <section className="px-5 sm:px-6 py-12 sm:py-16 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-4xl mx-auto space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            Comparison FAQs
          </h2>
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--background)] overflow-hidden">
            {COMPARE_FAQS.map((faq, idx) => {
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

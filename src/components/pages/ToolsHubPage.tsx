import React, { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronRight,
  Hash,
  QrCode,
  Sparkles,
  Type,
  User,
} from 'lucide-react';
import {
  CORE_PAGES,
  FOUNDER_NAME,
  FOUNDER_ROLE,
  FREE_TOOLS,
  FreeToolSlug,
  GST_DISCLAIMER,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  TOOLS_HUB_FAQS,
  WHAT_IS_NAVOBILL,
} from '../../data/seoPages';

interface ToolsHubPageProps {
  onNavigate: (path: string) => void;
}

const TOOL_ICONS: Record<FreeToolSlug, React.ReactNode> = {
  'gst-calculator': <Calculator className="w-5 h-5 text-orange-600" />,
  'amount-to-words': <Type className="w-5 h-5 text-orange-600" />,
  'upi-qr-generator': <QrCode className="w-5 h-5 text-orange-600" />,
  'invoice-number-generator': <Hash className="w-5 h-5 text-orange-600" />,
};

export const ToolsHubPage: React.FC<ToolsHubPageProps> = ({ onNavigate }) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const meta = CORE_PAGES['/tools'];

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
                Free Tools
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              Free Browser Utilities · ₹0 · No Signup Required
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight leading-[1.14] text-[#1A202C] dark:text-white">
              {meta.h1}
            </h1>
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
              {WHAT_IS_NAVOBILL} Use these fast, browser-only Indian billing calculators and generators alongside our invoice builder—zero login walls and zero data uploaded.
            </p>
          </div>
        </div>
      </section>

      {/* Free Tools Grid */}
      <section className="px-5 sm:px-6 py-12 sm:py-16">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FREE_TOOLS.map((tool) => (
              <article
                key={tool.slug}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-7 flex flex-col justify-between gap-5 hover:border-orange-500/40 hover:shadow-lg transition-all"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                      {TOOL_ICONS[tool.slug]}
                    </div>
                    <span className="text-[11px] font-bold font-mono text-orange-600 bg-orange-500/10 border border-orange-500/20 px-2.5 py-1 rounded-md">
                      {tool.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-xl font-extrabold text-[var(--foreground)] group-hover:text-orange-600 transition-colors">
                      <a
                        href={tool.path}
                        onClick={(e) => handleLinkClick(e, tool.path)}
                      >
                        {tool.name}
                      </a>
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                      {tool.summary}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border)]">
                  <a
                    href={tool.path}
                    onClick={(e) => handleLinkClick(e, tool.path)}
                    className="btn-pill-dark inline-flex items-center gap-2 pl-4 pr-2.5 py-2 text-xs font-bold group/btn"
                  >
                    <span>Open {tool.shortTitle}</span>
                    <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-white group-hover/btn:bg-white group-hover/btn:text-black transition-colors">
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </a>

                  <a
                    href={`/templates/${tool.relatedTemplateSlug}`}
                    onClick={(e) => handleLinkClick(e, `/templates/${tool.relatedTemplateSlug}`)}
                    className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-orange-600 transition-colors"
                  >
                    Matching Template →
                  </a>
                </div>
              </article>
            ))}
          </div>

          {/* Direct CTA to Full Invoice Generator */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
                All-in-One PDF Builder
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--foreground)]">
                Need a complete Indian invoice PDF with GST, Amount in Words &amp; UPI QR?
              </h2>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                All four utilities are already built right into Navobill’s free online invoice generator and 15 ready-made templates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="/invoice-generator"
                onClick={(e) => handleLinkClick(e, '/invoice-generator')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs sm:text-sm font-bold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create Free Invoice</span>
              </a>
              <a
                href="/templates"
                onClick={(e) => handleLinkClick(e, '/templates')}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-xs sm:text-sm font-semibold text-[var(--foreground)] transition-colors"
              >
                <span>Browse 15 Templates</span>
              </a>
            </div>
          </div>

          {/* Honest GST Note */}
          <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/25 bg-amber-500/5 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
            <strong className="text-[var(--foreground)]">Important GST note:</strong>{' '}
            {GST_DISCLAIMER}
          </div>
        </div>
      </section>

      {/* Hub FAQs */}
      <section className="px-5 sm:px-6 py-12 sm:py-16 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              Free Billing &amp; GST Tools FAQs
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Quick answers about pricing, privacy, mobile compatibility, and GST calculations.
            </p>
          </div>

          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--background)] overflow-hidden">
            {TOOLS_HUB_FAQS.map((faq, idx) => {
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

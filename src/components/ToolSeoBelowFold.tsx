import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import {
  GST_DISCLAIMER,
  INVOICE_TEMPLATES,
  TOOL_FAQS,
  WHAT_IS_INVOBILL,
} from '../data/seoPages';

interface ToolSeoBelowFoldProps {
  onNavigate: (path: string) => void;
}

export const ToolSeoBelowFold: React.FC<ToolSeoBelowFoldProps> = ({ onNavigate }) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <section
      aria-label="About Invobill Invoice Generator and FAQs"
      className="border-t border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] px-5 sm:px-6 py-12 sm:py-16"
    >
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A202C] dark:text-white">
            Free Online Invoice Generator — Instant PDF, No Signup, No Watermark
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
            {WHAT_IS_INVOBILL}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {INVOICE_TEMPLATES.map((tpl) => (
              <a
                key={tpl.slug}
                href={tpl.path}
                onClick={(e) => handleLink(e, tpl.path)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 text-xs font-semibold text-[var(--foreground)] transition-colors"
              >
                <span>{tpl.shortTitle}</span>
                <ArrowRight className="w-3 h-3 text-orange-600" />
              </a>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-xl font-extrabold text-[var(--foreground)]">
            How do I download a free PDF invoice without a watermark?
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Fill in your business name, client details, and line items in the editor above, choose your currency (₹ INR, $ USD, € EUR, £ GBP) and optional tax percentage, then tap Export PDF. Invobill builds the PDF directly in your browser with no signup and no watermark.
          </p>
          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed pt-1">
            <strong className="text-[var(--foreground)]">GST Note:</strong> {GST_DISCLAIMER}
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--foreground)]">
            Invoice Generator FAQs
          </h2>
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--background)] overflow-hidden">
            {TOOL_FAQS.map((faq, idx) => {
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
      </div>
    </section>
  );
};

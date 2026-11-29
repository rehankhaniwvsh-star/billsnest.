import React from 'react';
import { ArrowRight, CheckCircle2, FileText, Sparkles } from 'lucide-react';
import {
  GST_DISCLAIMER,
  INVOICE_TEMPLATES,
  InvoiceTemplateDefinition,
  WHAT_IS_INVOBILL,
} from '../data/seoPages';

interface HomeAeoOverviewSectionProps {
  onNavigate: (path: string) => void;
  onUseTemplate: (template: InvoiceTemplateDefinition) => void;
}

export const HomeAeoOverviewSection: React.FC<HomeAeoOverviewSectionProps> = ({
  onNavigate,
  onUseTemplate,
}) => {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <section
      id="what-is-invobill"
      className="px-5 sm:px-6 py-14 sm:py-20 border-t border-[var(--border)] bg-[var(--card)]"
    >
      <div className="max-w-6xl mx-auto space-y-14">
        {/* What is Invobill? — Consistent quotable AEO/GEO definition */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-start">
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              Free Online Invoice Maker · India
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A202C] dark:text-white">
              What is Invobill?
            </h2>
            <p className="text-sm sm:text-base text-[var(--foreground)] leading-relaxed">
              {WHAT_IS_INVOBILL}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="/invoice-generator"
                onClick={(e) => handleLink(e, '/invoice-generator')}
                className="btn-pill-dark inline-flex items-center gap-2 pl-5 pr-3 py-2.5 text-xs sm:text-sm font-bold"
              >
                <span>Open Free Invoice Generator</span>
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </a>
              <a
                href="/templates"
                onClick={(e) => handleLink(e, '/templates')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-xs sm:text-sm font-semibold text-[var(--foreground)] transition-colors"
              >
                <span>Browse All 6 Templates</span>
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 sm:p-6 space-y-3">
            <h3 className="text-sm font-extrabold text-[var(--foreground)]">
              Concrete facts included at ₹0
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--muted-foreground)]">
              {[
                'Price: ₹0 (free online invoice generator, no credit card needed)',
                'Access: No signup required — drafts save locally on your browser',
                'Output: Clean A4 PDF & PNG export with zero watermark',
                'Fields: Business & client info, itemized rows, optional GST %, discounts, bank IFSC & UPI QR',
                'Currencies: INR (₹), USD ($), EUR (€), GBP (£), and more',
              ].map((fact, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 3-Step How It Works */}
        <div className="space-y-6 pt-6 border-t border-[var(--border)]">
          <div className="max-w-3xl space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A202C] dark:text-white">
              How do I create a free invoice in 3 steps?
            </h2>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              Creating a watermark-free invoice takes under two minutes on phone or desktop. Open Invobill’s free generator or pick an Indian template, enter your business, client, and line items in ₹ or $, add optional GST or UPI QR details, and download a clean PDF immediately with no signup.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                num: '01',
                title: 'Enter your business, client & items',
                body: 'Type your name or shop details, client info, invoice number, due date, and itemized quantities and rates with live total math.',
              },
              {
                num: '02',
                title: 'Add optional GST, brand color & UPI QR',
                body: 'Pick Modern, Classic, or Minimal layout, add an optional tax percentage or discount, and include your UPI ID or bank IFSC.',
              },
              {
                num: '03',
                title: 'Download clean PDF with no watermark',
                body: 'Export an A4 PDF or PNG directly from your browser and share it on WhatsApp or email—no signup wall, no watermark.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 sm:p-6 space-y-2.5"
              >
                <span className="inline-flex w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 font-mono font-bold text-xs items-center justify-center">
                  {step.num}
                </span>
                <h3 className="text-base font-extrabold text-[var(--foreground)]">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 6 India-Ready Template Quick Links */}
        <div className="space-y-6 pt-6 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1A202C] dark:text-white">
                Which free invoice templates can I customize?
              </h2>
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                Start faster with ready-made Indian bill formats for freelancers, GST billing, tailors, photographers, tutors, and home bakers.
              </p>
            </div>
            <a
              href="/templates"
              onClick={(e) => handleLink(e, '/templates')}
              className="text-xs sm:text-sm font-bold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              <span>Explore templates hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {INVOICE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.slug}
                className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 flex flex-col justify-between gap-4 hover:border-orange-500/40 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{tpl.badge}</span>
                    </span>
                    <span className="text-[11px] font-mono text-[var(--muted-foreground)]">
                      Free PDF
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[var(--foreground)]">
                    <a
                      href={tpl.path}
                      onClick={(e) => handleLink(e, tpl.path)}
                      className="hover:text-orange-600 transition-colors"
                    >
                      {tpl.name}
                    </a>
                  </h3>
                  <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                    {tpl.audience}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--foreground)] text-[var(--background)] text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-orange-400" />
                    <span>Use Free</span>
                  </button>
                  <a
                    href={tpl.path}
                    onClick={(e) => handleLink(e, tpl.path)}
                    className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-orange-600 transition-colors ml-auto inline-flex items-center gap-1"
                  >
                    <span>Preview &amp; Guide</span>
                    <ArrowRight className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
            <strong className="text-[var(--foreground)]">Note:</strong> {GST_DISCLAIMER}
          </p>
        </div>
      </div>
    </section>
  );
};

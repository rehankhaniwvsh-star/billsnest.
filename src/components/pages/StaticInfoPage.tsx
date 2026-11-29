import React from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BUSINESS_LOCATION,
  CONTACT_EMAIL,
  CORE_PAGES,
  FOUNDER_NAME,
  FOUNDER_ORIGIN_STORY,
  FOUNDER_ROLE,
  GST_DISCLAIMER,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  WHAT_IS_INVOBILL,
} from '../../data/seoPages';

interface StaticInfoPageProps {
  page: 'about' | 'contact' | 'privacy';
  onNavigate: (path: string) => void;
}

export const StaticInfoPage: React.FC<StaticInfoPageProps> = ({ page, onNavigate }) => {
  const path = `/${page}`;
  const meta = CORE_PAGES[path];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)] px-5 sm:px-6 pt-8 pb-16">
      <div className="max-w-3xl mx-auto space-y-8">
        <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted-foreground)]">
          <ol className="flex items-center gap-1.5">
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
            <li aria-current="page" className="font-semibold text-[var(--foreground)] capitalize">
              {page}
            </li>
          </ol>
        </nav>

        <header className="space-y-3 pb-6 border-b border-[var(--border)]">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A202C] dark:text-white">
            {meta.h1}
          </h1>
          {(page === 'privacy' || page === 'about') && (
            <p className="text-xs text-[var(--muted-foreground)] inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-orange-600" />
              <span>
                Last updated:{' '}
                <time dateTime={LAST_UPDATED_ISO} className="font-semibold text-[var(--foreground)]">
                  {LAST_UPDATED_DISPLAY}
                </time>
              </span>
            </p>
          )}
        </header>

        {page === 'about' && (
          <div className="space-y-8 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
            <section className="space-y-3">
              <h2 className="text-xl font-extrabold text-[var(--foreground)]">What is Invobill?</h2>
              <p className="text-[var(--foreground)]">{WHAT_IS_INVOBILL}</p>
            </section>

            {/* Founder & Origin Story */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center font-extrabold text-base shrink-0">
                    {FOUNDER_NAME.charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[var(--foreground)]">
                      Meet the Founder: {FOUNDER_NAME}
                    </h2>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {FOUNDER_ROLE} · {BUSINESS_LOCATION}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm text-[var(--foreground)]/90 leading-relaxed">
                {FOUNDER_ORIGIN_STORY}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[var(--foreground)]">Location</p>
                    <p className="text-[var(--muted-foreground)]">{BUSINESS_LOCATION}</p>
                  </div>
                </div>

                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 p-3 flex items-start gap-2 transition-colors"
                >
                  <Mail className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--foreground)]">Email</p>
                    <p className="font-mono text-orange-600 truncate">{CONTACT_EMAIL}</p>
                  </div>
                </a>

                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 p-3 flex items-start gap-2 transition-colors"
                >
                  <Instagram className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--foreground)] flex items-center gap-1">
                      <span>Instagram</span>
                      <ExternalLink className="w-3 h-3 text-[var(--muted-foreground)]" />
                    </p>
                    <p className="font-mono text-orange-600 truncate">@{INSTAGRAM_HANDLE}</p>
                  </div>
                </a>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-extrabold text-[var(--foreground)]">
                What features are included?
              </h2>
              <ul className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-sm text-[var(--foreground)]">
                {[
                  'Create and download A4 PDF and PNG invoices directly from your browser',
                  'No signup required to start creating, previewing, or exporting invoices',
                  'Multi-currency support including INR (₹), USD ($), EUR (€), and GBP (£)',
                  'GST billing fields: Supplier & Buyer GSTIN, Place of Supply, HSN/SAC column, CGST+SGST or IGST split, and Amount in Words (Indian format)',
                  'Scannable UPI QR codes and bank transfer details on bills',
                  '6 India-specific templates for freelancers, GST billing, tailors, photographers, tutors, and home bakers',
                ].map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-extrabold text-[var(--foreground)]">
                Built for mobile-first businesses in India
              </h2>
              <p>
                Most independent earners in India—freelancers, home tutors, boutique tailors, wedding photographers, and home bakers—send bills straight from their phone on WhatsApp or email. Invobill is designed to load quickly on mobile browsers without forcing app downloads or monthly subscriptions.
              </p>
            </section>

            <div className="p-4 rounded-2xl border border-amber-500/25 bg-amber-500/5 text-xs sm:text-sm">
              <strong className="text-[var(--foreground)]">Tax &amp; GST Note:</strong> {GST_DISCLAIMER}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/invoice-generator"
                onClick={(e) => handleLinkClick(e, '/invoice-generator')}
                className="btn-pill-dark inline-flex items-center gap-2.5 pl-5 pr-3 py-3 text-sm font-bold"
              >
                <span>Open Free Invoice Generator</span>
                <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </a>
              <a
                href="/compare"
                onClick={(e) => handleLinkClick(e, '/compare')}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-xs sm:text-sm font-semibold text-[var(--foreground)] transition-colors"
              >
                <span>Compare Invobill vs Alternatives</span>
              </a>
            </div>
          </div>
        )}

        {page === 'contact' && (
          <div className="space-y-6 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
            <p>
              Have feedback, found a bug, or want us to add a new Indian bill template (for example, salon bill, car rental invoice, or gym fee receipt)? Reach out to {FOUNDER_NAME} ({FOUNDER_ROLE}) using the channels below.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-orange-500/40 transition-colors space-y-2"
              >
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-[var(--foreground)]">Email Support</h2>
                <p className="text-xs font-mono text-orange-600">{CONTACT_EMAIL}</p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  For support inquiries, privacy requests, or template suggestions.
                </p>
              </a>

              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-orange-500/40 transition-colors space-y-2"
              >
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center">
                  <Instagram className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-[var(--foreground)] flex items-center gap-1.5">
                  <span>Instagram</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                </h2>
                <p className="text-xs font-mono text-orange-600">@{INSTAGRAM_HANDLE}</p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  DM us for quick template ideas, freelance tips, and product updates.
                </p>
              </a>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
              <User className="w-4 h-4 text-orange-600 shrink-0" />
              <span>
                Operated by <strong className="text-[var(--foreground)]">{FOUNDER_NAME}</strong> (
                {FOUNDER_ROLE}) · {BUSINESS_LOCATION}
              </span>
            </div>
          </div>
        )}

        {page === 'privacy' && (
          <div className="space-y-7 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
            <section className="space-y-2.5">
              <h2 className="text-xl font-extrabold text-[var(--foreground)] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>Does Invobill store my invoices without signup?</span>
              </h2>
              <p>
                When you use Invobill without signing in, your invoice drafts and previously billed client names are stored locally inside your own browser (localStorage) on your phone or computer. PDFs and PNGs are rendered directly in your browser.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-xl font-extrabold text-[var(--foreground)]">
                What data is stored if I optionally sign in?
              </h2>
              <p>
                Signing in with Google or Email is completely optional. If you choose to sign in for cloud sync across devices, your account name, email, saved invoices, and subscription status are stored in Firebase Firestore under strict per-user access rules so only your authenticated account can read or modify them.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-xl font-extrabold text-[var(--foreground)]">
                Analytics, payments, and data deletion
              </h2>
              <p>
                Invobill uses Google Analytics / Google Tag Manager to understand aggregate page visits and improve page speed. Optional paid plan checkouts are processed via Razorpay; Invobill never stores raw card or UPI PIN details. To request deletion of an optional signed-in account, email{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-orange-600 font-semibold hover:underline">
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  );
};

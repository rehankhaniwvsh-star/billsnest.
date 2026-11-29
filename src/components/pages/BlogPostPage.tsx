import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  User,
} from 'lucide-react';
import {
  BlogPostDefinition,
  GST_DISCLAIMER,
  getTemplateBySlug,
  InvoiceTemplateDefinition,
} from '../../data/seoPages';

interface BlogPostPageProps {
  post: BlogPostDefinition;
  onNavigate: (path: string) => void;
  onUseTemplate: (template: InvoiceTemplateDefinition) => void;
}

export const BlogPostPage: React.FC<BlogPostPageProps> = ({
  post,
  onNavigate,
  onUseTemplate,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const relatedTemplate = getTemplateBySlug(post.relatedTemplateSlug);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)]">
      <article className="px-5 sm:px-6 pt-8 pb-16">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted-foreground)]">
            <ol className="flex items-center gap-1.5 flex-wrap">
              {post.meta.breadcrumbs.map((crumb, idx) => {
                const isLast = idx === post.meta.breadcrumbs.length - 1;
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

          {/* Header & Visible Byline + Last Updated Date */}
          <header className="space-y-4 pb-6 border-b border-[var(--border)]">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              {post.meta.ogLabel}
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.16] text-[#1A202C] dark:text-white">
              {post.meta.h1}
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              {post.summary}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-orange-600" />
                <span>
                  By <strong className="text-[var(--foreground)]">{post.author}</strong>
                  {post.authorRole ? ` · ${post.authorRole}` : ''}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-orange-600" />
                <span>
                  Last updated:{' '}
                  <time dateTime={post.updatedDate} className="font-semibold text-[var(--foreground)]">
                    {post.updatedDisplay}
                  </time>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{post.readingTime}</span>
              </span>
            </div>
          </header>

          {/* Structured AEO / GEO Sections */}
          <div className="space-y-10">
            {post.sections.map((section, idx) => (
              <section key={idx} className="space-y-3.5">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--foreground)]">
                  {section.heading}
                </h2>
                <p className="text-sm sm:text-base text-[var(--foreground)] leading-relaxed font-medium">
                  {section.directAnswer}
                </p>
                {section.details.map((para, pIdx) => (
                  <p
                    key={pIdx}
                    className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed"
                  >
                    {para}
                  </p>
                ))}
                {section.checklist && (
                  <ul className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-xs sm:text-sm text-[var(--foreground)]">
                    {section.checklist.map((item, cIdx) => (
                      <li key={cIdx} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {post.showGstNote && (
            <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/25 bg-amber-500/5 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
              <strong className="text-[var(--foreground)]">Disclaimer:</strong> {GST_DISCLAIMER}
            </div>
          )}

          {/* Related Free Template CTA */}
          {relatedTemplate && (
            <div className="rounded-2xl border border-orange-500/25 bg-orange-500/5 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
                  Ready-to-Use Free Format
                </p>
                <h2 className="text-lg font-extrabold text-[var(--foreground)]">
                  Try the {relatedTemplate.name}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                  No signup, no watermark—export a clean PDF directly from your browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUseTemplate(relatedTemplate)}
                className="btn-pill-dark inline-flex items-center gap-2 pl-5 pr-3 py-2.5 text-xs font-bold cursor-pointer shrink-0 self-start sm:self-center"
              >
                <span>Open Free Template</span>
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            </div>
          )}

          {/* Post FAQs */}
          <section className="space-y-4 pt-4 border-t border-[var(--border)]">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--foreground)]">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--card)] overflow-hidden">
              {post.faqs.map((faq, idx) => {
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
          </section>
        </div>
      </article>
    </main>
  );
};

import React from 'react';
import { ArrowRight, Calendar, ChevronRight, Clock, User } from 'lucide-react';
import { BLOG_POSTS, CORE_PAGES, WHAT_IS_NAVOBILL } from '../../data/seoPages';

interface BlogHubPageProps {
  onNavigate: (path: string) => void;
}

export const BlogHubPage: React.FC<BlogHubPageProps> = ({ onNavigate }) => {
  const meta = CORE_PAGES['/blog'];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)]">
      <section className="px-5 sm:px-6 pt-8 pb-12 border-b border-[var(--border)] bg-grid-mesh">
        <div className="max-w-5xl mx-auto space-y-5">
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
              <li aria-current="page" className="font-semibold text-[var(--foreground)]">
                Blog
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              Invoicing &amp; Billing Guides · India
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A202C] dark:text-white">
              {meta.h1}
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              {WHAT_IS_NAVOBILL}
            </p>
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-6 py-12 sm:py-16">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {BLOG_POSTS.map((post) => (
            <article
              key={post.slug}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 flex flex-col justify-between gap-5 hover:border-orange-500/40 hover:shadow-md transition-all"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-foreground)]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-orange-600" />
                    <time dateTime={post.updatedDate}>Updated {post.updatedDisplay}</time>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{post.readingTime}</span>
                  </span>
                </div>

                <h2 className="text-lg font-extrabold leading-snug text-[var(--foreground)]">
                  <a
                    href={post.path}
                    onClick={(e) => handleLinkClick(e, post.path)}
                    className="hover:text-orange-600 transition-colors"
                  >
                    {post.title}
                  </a>
                </h2>

                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {post.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[var(--muted-foreground)]">
                  <User className="w-3.5 h-3.5" />
                  <span>{post.author}</span>
                </span>
                <a
                  href={post.path}
                  onClick={(e) => handleLinkClick(e, post.path)}
                  className="font-bold text-orange-600 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Read guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
};

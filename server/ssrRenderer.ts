import {
  BRAND_NAME,
  BRAND_TAGLINE,
  BUSINESS_LOCATION,
  COMPARE_FAQS,
  COMPARE_ROWS,
  CONTACT_EMAIL,
  DEFAULT_SITE_URL,
  FOUNDER_NAME,
  FOUNDER_ORIGIN_STORY,
  FOUNDER_ROLE,
  FREE_TOOLS,
  GST_DISCLAIMER,
  HOME_FAQS,
  HOME_HOW_TO_STEPS,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  INVOICE_TEMPLATES,
  BLOG_POSTS,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  TOOL_FAQS,
  TOOLS_HUB_FAQS,
  WHAT_IS_NAVOBILL,
  getAllSitemapPages,
  getBlogPostBySlug,
  getPageMetaForPath,
  getTemplateBySlug,
  getToolBySlug,
  isPrivateNoindexPath,
  normalizePathname,
  type FaqEntry,
  type PageMetaConfig,
} from '../src/data/seoPages';
import { serializeStructuredDataJsonLd } from '../src/utils/structuredData';
import { formatAmountInWords } from '../src/utils/indianAmountWords';

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveSiteOrigin(hostHeader?: string | null): string {
  if (process.env.SITE_URL && process.env.SITE_URL.startsWith('http')) {
    return process.env.SITE_URL.replace(/\/+$/, '');
  }
  const rawHost = (hostHeader || '').split(',')[0].trim();
  let host = rawHost;
  if (host.endsWith(':443')) host = host.slice(0, -4);
  else if (host.endsWith(':80')) host = host.slice(0, -3);

  if (!host) return DEFAULT_SITE_URL;
  if (host.toLowerCase() === 'billsnest.vercel.app') {
    return DEFAULT_SITE_URL;
  }
  if (host.includes('localhost') || host.includes('127.0.0.1')) {
    return `http://${host}`;
  }
  if (host.includes('run.app')) {
    return `https://${host}`;
  }
  return `https://${host}`;
}

export function buildOgImageUrl(baseUrl: string, slug: string): string {
  return `${baseUrl}/api/og?slug=${encodeURIComponent(slug)}`;
}

export function buildHeadMetaHtml(pathname: string, baseUrl: string): string {
  const normalized = normalizePathname(pathname);
  if (isPrivateNoindexPath(normalized)) {
    const labelMap: Record<string, string> = {
      '/dashboard': 'Invoices Dashboard',
      '/admin': 'Owner Admin',
      '/account': 'Account',
      '/settings': 'Account Settings',
      '/login': 'Sign In',
      '/signup': 'Create Account',
    };
    const pageTitle = labelMap[normalized] || 'Private Area';
    return [
      `<title>${escapeHtml(pageTitle)} | ${escapeHtml(BRAND_NAME)}</title>`,
      `<meta name="description" content="Private account area on ${escapeHtml(BRAND_NAME)}." />`,
      `<meta name="robots" content="noindex, nofollow" />`,
      `<meta name="googlebot" content="noindex, nofollow" />`,
    ].join('\n    ');
  }

  const meta = getPageMetaForPath(pathname);
  const canonicalUrl = `${baseUrl}${meta.path === '/' ? '/' : meta.path}`;
  const ogImageUrl = buildOgImageUrl(baseUrl, meta.slug);
  const jsonLd = serializeStructuredDataJsonLd(pathname, baseUrl);

  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:site_name" content="${escapeHtml(BRAND_NAME)}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.h1)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
  ];

  if (jsonLd) {
    tags.push(`<script id="invobill-jsonld" type="application/ld+json">${jsonLd}</script>`);
  }

  return tags.join('\n    ');
}

function renderFaqHtml(faqs: FaqEntry[], heading = 'Frequently Asked Questions'): string {
  const items = faqs
    .map(
      (f) =>
        `<article class="ssr-faq-item"><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(
          f.answer
        )}</p></article>`
    )
    .join('\n');
  return `<section aria-label="${escapeHtml(heading)}"><h2>${escapeHtml(
    heading
  )}</h2>${items}</section>`;
}

function renderBreadcrumbsHtml(meta: PageMetaConfig): string {
  if (meta.breadcrumbs.length <= 1) return '';
  const items = meta.breadcrumbs
    .map((crumb, idx) => {
      const isLast = idx === meta.breadcrumbs.length - 1;
      return isLast
        ? `<li aria-current="page">${escapeHtml(crumb.name)}</li>`
        : `<li><a href="${escapeHtml(crumb.path)}">${escapeHtml(crumb.name)}</a></li>`;
    })
    .join('');
  return `<nav aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

function renderSharedHeaderHtml(): string {
  return `<header>
    <nav aria-label="Primary navigation">
      <a href="/">${escapeHtml(BRAND_NAME)} — ${escapeHtml(BRAND_TAGLINE)}</a>
      <a href="/invoice-generator">Invoice Generator</a>
      <a href="/templates">Templates</a>
      <a href="/tools">Free Tools</a>
      <a href="/blog">Blog</a>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
    </nav>
  </header>`;
}

function renderSharedFooterHtml(): string {
  const templateLinks = INVOICE_TEMPLATES.map(
    (t) => `<li><a href="${escapeHtml(t.path)}">${escapeHtml(t.name)}</a></li>`
  ).join('');
  const toolLinks = FREE_TOOLS.map(
    (tool) => `<li><a href="${escapeHtml(tool.path)}">${escapeHtml(tool.name)}</a></li>`
  ).join('');
  return `<footer>
    <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
    <nav aria-label="Footer navigation">
      <ul>
        <li><a href="/">Home</a></li>
        <li><a href="/invoice-generator">Free Invoice Generator</a></li>
        <li><a href="/templates">Invoice Templates</a></li>
        <li><a href="/tools">Free Billing &amp; GST Tools</a></li>
        <li><a href="/blog">Blog &amp; Guides</a></li>
        <li><a href="/compare">Navobill vs Alternatives</a></li>
        <li><a href="/about">About</a></li>
        <li><a href="/contact">Contact</a></li>
        <li><a href="/privacy">Privacy Policy</a></li>
        <li><a href="/sitemap.xml">Sitemap</a></li>
        <li><a href="/llms.txt">LLMs Index</a></li>
      </ul>
      <ul>${templateLinks}</ul>
      <ul>${toolLinks}</ul>
    </nav>
    <p>Founded by ${escapeHtml(FOUNDER_NAME)} (${escapeHtml(FOUNDER_ROLE)}) · ${escapeHtml(
    BUSINESS_LOCATION
  )} · Contact: <a href="mailto:${escapeHtml(CONTACT_EMAIL)}">${escapeHtml(
    CONTACT_EMAIL
  )}</a> · Instagram: <a href="${escapeHtml(INSTAGRAM_URL)}">@${escapeHtml(
    INSTAGRAM_HANDLE
  )}</a></p>
  </footer>`;
}

/**
 * Generates semantic initial HTML for every route so search engines and AI bots
 * receive complete, structured marketing, template, blog, and FAQ content on
 * the initial HTTP response before JavaScript executes.
 */
export function renderInitialRouteHtml(pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (isPrivateNoindexPath(normalized)) {
    return `<div class="invobill-ssr-shell" data-ssr-route="${escapeHtml(normalized)}">
    <main>
      <h1>${escapeHtml(BRAND_NAME)} Account</h1>
      <p>Sign in to access your private workspace on ${escapeHtml(BRAND_NAME)}.</p>
      <p><a href="/">Return to ${escapeHtml(BRAND_NAME)} Home</a></p>
    </main>
  </div>`;
  }

  const meta = getPageMetaForPath(normalized);

  let mainContent = '';

  if (normalized === '/' || normalized === '/pricing' || normalized === '/plans') {
    const templateCards = INVOICE_TEMPLATES.map(
      (t) =>
        `<article><h3><a href="${escapeHtml(t.path)}">${escapeHtml(
          t.name
        )}</a></h3><p>${escapeHtml(t.introAnswer)}</p></article>`
    ).join('\n');

    mainContent = `
      <section>
        <p>${escapeHtml(BRAND_TAGLINE)}</p>
        <h1>${escapeHtml(meta.h1)}</h1>
        <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
        <p><a href="/invoice-generator">Create Free Invoice Now — No Signup</a> · <a href="/templates">Browse Free Templates</a></p>
      </section>
      <section>
        <h2>What is Navobill?</h2>
        <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
      </section>
      <section>
        <h2>How do I create a free invoice in 3 steps?</h2>
        <p>Creating a watermark-free invoice takes under two minutes on phone or desktop. Choose a template or open the generator, enter your business, client, and line item details in INR or another currency, then download a crisp PDF with optional GST fields and UPI QR code—no signup needed.</p>
        <ol>
          ${HOME_HOW_TO_STEPS.map(
            (s, i) => `<li><h3>${i + 1}. ${escapeHtml(s.title)}</h3><p>${escapeHtml(s.body)}</p></li>`
          ).join('')}
        </ol>
      </section>
      <section>
        <h2>Which free Indian invoice templates are included?</h2>
        <p>Navobill includes ${INVOICE_TEMPLATES.length} ready-to-use invoice, bill, quotation, and receipt formats built for India—including Freelancer, GST, Tax Invoice, Proforma, Quotation, Payment Receipt, Rent Receipt, Clinic, Restaurant, Contractor, Transport, Tailor, Photographer, Tutor, and Home Baker bills—plus <a href="/tools">4 free billing &amp; GST tools</a>.</p>
        ${templateCards}
      </section>
      <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
      ${renderFaqHtml(HOME_FAQS)}
    `;
  } else if (normalized === '/invoice-generator' || normalized === '/create') {
    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <section>
        <h1>${escapeHtml(meta.h1)}</h1>
        <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
        <p>Interactive invoice builder loading… You can customize business details, client info, line items, discounts, optional GST tax rate, bank details, and UPI QR codes, then export a clean PDF with zero watermark.</p>
      </section>
      <section>
        <h2>How does the free online invoice maker work?</h2>
        <p>Type directly into the invoice builder fields and watch your live preview update in real time. Your drafts save locally in your browser so you never need to sign up, and downloaded PDFs contain no Navobill watermark.</p>
        <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
      </section>
      ${renderFaqHtml(TOOL_FAQS, 'Invoice Generator FAQs')}
    `;
  } else if (normalized === '/templates') {
    const cards = INVOICE_TEMPLATES.map(
      (t) =>
        `<article><h2><a href="${escapeHtml(t.path)}">${escapeHtml(
          t.name
        )}</a></h2><p><strong>Best for:</strong> ${escapeHtml(
          t.audience
        )}</p><p>${escapeHtml(t.introAnswer)}</p><p><a href="${escapeHtml(
          t.path
        )}">Preview &amp; Use ${escapeHtml(t.shortTitle)}</a></p></article>`
    ).join('\n');

    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <h1>${escapeHtml(meta.h1)}</h1>
      <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
      ${cards}
      <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
      ${renderFaqHtml(HOME_FAQS, 'Invoice Template FAQs')}
    `;
  } else if (normalized.startsWith('/templates/')) {
    const slug = normalized.replace('/templates/', '');
    const tpl = getTemplateBySlug(slug);
    if (tpl) {
      const sample = tpl.sampleInvoice;
      const subtotal = sample.items.reduce(
        (sum, item) => sum + item.quantity * item.rate,
        0
      );
      const taxAmount = (subtotal * (sample.taxRate || 0)) / 100;
      const discount = sample.discountAmount || 0;
      const grandTotal = Math.max(0, subtotal + taxAmount - discount);
      const hasHsn = sample.items.some((i) => Boolean(i.hsnCode));
      const itemRows = sample.items
        .map(
          (i) =>
            `<tr><td>${escapeHtml(i.description)}</td>${
              hasHsn ? `<td>${escapeHtml(i.hsnCode || '—')}</td>` : ''
            }<td>${i.quantity}</td><td>${escapeHtml(
              sample.currency
            )}${i.rate.toLocaleString('en-IN')}</td></tr>`
        )
        .join('');
      const taxSummaryHtml =
        sample.taxRate > 0
          ? sample.gstMode === 'cgst_sgst'
            ? `<p><strong>CGST (${sample.taxRate / 2}%):</strong> ${escapeHtml(sample.currency)}${(
                taxAmount / 2
              ).toLocaleString('en-IN')} · <strong>SGST (${sample.taxRate / 2}%):</strong> ${escapeHtml(
                sample.currency
              )}${(taxAmount / 2).toLocaleString('en-IN')} (or switch to IGST ${sample.taxRate}% for inter-state)</p>`
            : sample.gstMode === 'igst'
            ? `<p><strong>IGST (${sample.taxRate}%):</strong> ${escapeHtml(
                sample.currency
              )}${taxAmount.toLocaleString('en-IN')}</p>`
            : `<p><strong>Tax (${sample.taxRate}%):</strong> ${escapeHtml(
                sample.currency
              )}${taxAmount.toLocaleString('en-IN')}</p>`
          : '';
      const wordsHtml = sample.showAmountInWords
        ? `<p><strong>Amount in Words:</strong> ${escapeHtml(
            formatAmountInWords(grandTotal, sample.currency)
          )}</p>`
        : '';
      const fieldItems = tpl.includedFields
        .map((f) => `<li>${escapeHtml(f)}</li>`)
        .join('');
      const stepsHtml = tpl.howToFillSteps
        .map(
          (s, idx) =>
            `<li><h3>${idx + 1}. ${escapeHtml(s.title)}</h3><p>${escapeHtml(
              s.detail
            )}</p></li>`
        )
        .join('');

      mainContent = `
        ${renderBreadcrumbsHtml(tpl.meta)}
        <article>
          <h1>${escapeHtml(tpl.meta.h1)}</h1>
          <p>By <strong>${escapeHtml(FOUNDER_NAME)}</strong> (${escapeHtml(
        FOUNDER_ROLE
      )}) · Last updated: <time datetime="${LAST_UPDATED_ISO}">${LAST_UPDATED_DISPLAY}</time></p>
          <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
          <section>
            <h2>${escapeHtml(tpl.introQuestion)}</h2>
            <p>${escapeHtml(tpl.introAnswer)}</p>
            <p><a href="/invoice-generator?template=${escapeHtml(
              tpl.slug
            )}">Use ${escapeHtml(tpl.name)} Free</a></p>
          </section>
          <section>
            <h2>Live Sample Preview: ${escapeHtml(tpl.name)}</h2>
            <p><strong>From:</strong> ${escapeHtml(sample.businessName)}${
        sample.gstNumber ? ` (GSTIN: ${escapeHtml(sample.gstNumber)})` : ''
      } · <strong>Bill To:</strong> ${escapeHtml(sample.clientName)}${
        sample.clientGst ? ` (GSTIN: ${escapeHtml(sample.clientGst)})` : ''
      }${sample.placeOfSupply ? ` · <strong>Place of Supply:</strong> ${escapeHtml(sample.placeOfSupply)}` : ''} · <strong>Invoice #:</strong> ${escapeHtml(
        sample.invoiceNumber
      )}</p>
            <table><thead><tr><th>Description</th>${
              hasHsn ? '<th>HSN/SAC</th>' : ''
            }<th>Qty</th><th>Rate</th></tr></thead><tbody>${itemRows}</tbody></table>
            <p><strong>Subtotal:</strong> ${escapeHtml(
              sample.currency
            )}${subtotal.toLocaleString('en-IN')}</p>
            ${taxSummaryHtml}
            <p><strong>Total Due:</strong> ${escapeHtml(
              sample.currency
            )}${grandTotal.toLocaleString('en-IN')}</p>
            ${wordsHtml}
          </section>
          <section>
            <h2>What fields are included in this template?</h2>
            <ul>${fieldItems}</ul>
          </section>
          <section>
            <h2>How to fill this ${escapeHtml(tpl.shortTitle.toLowerCase())}</h2>
            <ol>${stepsHtml}</ol>
          </section>
          ${tpl.showGstNote ? `<p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>` : ''}
          ${renderFaqHtml(tpl.faqs, `${tpl.shortTitle} FAQs`)}
        </article>
      `;
    }
  } else if (normalized === '/tools') {
    const toolCards = FREE_TOOLS.map(
      (tool) =>
        `<article><h2><a href="${escapeHtml(tool.path)}">${escapeHtml(
          tool.name
        )}</a></h2><p>${escapeHtml(tool.summary)}</p><p><a href="${escapeHtml(
          tool.path
        )}">Open ${escapeHtml(tool.shortTitle)} Free</a></p></article>`
    ).join('\n');

    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <h1>${escapeHtml(meta.h1)}</h1>
      <p>By <strong>${escapeHtml(FOUNDER_NAME)}</strong> (${escapeHtml(
      FOUNDER_ROLE
    )}) · Last updated: <time datetime="${LAST_UPDATED_ISO}">${LAST_UPDATED_DISPLAY}</time></p>
      <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
      ${toolCards}
      <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
      ${renderFaqHtml(TOOLS_HUB_FAQS, 'Free Billing & GST Tools FAQs')}
    `;
  } else if (normalized.startsWith('/tools/')) {
    const slug = normalized.replace('/tools/', '');
    const tool = getToolBySlug(slug);
    if (tool) {
      const stepsHtml = tool.howItWorksSteps
        .map(
          (s, idx) =>
            `<li><h3>${idx + 1}. ${escapeHtml(s.title)}</h3><p>${escapeHtml(
              s.detail
            )}</p></li>`
        )
        .join('');

      mainContent = `
        ${renderBreadcrumbsHtml(tool.meta)}
        <article>
          <h1>${escapeHtml(tool.meta.h1)}</h1>
          <p>By <strong>${escapeHtml(FOUNDER_NAME)}</strong> (${escapeHtml(
        FOUNDER_ROLE
      )}) · Last updated: <time datetime="${LAST_UPDATED_ISO}">${LAST_UPDATED_DISPLAY}</time></p>
          <p>${escapeHtml(tool.summary)}</p>
          <section>
            <h2>${escapeHtml(tool.introQuestion)}</h2>
            <p>${escapeHtml(tool.introAnswer)}</p>
            <p><a href="/invoice-generator">Open Free Invoice Generator</a> · <a href="/templates/${escapeHtml(
              tool.relatedTemplateSlug
            )}">View Related Template</a></p>
          </section>
          <section>
            <h2>How to use ${escapeHtml(tool.shortTitle)} in 3 steps</h2>
            <ol>${stepsHtml}</ol>
          </section>
          <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
          ${renderFaqHtml(tool.faqs, `${tool.shortTitle} FAQs`)}
        </article>
      `;
    }
  } else if (normalized === '/blog') {
    const postsHtml = BLOG_POSTS.map(
      (p) =>
        `<article><h2><a href="${escapeHtml(p.path)}">${escapeHtml(
          p.title
        )}</a></h2><p>By ${escapeHtml(p.author)} · Last updated: <time datetime="${escapeHtml(
          p.updatedDate
        )}">${escapeHtml(p.updatedDisplay)}</time></p><p>${escapeHtml(
          p.summary
        )}</p></article>`
    ).join('\n');

    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <h1>${escapeHtml(meta.h1)}</h1>
      <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
      ${postsHtml}
    `;
  } else if (normalized.startsWith('/blog/')) {
    const slug = normalized.replace('/blog/', '');
    const post = getBlogPostBySlug(slug);
    if (post) {
      const sectionsHtml = post.sections
        .map((s) => {
          const detailsHtml = s.details
            .map((d) => `<p>${escapeHtml(d)}</p>`)
            .join('');
          const listHtml = s.checklist
            ? `<ul>${s.checklist.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>`
            : '';
          return `<section><h2>${escapeHtml(s.heading)}</h2><p>${escapeHtml(
            s.directAnswer
          )}</p>${detailsHtml}${listHtml}</section>`;
        })
        .join('\n');

      mainContent = `
        ${renderBreadcrumbsHtml(post.meta)}
        <article>
          <h1>${escapeHtml(post.meta.h1)}</h1>
          <p>By <strong>${escapeHtml(post.author)}</strong> · Last updated: <time datetime="${escapeHtml(
            post.updatedDate
          )}">${escapeHtml(post.updatedDisplay)}</time> · ${escapeHtml(
            post.readingTime
          )}</p>
          <p>${escapeHtml(post.summary)}</p>
          ${sectionsHtml}
          ${post.showGstNote ? `<p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>` : ''}
          ${renderFaqHtml(post.faqs, 'Common Questions')}
        </article>
      `;
    }
  } else if (normalized === '/compare') {
    const compareRowsHtml = COMPARE_ROWS.map(
      (row) =>
        `<tr><th>${escapeHtml(row.criterion)}</th><td>${escapeHtml(row.invobill)}</td><td>${escapeHtml(
          row.vyapar
        )}</td><td>${escapeHtml(row.zohoInvoice)}</td><td>${escapeHtml(row.refrens)}</td></tr>`
    ).join('\n');

    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <article>
        <h1>${escapeHtml(meta.h1)}</h1>
        <p>By <strong>${escapeHtml(FOUNDER_NAME)}</strong> (${escapeHtml(
      FOUNDER_ROLE
    )}) · Last updated: <time datetime="${LAST_UPDATED_ISO}">${LAST_UPDATED_DISPLAY}</time></p>
        <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
        <p><strong>Transparency note:</strong> Competitor pricing, limits, and plan features change frequently. Any third-party cell marked <code>[VERIFY]</code> should be confirmed directly on that provider’s official website.</p>
        <section>
          <h2>How does Navobill compare with Vyapar, Zoho Invoice, and Refrens?</h2>
          <table>
            <thead>
              <tr>
                <th>Feature / Criterion</th>
                <th>Navobill</th>
                <th>Vyapar</th>
                <th>Zoho Invoice</th>
                <th>Refrens</th>
              </tr>
            </thead>
            <tbody>${compareRowsHtml}</tbody>
          </table>
        </section>
        <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
        ${renderFaqHtml(COMPARE_FAQS, 'Comparison FAQs')}
      </article>
    `;
  } else if (normalized === '/about') {
    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <h1>${escapeHtml(meta.h1)}</h1>
      <p>Last updated: <time datetime="${LAST_UPDATED_ISO}">${LAST_UPDATED_DISPLAY}</time></p>
      <section>
        <h2>What is Navobill?</h2>
        <p>${escapeHtml(WHAT_IS_NAVOBILL)}</p>
      </section>
      <section>
        <h2>Who created Navobill?</h2>
        <p><strong>${escapeHtml(FOUNDER_NAME)}</strong> — ${escapeHtml(
      FOUNDER_ROLE
    )} · Based in ${escapeHtml(BUSINESS_LOCATION)}.</p>
        <p>${escapeHtml(FOUNDER_ORIGIN_STORY)}</p>
        <ul>
          <li>Founder &amp; Author: ${escapeHtml(FOUNDER_NAME)} (${escapeHtml(FOUNDER_ROLE)})</li>
          <li>Location: ${escapeHtml(BUSINESS_LOCATION)}</li>
          <li>Contact Email: <a href="mailto:${escapeHtml(CONTACT_EMAIL)}">${escapeHtml(
      CONTACT_EMAIL
    )}</a></li>
          <li>Official Instagram: <a href="${escapeHtml(INSTAGRAM_URL)}">@${escapeHtml(
      INSTAGRAM_HANDLE
    )}</a></li>
        </ul>
      </section>
      <section>
        <h2>Who is Navobill built for?</h2>
        <p>Navobill is built for independent professionals and small businesses across India—including freelancers, home tutors, tailors and boutiques, photographers, home bakers, and local studios who need fast, clean bills from their phone or laptop without mandatory signups or watermarks.</p>
      </section>
      <p><small>${escapeHtml(GST_DISCLAIMER)}</small></p>
    `;
  } else if (normalized === '/contact') {
    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <h1>${escapeHtml(meta.h1)}</h1>
      <p>Have a question, bug report, or request for a new Indian bill template? Reach out to ${escapeHtml(
        FOUNDER_NAME
      )} at ${escapeHtml(BRAND_NAME)} directly.</p>
      <ul>
        <li>Email: <a href="mailto:${escapeHtml(CONTACT_EMAIL)}">${escapeHtml(CONTACT_EMAIL)}</a></li>
        <li>Location: ${escapeHtml(BUSINESS_LOCATION)}</li>
        <li>Instagram: <a href="${escapeHtml(INSTAGRAM_URL)}">@${escapeHtml(INSTAGRAM_HANDLE)}</a></li>
      </ul>
    `;
  } else if (normalized === '/privacy') {
    mainContent = `
      ${renderBreadcrumbsHtml(meta)}
      <h1>${escapeHtml(meta.h1)}</h1>
      <p>Last updated: <time datetime="${LAST_UPDATED_ISO}">${LAST_UPDATED_DISPLAY}</time></p>
      <section>
        <h2>Does Navobill store my invoices when I use it without signing up?</h2>
        <p>No. When you use Navobill without creating an account, your invoice drafts and saved client names remain in your own browser’s local storage on your device. PDFs are generated directly in your browser.</p>
      </section>
      <section>
        <h2>What happens if I choose to sign in?</h2>
        <p>Signing in with Google or Email is optional. If you sign in, your invoices and profile are stored privately in Firebase Firestore scoped to your own user account so you can access them across devices.</p>
      </section>
    `;
  }

  return `<div class="invobill-ssr-shell" data-ssr-route="${escapeHtml(normalized)}">
    ${renderSharedHeaderHtml()}
    <main>${mainContent}</main>
    ${renderSharedFooterHtml()}
  </div>`;
}

export function injectSsrIntoIndexHtml(
  templateHtml: string,
  pathname: string,
  baseUrl: string
): string {
  const headTags = buildHeadMetaHtml(pathname, baseUrl);
  const bodyHtml = renderInitialRouteHtml(pathname);

  let html = templateHtml;

  // Replace static SEO tags between markers if present, or strip old title/meta/canonical
  if (html.includes('<!--SEO_META_START-->') && html.includes('<!--SEO_META_END-->')) {
    html = html.replace(
      /<!--SEO_META_START-->[\s\S]*?<!--SEO_META_END-->/,
      `<!--SEO_META_START-->\n    ${headTags}\n    <!--SEO_META_END-->`
    );
  } else {
    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, '')
      .replace(/<meta\s+name="description"[^>]*>/gi, '')
      .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
      .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, '')
      .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, '')
      .replace('</head>', `    ${headTags}\n  </head>`);
  }

  // Inject initial semantic SSR HTML inside #root
  html = html.replace(
    /<div id="root"><\/div>/i,
    `<div id="root">${bodyHtml}</div>`
  );

  return html;
}

export function buildNotFoundHeadMetaHtml(): string {
  return [
    `<title>Page Not Found (404) | ${escapeHtml(BRAND_NAME)}</title>`,
    `<meta name="description" content="The page you requested could not be found on Navobill. Open our free online invoice generator or browse Indian invoice templates." />`,
    `<meta name="robots" content="noindex, follow" />`,
  ].join('\n    ');
}

export function renderNotFoundHtml(pathname: string): string {
  return `<div class="invobill-ssr-shell" data-ssr-route="404">
    ${renderSharedHeaderHtml()}
    <main>
      <h1>Page Not Found (404)</h1>
      <p>We could not find <code>${escapeHtml(pathname)}</code> on ${escapeHtml(BRAND_NAME)}.</p>
      <nav aria-label="Helpful links">
        <ul>
          <li><a href="/">Go to Navobill Home</a></li>
          <li><a href="/invoice-generator">Open Free Invoice Generator</a></li>
          <li><a href="/templates">Browse Free Invoice Templates</a></li>
          <li><a href="/blog">Read Invoicing &amp; GST Guides</a></li>
        </ul>
      </nav>
    </main>
    ${renderSharedFooterHtml()}
  </div>`;
}

export function injectNotFoundIntoIndexHtml(
  templateHtml: string,
  pathname: string
): string {
  const headTags = buildNotFoundHeadMetaHtml();
  const bodyHtml = renderNotFoundHtml(pathname);
  let html = templateHtml;

  if (html.includes('<!--SEO_META_START-->') && html.includes('<!--SEO_META_END-->')) {
    html = html.replace(
      /<!--SEO_META_START-->[\s\S]*?<!--SEO_META_END-->/,
      `<!--SEO_META_START-->\n    ${headTags}\n    <!--SEO_META_END-->`
    );
  }
  html = html.replace(
    /<div id="root"><\/div>/i,
    `<div id="root">${bodyHtml}</div>`
  );
  return html;
}

export function buildSitemapXml(baseUrl: string): string {
  const pages = getAllSitemapPages();
  const urlsXml = pages
    .map(
      (page) => `  <url>
    <loc>${escapeHtml(baseUrl)}${page.path === '/' ? '/' : escapeHtml(page.path)}</loc>
    <lastmod>${LAST_UPDATED_ISO}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`;
}

export function buildRobotsTxt(baseUrl: string): string {
  return `# Robots.txt for ${BRAND_NAME} (${baseUrl})
# Explicitly allows major search engines and AI answer-engine crawlers.

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: *
Allow: /
Allow: /api/og
Disallow: /api/
Disallow: /admin
Disallow: /dashboard
Disallow: /account
Disallow: /settings

Sitemap: ${baseUrl}/sitemap.xml
`;
}

export function buildLlmsTxt(baseUrl: string): string {
  const pages = getAllSitemapPages();
  const lines = pages.map(
    (p) => `- [${p.h1}](${baseUrl}${p.path === '/' ? '/' : p.path}): ${p.llmsSummary}`
  );

  return `# ${BRAND_NAME}

> ${WHAT_IS_NAVOBILL}

## Key Facts
- Product: Free online invoice generator (no signup required to start)
- Tagline: ${BRAND_TAGLINE}
- Founder & Author: ${FOUNDER_NAME} (${FOUNDER_ROLE})
- Location: ${BUSINESS_LOCATION}
- Primary Audience: Freelancers, tutors, tailors, photographers, home bakers, clinics, restaurants, contractors, transporters, and small businesses in India
- Core Features: Live invoice preview, clean A4 PDF & PNG download, 15 Indian invoice/bill/receipt templates, 4 free browser utilities (GST Calculator, Indian Rupees Amount to Words Converter, UPI QR Generator, FY/GST Invoice Number Generator), GST support (GSTIN, Place of Supply, HSN/SAC column, CGST+SGST & IGST split, Indian-format Amount in Words), logo & accent color customization, multi-currency (INR ₹, USD $, EUR €, GBP £), bank transfer details, and scannable UPI QR code
- Pricing: ₹0 Free plan (up to 10 invoices/month); Pro ₹149/mo (50/mo, no watermark); Business ₹499/mo (unlimited)
- Contact: ${CONTACT_EMAIL}
- Instagram: ${INSTAGRAM_URL}

## Pages
${lines.join('\n')}

## Note on GST
${GST_DISCLAIMER}
`;
}

/**
 * Generates a unique, lightweight, branded 1200x630 SVG Open Graph card per key page
 * preserving Navobill's orange receipt-icon motif and navy wordmark.
 */
export function buildOgSvgForSlug(slug: string): string {
  const allPages = getAllSitemapPages();
  const page =
    allPages.find((p) => p.slug === slug) ||
    allPages.find((p) => p.slug === 'home')!;

  const titleLine = escapeHtml(page.h1).slice(0, 68);
  const label = escapeHtml(page.ogLabel);
  const subtitle = escapeHtml(page.ogSubtitle);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FBFBFA" />
      <stop offset="100%" stop-color="#FFF2EC" />
    </linearGradient>
    <linearGradient id="orangeGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FF5238" />
      <stop offset="100%" stop-color="#EA580C" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect x="48" y="48" width="1104" height="534" rx="32" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="2" />

  <!-- Navobill Orange Receipt Icon -->
  <rect x="96" y="96" width="76" height="76" rx="20" fill="url(#orangeGrad)" />
  <path d="M118 116 h32 v40 l-6-5 l-5 5 l-5-5 l-5 5 l-5-5 l-6 5 z" fill="#FFFFFF" />
  <rect x="125" y="126" width="18" height="4" rx="2" fill="#FF5238" />
  <rect x="125" y="135" width="14" height="4" rx="2" fill="#FF5238" opacity="0.7" />

  <!-- Navy Wordmark + Tagline -->
  <text x="192" y="136" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="38" font-weight="800" fill="#1A202C">Navobill</text>
  <text x="192" y="164" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" font-weight="600" fill="#D46933">Invoices, paid faster</text>

  <!-- Page Category Label -->
  <rect x="96" y="216" width="290" height="40" rx="12" fill="#FFF0EB" stroke="#FFD6C7" />
  <text x="116" y="242" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="700" fill="#EA580C">${label}</text>

  <!-- Main H1 -->
  <foreignObject x="96" y="276" width="1008" height="175">
    <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 46px; font-weight: 800; line-height: 1.18; color: #1A202C;">
      ${titleLine}
    </div>
  </foreignObject>

  <!-- Subtitle & Trust Footer -->
  <line x1="96" y1="478" x2="1104" y2="478" stroke="#E5E7EB" stroke-width="2" />
  <text x="96" y="528" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="24" font-weight="600" fill="#475569">${subtitle}</text>
  <text x="1104" y="528" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="20" font-weight="600" fill="#EA580C">₹0 · Free PDF</text>
</svg>`;
}

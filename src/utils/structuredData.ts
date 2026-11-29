import {
  BRAND_NAME,
  BUSINESS_CITY,
  BUSINESS_COUNTRY,
  BUSINESS_REGION,
  COMPARE_FAQS,
  CONTACT_EMAIL,
  DEFAULT_SITE_URL,
  FOUNDER_NAME,
  FOUNDER_ROLE,
  HOME_FAQS,
  HOME_HOW_TO_STEPS,
  INSTAGRAM_URL,
  TOOL_FAQS,
  TOOLS_HUB_FAQS,
  WHAT_IS_INVOBILL,
  getBlogPostBySlug,
  getPageMetaForPath,
  getTemplateBySlug,
  getToolBySlug,
  isKnownPagePath,
  isPrivateNoindexPath,
  normalizePathname,
  type FaqEntry,
  type PageMetaConfig,
} from '../data/seoPages';

function toAbsoluteUrl(baseUrl: string, path: string): string {
  const cleanBase = (baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return path === '/' ? `${cleanBase}/` : `${cleanBase}${path}`;
}

function buildOrganizationNode(baseUrl: string) {
  const cleanBase = (baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return {
    '@type': 'Organization',
    '@id': `${cleanBase}/#organization`,
    name: BRAND_NAME,
    url: `${cleanBase}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${cleanBase}/assets/invobill_icon.png`,
    },
    description: WHAT_IS_INVOBILL,
    email: CONTACT_EMAIL,
    founder: {
      '@type': 'Person',
      '@id': `${cleanBase}/about#founder`,
      name: FOUNDER_NAME,
      jobTitle: FOUNDER_ROLE,
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: BUSINESS_CITY,
      addressRegion: BUSINESS_REGION,
      addressCountry: BUSINESS_COUNTRY,
    },
    sameAs: [INSTAGRAM_URL],
  };
}

function buildWebSiteNode(baseUrl: string) {
  const cleanBase = (baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return {
    '@type': 'WebSite',
    '@id': `${cleanBase}/#website`,
    name: BRAND_NAME,
    url: `${cleanBase}/`,
    description: WHAT_IS_INVOBILL,
    inLanguage: 'en-IN',
    publisher: {
      '@id': `${cleanBase}/#organization`,
    },
  };
}

function buildPersonFounderNode(baseUrl: string) {
  const cleanBase = (baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return {
    '@type': 'Person',
    '@id': `${cleanBase}/about#founder`,
    name: FOUNDER_NAME,
    jobTitle: FOUNDER_ROLE,
    email: CONTACT_EMAIL,
    url: `${cleanBase}/about`,
    worksFor: {
      '@id': `${cleanBase}/#organization`,
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: BUSINESS_CITY,
      addressRegion: BUSINESS_REGION,
      addressCountry: BUSINESS_COUNTRY,
    },
    sameAs: [INSTAGRAM_URL],
  };
}

function buildSoftwareApplicationNode(baseUrl: string, pageUrl: string) {
  const cleanBase = (baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return {
    '@type': 'SoftwareApplication',
    '@id': `${cleanBase}/#software`,
    name: `${BRAND_NAME} — Free Online Invoice Generator`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Android, iOS, Windows, macOS',
    url: pageUrl,
    description: WHAT_IS_INVOBILL,
    inLanguage: 'en-IN',
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url: `${cleanBase}/invoice-generator`,
    },
    publisher: {
      '@id': `${cleanBase}/#organization`,
    },
    creator: {
      '@id': `${cleanBase}/about#founder`,
    },
  };
}

function buildBreadcrumbNode(baseUrl: string, meta: PageMetaConfig) {
  if (!meta.breadcrumbs || meta.breadcrumbs.length <= 1) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: meta.breadcrumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: toAbsoluteUrl(baseUrl, crumb.path),
    })),
  };
}

function buildFaqPageNode(faqs: FaqEntry[]) {
  if (!faqs || faqs.length === 0) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function buildHowToNode(
  name: string,
  description: string,
  steps: { title: string; text: string }[]
) {
  if (!steps || steps.length === 0) return null;
  return {
    '@type': 'HowTo',
    name,
    description,
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.title,
      text: step.text,
    })),
  };
}

/**
 * Builds the @graph JSON-LD structured data matching visible content for any
 * public indexable Invobill route. Returns null on private noindex routes and 404s.
 * Never emits AggregateRating or Review schema.
 */
export function buildStructuredDataObject(
  pathname: string,
  baseUrl: string = DEFAULT_SITE_URL
): Record<string, unknown> | null {
  const normalized = normalizePathname(pathname);
  if (isPrivateNoindexPath(normalized) || !isKnownPagePath(normalized)) {
    return null;
  }

  const cleanBase = (baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const meta = getPageMetaForPath(normalized);
  const pageUrl = toAbsoluteUrl(cleanBase, meta.path);
  const ogImageUrl = `${cleanBase}/api/og?slug=${encodeURIComponent(meta.slug)}`;

  const graph: Record<string, unknown>[] = [
    buildOrganizationNode(cleanBase),
    buildWebSiteNode(cleanBase),
  ];

  const breadcrumb = buildBreadcrumbNode(cleanBase, meta);
  if (breadcrumb) {
    graph.push(breadcrumb);
  }

  if (normalized === '/' || normalized === '/pricing' || normalized === '/plans') {
    graph.push(buildSoftwareApplicationNode(cleanBase, toAbsoluteUrl(cleanBase, '/')));
    const howTo = buildHowToNode(
      'How to create a free invoice in 3 steps on Invobill',
      'Create and download a clean PDF invoice in under two minutes with optional GST fields and UPI QR code.',
      HOME_HOW_TO_STEPS.map((s) => ({ title: s.title, text: s.body }))
    );
    if (howTo) graph.push(howTo);
    const faq = buildFaqPageNode(HOME_FAQS);
    if (faq) graph.push(faq);
  } else if (normalized === '/invoice-generator' || normalized === '/create') {
    graph.push(
      buildSoftwareApplicationNode(cleanBase, toAbsoluteUrl(cleanBase, '/invoice-generator'))
    );
    const faq = buildFaqPageNode(TOOL_FAQS);
    if (faq) graph.push(faq);
  } else if (normalized === '/templates') {
    const faq = buildFaqPageNode(HOME_FAQS);
    if (faq) graph.push(faq);
  } else if (normalized.startsWith('/templates/')) {
    const slug = normalized.replace('/templates/', '');
    const tpl = getTemplateBySlug(slug);
    if (tpl) {
      const howTo = buildHowToNode(
        `How to fill this ${tpl.shortTitle.toLowerCase()} in 3 steps`,
        tpl.introAnswer,
        tpl.howToFillSteps.map((s) => ({ title: s.title, text: s.detail }))
      );
      if (howTo) graph.push(howTo);
      const faq = buildFaqPageNode(tpl.faqs);
      if (faq) graph.push(faq);
    }
  } else if (normalized === '/tools') {
    const faq = buildFaqPageNode(TOOLS_HUB_FAQS);
    if (faq) graph.push(faq);
  } else if (normalized.startsWith('/tools/')) {
    const slug = normalized.replace('/tools/', '');
    const tool = getToolBySlug(slug);
    if (tool) {
      graph.push({
        '@type': 'SoftwareApplication',
        '@id': `${pageUrl}#software`,
        name: `${tool.name} — ${BRAND_NAME}`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, Android, iOS, Windows, macOS',
        url: pageUrl,
        description: tool.summary,
        inLanguage: 'en-IN',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          url: pageUrl,
        },
        publisher: {
          '@id': `${cleanBase}/#organization`,
        },
        creator: {
          '@id': `${cleanBase}/about#founder`,
        },
      });
      const howTo = buildHowToNode(
        `How to use ${tool.shortTitle} in 3 steps`,
        tool.introAnswer,
        tool.howItWorksSteps.map((s) => ({ title: s.title, text: s.detail }))
      );
      if (howTo) graph.push(howTo);
      const faq = buildFaqPageNode(tool.faqs);
      if (faq) graph.push(faq);
    }
  } else if (normalized.startsWith('/blog/')) {
    const slug = normalized.replace('/blog/', '');
    const post = getBlogPostBySlug(slug);
    if (post) {
      graph.push({
        '@type': 'BlogPosting',
        headline: post.meta.h1,
        description: post.meta.description,
        image: ogImageUrl,
        datePublished: post.publishedDate,
        dateModified: post.updatedDate,
        inLanguage: 'en-IN',
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': pageUrl,
        },
        author: {
          '@type': 'Person',
          '@id': `${cleanBase}/about#founder`,
          name: post.author || FOUNDER_NAME,
          jobTitle: post.authorRole || FOUNDER_ROLE,
          url: `${cleanBase}/about`,
        },
        publisher: {
          '@id': `${cleanBase}/#organization`,
        },
      });
      const faq = buildFaqPageNode(post.faqs);
      if (faq) graph.push(faq);
    }
  } else if (normalized === '/about') {
    graph.push(buildPersonFounderNode(cleanBase));
  } else if (normalized === '/compare') {
    const faq = buildFaqPageNode(COMPARE_FAQS);
    if (faq) graph.push(faq);
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/**
 * Serializes structured data JSON-LD safely for embedding inside <script type="application/ld+json">.
 */
export function serializeStructuredDataJsonLd(
  pathname: string,
  baseUrl: string = DEFAULT_SITE_URL
): string | null {
  const payload = buildStructuredDataObject(pathname, baseUrl);
  if (!payload) return null;
  return JSON.stringify(payload).replace(/<\//g, '<\\/');
}

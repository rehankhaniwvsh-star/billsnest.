import { useEffect } from 'react';
import {
  BRAND_NAME,
  DEFAULT_SITE_URL,
  getPageMetaForPath,
  isKnownPagePath,
  isPrivateNoindexPath,
  normalizePathname,
} from '../data/seoPages';
import { serializeStructuredDataJsonLd } from '../utils/structuredData';

const JSON_LD_SCRIPT_ID = 'invobill-jsonld';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLdScript(jsonString: string | null) {
  let script = document.head.querySelector(
    `script#${JSON_LD_SCRIPT_ID}[type="application/ld+json"]`
  ) as HTMLScriptElement | null;

  if (!jsonString) {
    if (script) script.remove();
    return;
  }

  if (!script) {
    script = document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = jsonString;
}

export function usePageMeta(pathname: string) {
  useEffect(() => {
    const normalized = normalizePathname(pathname);

    if (isPrivateNoindexPath(normalized)) {
      const titleMap: Record<string, string> = {
        '/dashboard': 'Invoices Dashboard',
        '/admin': 'Owner Admin',
        '/account': 'Account',
        '/settings': 'Account Settings',
        '/login': 'Sign In',
        '/signup': 'Create Account',
      };
      document.title = `${titleMap[normalized] || 'Private Area'} | ${BRAND_NAME}`;
      upsertMetaTag('name', 'description', `Private workspace on ${BRAND_NAME}.`);
      upsertMetaTag('name', 'robots', 'noindex, nofollow');
      upsertMetaTag('name', 'googlebot', 'noindex, nofollow');
      const existingCanon = document.head.querySelector('link[rel="canonical"]');
      if (existingCanon) existingCanon.remove();
      upsertJsonLdScript(null);
      return;
    }

    if (!isKnownPagePath(pathname)) {
      document.title = `Page Not Found (404) | ${BRAND_NAME}`;
      upsertMetaTag(
        'name',
        'description',
        'The page you requested could not be found on Invobill. Open our free online invoice generator or browse Indian invoice templates.'
      );
      upsertMetaTag('name', 'robots', 'noindex, follow');
      const existingCanon = document.head.querySelector('link[rel="canonical"]');
      if (existingCanon) existingCanon.remove();
      upsertJsonLdScript(null);
      return;
    }

    const meta = getPageMetaForPath(pathname);
    const origin =
      window.location.hostname === 'billsnest.vercel.app'
        ? DEFAULT_SITE_URL
        : window.location.origin;
    const canonical = `${origin}${meta.path === '/' ? '/' : meta.path}`;
    const ogImage = `${origin}/api/og?slug=${encodeURIComponent(meta.slug)}`;

    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1');
    upsertCanonicalLink(canonical);

    upsertMetaTag('property', 'og:type', meta.ogType);
    upsertMetaTag('property', 'og:site_name', BRAND_NAME);
    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('property', 'og:url', canonical);
    upsertMetaTag('property', 'og:image', ogImage);

    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);
    upsertMetaTag('name', 'twitter:image', ogImage);

    upsertJsonLdScript(serializeStructuredDataJsonLd(pathname, origin));
  }, [pathname]);
}

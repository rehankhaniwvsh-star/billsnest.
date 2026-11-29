import { useEffect } from 'react';
import { BRAND_NAME, getPageMetaForPath } from '../data/seoPages';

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

export function usePageMeta(pathname: string) {
  useEffect(() => {
    const meta = getPageMetaForPath(pathname);
    const origin = window.location.origin;
    const canonical = `${origin}${meta.path === '/' ? '/' : meta.path}`;
    const ogImage = `${origin}/api/og?slug=${encodeURIComponent(meta.slug)}`;

    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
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
  }, [pathname]);
}

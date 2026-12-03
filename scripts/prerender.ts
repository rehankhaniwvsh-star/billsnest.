import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  injectNotFoundIntoIndexHtml,
  injectSsrIntoIndexHtml,
} from '../server/ssrRenderer';
import { DEFAULT_SITE_URL, getAllSitemapPages } from '../src/data/seoPages';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SITE_URL = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');

function ensureDir(dirPath: string) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function hasImageMagickConvert(): boolean {
  try {
    execFileSync('which', ['convert'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const FONT_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function generateOgPngCards(pages: ReturnType<typeof getAllSitemapPages>) {
  const publicOgDir = path.join(PUBLIC_DIR, 'og');
  const distOgDir = path.join(DIST_DIR, 'og');
  ensureDir(publicOgDir);
  ensureDir(distOgDir);

  const canConvert =
    hasImageMagickConvert() && fs.existsSync(FONT_BOLD) && fs.existsSync(FONT_REGULAR);
  const iconPath = path.join(PUBLIC_DIR, 'assets', 'navobill_icon.png');
  const hasIcon = fs.existsSync(iconPath);

  const seen = new Set<string>();
  for (const page of pages) {
    if (seen.has(page.slug)) continue;
    seen.add(page.slug);

    const publicPng = path.join(publicOgDir, `${page.slug}.png`);
    const distPng = path.join(distOgDir, `${page.slug}.png`);

    if (canConvert) {
      const titleLines = wrapLines(page.h1, 34, 3);
      const args: string[] = [
        '-size',
        '1200x630',
        'xc:#FFFBF7',
        // Outer navy border accent bar at top
        '-fill',
        '#FF5238',
        '-draw',
        'rectangle 0,0 1200,14',
        // Subtle card frame
        '-fill',
        '#FFFFFF',
        '-stroke',
        '#E2E8F0',
        '-strokewidth',
        '2',
        '-draw',
        'roundrectangle 44,44 1156,586 28,28',
        '-stroke',
        'none',
        // Category pill bar (subtle warm orange tint)
        '-fill',
        '#FFF1EC',
        '-draw',
        'roundrectangle 88,186 430,228 10,10',
        '-font',
        FONT_BOLD,
        '-pointsize',
        '19',
        '-fill',
        '#EA580C',
        '-annotate',
        '+106+214',
        page.ogLabel.toUpperCase(),
        // Brand wordmark top-left next to icon
        '-font',
        FONT_BOLD,
        '-pointsize',
        '34',
        '-fill',
        '#1A202C',
        '-annotate',
        '+166+122',
        'Navobill',
        '-font',
        FONT_REGULAR,
        '-pointsize',
        '18',
        '-fill',
        '#D46933',
        '-annotate',
        '+168+148',
        'Invoices, paid faster',
      ];

      // Wrapped H1 headline
      titleLines.forEach((line, idx) => {
        args.push(
          '-font',
          FONT_BOLD,
          '-pointsize',
          '44',
          '-fill',
          '#0F172A',
          '-annotate',
          `+88+${298 + idx * 58}`,
          line
        );
      });

      // Subtitle
      args.push(
        '-font',
        FONT_REGULAR,
        '-pointsize',
        '24',
        '-fill',
        '#475569',
        '-annotate',
        '+88+496',
        page.ogSubtitle.slice(0, 72),
        // Bottom footer strip
        '-fill',
        '#0F172A',
        '-draw',
        'rectangle 44,530 1156,586',
        '-font',
        FONT_BOLD,
        '-pointsize',
        '20',
        '-fill',
        '#FFFFFF',
        '-annotate',
        '+88+565',
        `${SITE_URL.replace(/^https?:\/\//, '')}${page.path === '/' ? '' : page.path}`,
        '-font',
        FONT_REGULAR,
        '-pointsize',
        '19',
        '-fill',
        '#FDBA74',
        '-annotate',
        '+790+565',
        'Free PDF  •  No Signup  •  No Watermark'
      );

      if (hasIcon) {
        args.push(
          '(',
          iconPath,
          '-resize',
          '64x64',
          ')',
          '-geometry',
          '+88+90',
          '-composite'
        );
      }

      args.push('-strip', '-define', 'png:compression-level=9', publicPng);

      try {
        execFileSync('convert', args, { stdio: 'ignore' });
        fs.copyFileSync(publicPng, distPng);
      } catch (err) {
        console.warn(`[prerender] Failed to generate PNG OG card for "${page.slug}":`, err);
      }
    } else if (fs.existsSync(publicPng)) {
      fs.copyFileSync(publicPng, distPng);
    }
  }
}

function runPrerender() {
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    throw new Error('dist/index.html not found. Run `vite build` before pre-rendering.');
  }

  const baseTemplate = fs.readFileSync(distIndexPath, 'utf-8');
  const sitemapPages = getAllSitemapPages();

  // 1. Pre-render all 16 canonical sitemap routes + aliases + private noindex routes (excluded from sitemap)
  const allRoutesToEmit = [
    ...sitemapPages.map((p) => p.path),
    '/plans',
    '/create',
    '/dashboard',
    '/account',
    '/settings',
    '/login',
    '/signup',
  ];

  for (const routePath of allRoutesToEmit) {
    const html = injectSsrIntoIndexHtml(baseTemplate, routePath, SITE_URL);
    if (routePath === '/') {
      fs.writeFileSync(distIndexPath, html, 'utf-8');
    } else {
      const relativeRoute = routePath.replace(/^\/+/, '');
      const routeDir = path.join(DIST_DIR, relativeRoute);
      ensureDir(routeDir);
      fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf-8');
    }
  }

  // Emit standalone Admin Panel at dist/admin/index.html (from separate Vite admin.html entry)
  const distAdminHtmlPath = path.join(DIST_DIR, 'admin.html');
  if (fs.existsSync(distAdminHtmlPath)) {
    const adminDir = path.join(DIST_DIR, 'admin');
    ensureDir(adminDir);
    fs.copyFileSync(distAdminHtmlPath, path.join(adminDir, 'index.html'));
  }

  // 2. Emit true static 404.html for Vercel edge 404 status on unknown paths
  const notFoundHtml = injectNotFoundIntoIndexHtml(baseTemplate, '/404');
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), notFoundHtml, 'utf-8');

  // 3. Emit synced sitemap.xml, robots.txt, and llms.txt to both dist/ and public/
  const sitemapXml = buildSitemapXml(SITE_URL);
  const robotsTxt = buildRobotsTxt(SITE_URL);
  const llmsTxt = buildLlmsTxt(SITE_URL);

  for (const targetDir of [DIST_DIR, PUBLIC_DIR]) {
    ensureDir(targetDir);
    fs.writeFileSync(path.join(targetDir, 'sitemap.xml'), sitemapXml, 'utf-8');
    fs.writeFileSync(path.join(targetDir, 'robots.txt'), robotsTxt, 'utf-8');
    fs.writeFileSync(path.join(targetDir, 'llms.txt'), llmsTxt, 'utf-8');
  }

  // 4. Generate crisp 1200x630 PNG Open Graph cards for all key pages
  const uniqueSlugs = Array.from(new Set(sitemapPages.map((p) => p.slug)));
  generateOgPngCards(sitemapPages);

  console.log(
    `[prerender] Pre-rendered ${allRoutesToEmit.length} routes + 404.html, ${uniqueSlugs.length} PNG OG cards, sitemap.xml, robots.txt & llms.txt for ${SITE_URL}`
  );
}

runPrerender();

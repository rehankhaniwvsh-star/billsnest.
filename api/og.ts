import type { IncomingMessage, ServerResponse } from 'http';
import { buildOgSvgForSlug } from '../server/ssrRenderer';

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  send?: (body: string) => void;
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  const rawSlug = req.query?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug || 'home';
  const svg = buildOgSvgForSlug(String(slug));

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  res.statusCode = 200;
  if (typeof res.send === 'function') {
    res.send(svg);
  } else {
    res.end(svg);
  }
}

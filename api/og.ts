import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { buildOgSvgForSlug } from '../server/ssrRenderer';

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  send?: (body: string | Buffer) => void;
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  const rawSlug = req.query?.slug;
  const slug = String(Array.isArray(rawSlug) ? rawSlug[0] : rawSlug || 'home')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');

  const candidatePaths = [
    path.join(process.cwd(), 'public', 'og', `${slug}.png`),
    path.join(process.cwd(), 'dist', 'og', `${slug}.png`),
    path.join(process.cwd(), 'public', 'og', 'home.png'),
  ];

  for (const filePath of candidatePaths) {
    if (fs.existsSync(filePath)) {
      const pngBuffer = fs.readFileSync(filePath);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      res.statusCode = 200;
      if (typeof res.send === 'function') {
        res.send(pngBuffer);
      } else {
        res.end(pngBuffer);
      }
      return;
    }
  }

  const svg = buildOgSvgForSlug(slug);
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  res.statusCode = 200;
  if (typeof res.send === 'function') {
    res.send(svg);
  } else {
    res.end(svg);
  }
}

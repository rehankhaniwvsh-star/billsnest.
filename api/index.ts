import express from 'express';
import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { createBillingRouter, type RawBodyRequest } from '../server/billingRoutes';
import { createAdminOpsRouter } from '../server/adminOpsRoutes';
import { rateLimiterService } from '../server/rateLimiter';
import { validateBody } from '../server/validationMiddleware';
import { globalErrorMiddleware } from '../server/errorHandler';
import { registerAdminPinSession } from '../server/firebaseTokenAuth';
import { VerifyPinSchema } from '../src/schemas/strictSchemas';

// Disable Vercel's default body parser so express.json({ verify }) receives the raw buffer
// needed for strict HMAC-SHA256 Razorpay webhook signature verification.
export const config = {
  api: {
    bodyParser: false,
  },
};

const app = express();
app.set('trust proxy', 1);

// Ensure JSON payloads and rawBody are parsed cleanly on Vercel Node runtime
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf;
    },
  })
);

app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON payload. The request body could not be parsed.',
      code: 'INVALID_JSON_SYNTAX',
    });
  }
  next(err);
});

// Normalize rewritten Vercel URLs via __route query parameter while preserving all real query params
app.use((req, _res, next) => {
  try {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenRoute = parsed.searchParams.get('__route');
    if (rewrittenRoute && rewrittenRoute.startsWith('/api/')) {
      parsed.searchParams.delete('__route');
      const remainingQs = parsed.searchParams.toString();
      req.url = remainingQs ? `${rewrittenRoute}?${remainingQs}` : rewrittenRoute;
      return next();
    }
  } catch {
    // Fallback below
  }

  const originalHeader =
    (req.headers['x-vercel-original-url'] as string | undefined) ||
    (req.headers['x-forwarded-uri'] as string | undefined);
  if (originalHeader && originalHeader.startsWith('/api/') && req.url.startsWith('/api/index')) {
    req.url = originalHeader;
  }
  next();
});

const authLimiter = rateLimiterService.authRateLimiterMiddleware();

app.post(
  '/api/auth/verify-pin',
  authLimiter,
  validateBody(VerifyPinSchema),
  (req, res) => {
    const { pin } = req.body;
    const masterAdminPin = (process.env.ADMIN_PIN || '').trim();
    if (!masterAdminPin) {
      return res.status(503).json({
        success: false,
        error: 'Admin PIN login is not configured on this deployment. Sign in with the owner Google account or set ADMIN_PIN in environment variables.',
      });
    }
    const providedHash = crypto.createHash('sha256').update(String(pin || '').trim()).digest();
    const expectedHash = crypto.createHash('sha256').update(masterAdminPin).digest();

    if (crypto.timingSafeEqual(providedHash, expectedHash)) {
      rateLimiterService.recordAuthSuccess(req);
      const adminToken = `admin-token-${Date.now()}-${crypto.randomBytes(16).toString('hex')}`;
      registerAdminPinSession(adminToken);
      return res.json({
        success: true,
        message: 'PIN verified successfully',
        token: adminToken,
      });
    }

    const failure = rateLimiterService.recordAuthFailure(req);
    const retryWaitSec = Math.max(1, Math.ceil(failure.backoffDelayMs / 1000));
    return res.status(401).json({
      success: false,
      error:
        failure.backoffDelayMs > 0
          ? `Incorrect security PIN. Backoff active: please wait ${retryWaitSec}s before retrying.`
          : 'Incorrect security PIN. Access denied.',
      consecutiveFailures: failure.consecutiveFailures,
      backoffDelayMs: failure.backoffDelayMs,
      retryAfterSeconds: retryWaitSec,
      nextAllowedTime: failure.nextAllowedTime,
    });
  }
);

// Mount all billing, Razorpay checkout, webhook, plan, and admin operations routes
app.use('/api', createBillingRouter());
app.use('/api', createAdminOpsRouter());

app.use(globalErrorMiddleware);

app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API route ${req.method} ${req.path} not found`,
    code: 'API_ROUTE_NOT_FOUND',
  });
});

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return app(req as any, res as any);
}

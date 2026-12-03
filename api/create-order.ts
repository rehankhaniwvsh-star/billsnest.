import Razorpay from 'razorpay';

interface VercelApiRequest {
  method?: string;
  body?: Record<string, any> | string;
}

interface VercelApiResponse {
  status: (code: number) => VercelApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: `Method ${req.method || 'UNKNOWN'} not allowed. Use POST.`,
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  const keyId = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    const missing = [
      !keyId ? 'RAZORPAY_KEY_ID' : null,
      !keySecret ? 'RAZORPAY_KEY_SECRET' : null,
    ].filter(Boolean);
    return res.status(401).json({
      success: false,
      error: `Razorpay credentials are not configured on the server (missing: ${missing.join(', ')}). Add them in your hosting environment variables and redeploy.`,
      code: 'RAZORPAY_AUTH_MISSING',
    });
  }

  try {
    const parsedBody: Record<string, any> =
      typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    const { amount, currency, receipt, planId, billingCycle, invoiceId, notes } = parsedBody;

    if (!Number.isInteger(amount) || amount < 100) {
      return res.status(400).json({
        success: false,
        error: 'Order amount must be at least 100 paise/cents.',
        code: 'INVALID_ORDER_AMOUNT',
      });
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const order = await razorpay.orders.create({
      amount,
      currency: currency || 'INR',
      receipt: receipt || `rcpt_${Date.now()}`,
      notes: {
        ...(notes || {}),
        ...(planId ? { planId } : {}),
        ...(billingCycle ? { billingCycle } : {}),
        ...(invoiceId ? { invoiceId } : {}),
      },
    });

    return res.status(200).json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId,
    });
  } catch (error: any) {
    const keyMode = keyId.startsWith('rzp_live_')
      ? 'live (rzp_live_)'
      : keyId.startsWith('rzp_test_')
      ? 'test (rzp_test_)'
      : 'custom';
    const rawDesc = String(error?.error?.description || error?.message || '');
    if (error?.statusCode === 401) {
      return res.status(401).json({
        success: false,
        error: `Razorpay rejected your ${keyMode} API keys. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel and redeploy.`,
        code: 'RAZORPAY_AUTH_FAILED',
      });
    }
    if (rawDesc.toLowerCase().includes('access denied')) {
      return res.status(400).json({
        success: false,
        error: `Razorpay returned "Access Denied" for your ${keyMode} key. Verify KYC/Live activation (or test with rzp_test_ keys) and redeploy Vercel after changing env vars.`,
        code: 'RAZORPAY_ACCESS_DENIED',
      });
    }
    return res.status(500).json({
      success: false,
      error: rawDesc || 'Unable to create Razorpay order.',
      code: 'RAZORPAY_ORDER_FAILED',
    });
  }
}

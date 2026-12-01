import type {
  AdminLiveNotification,
  AdminLoginLogRecord,
  AdminOpsDataset,
  AdminOpsSettings,
  AdminTeamMemberRecord,
  AnalyticsEventRecord,
  DailyMetricsCounter,
  FeatureFlagsConfig,
  ManagedInvoiceRecord,
  ManagedSubscriberRecord,
  ManagedTemplateRecord,
  ManagedUserRecord,
  MonthlyMetricsCounter,
  NewsletterSubscriberRecord,
  NotificationsConfig,
  OnlineSessionRecord,
  SeoGlobalConfig,
  SeoPageRecord,
  SupportInboxMessage,
} from '../types/adminOps';

function daysAgoIso(daysAgo: number, hoursOffset = 0, minutesOffset = 0): string {
  const ms =
    Date.now() -
    daysAgo * 86400000 -
    hoursOffset * 3600000 -
    minutesOffset * 60000;
  return new Date(ms).toISOString();
}

function daysFromNowIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString();
}

export function buildDefaultTemplates(): ManagedTemplateRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tpl_classic_paper',
      name: 'Classic Paper',
      slug: 'classic',
      description: 'Clean Swiss-inspired invoice with crisp borders and GST totals.',
      category: 'General',
      tier: 'free',
      enabled: true,
      isDefault: true,
      sortOrder: 1,
      accentColor: '#171717',
      previewImageUrl: '',
      updatedAt: now,
    },
    {
      id: 'tpl_modern_coral',
      name: 'Modern Coral',
      slug: 'modern',
      description: 'Invobill signature editorial layout with bold coral header accents.',
      category: 'Freelancers',
      tier: 'free',
      enabled: true,
      isDefault: false,
      sortOrder: 2,
      accentColor: '#FF5238',
      previewImageUrl: '',
      updatedAt: now,
    },
    {
      id: 'tpl_minimal_ledger',
      name: 'Minimal Ledger',
      slug: 'minimal',
      description: 'Ultra-clean tabular bill designed for consultants and developers.',
      category: 'Consulting',
      tier: 'free',
      enabled: true,
      isDefault: false,
      sortOrder: 3,
      accentColor: '#334155',
      previewImageUrl: '',
      updatedAt: now,
    },
    {
      id: 'tpl_gst_tax_pro',
      name: 'GST Tax Invoice Pro',
      slug: 'gst-pro',
      description: 'Full CGST/SGST/IGST tax summary with HSN/SAC codes and UPI QR block.',
      category: 'Indian GST',
      tier: 'pro',
      enabled: true,
      isDefault: false,
      sortOrder: 4,
      accentColor: '#0F766E',
      previewImageUrl: '',
      updatedAt: now,
    },
    {
      id: 'tpl_agency_retainer',
      name: 'Agency Retainer',
      slug: 'agency',
      description: 'Branded multi-milestone statement with custom signature & payment links.',
      category: 'Agencies',
      tier: 'pro',
      enabled: true,
      isDefault: false,
      sortOrder: 5,
      accentColor: '#1D4ED8',
      previewImageUrl: '',
      updatedAt: now,
    },
    {
      id: 'tpl_studio_bold',
      name: 'Creative Studio',
      slug: 'studio',
      description: 'High-contrast typography layout tailored for designers & video creators.',
      category: 'Creative',
      tier: 'pro',
      enabled: false,
      isDefault: false,
      sortOrder: 6,
      accentColor: '#7C3AED',
      previewImageUrl: '',
      updatedAt: now,
    },
  ];
}

export function buildDefaultSeoPages(): SeoPageRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'seo_home',
      path: '/',
      title: 'Invobill — Free GST Invoice Generator & UPI QR Billing for Freelancers',
      metaDescription:
        'Create clean, GST-ready PDF invoices with scannable UPI QR codes in seconds. Built in Hyderabad for Indian freelancers, creators, and small businesses.',
      ogImage: 'https://invobills.vercel.app/api/og/home.svg',
      canonicalUrl: 'https://invobills.vercel.app/',
      jsonLd: JSON.stringify(
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Invobill',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        },
        null,
        2
      ),
      updatedAt: now,
    },
    {
      id: 'seo_pricing',
      path: '/pricing',
      title: 'Pricing — Free, Pro & Business Plans | Invobill',
      metaDescription:
        'Start free with 15 invoices/month or upgrade to Pro (₹149/mo) for unlimited clients, HSN/SAC GST invoices, UPI QR codes, and zero watermark.',
      ogImage: 'https://invobills.vercel.app/api/og/pricing.svg',
      canonicalUrl: 'https://invobills.vercel.app/pricing',
      jsonLd: JSON.stringify(
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: 'Invobill Pro',
          offers: { '@type': 'Offer', price: '149', priceCurrency: 'INR' },
        },
        null,
        2
      ),
      updatedAt: now,
    },
    {
      id: 'seo_gst_generator',
      path: '/gst-invoice-generator',
      title: 'Free GST Invoice Generator India (CGST, SGST, IGST + HSN) | Invobill',
      metaDescription:
        'Generate compliant Indian GST tax invoices with automatic CGST, SGST, and IGST breakdowns, HSN/SAC codes, and instant PDF export.',
      ogImage: 'https://invobills.vercel.app/api/og/gst-invoice-generator.svg',
      canonicalUrl: 'https://invobills.vercel.app/gst-invoice-generator',
      jsonLd: JSON.stringify(
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'GST Invoice Generator India',
        },
        null,
        2
      ),
      updatedAt: now,
    },
    {
      id: 'seo_templates',
      path: '/templates',
      title: 'Free Professional Invoice Templates (PDF & GST Ready) | Invobill',
      metaDescription:
        'Browse clean paper invoice templates for freelancers, web designers, consultants, and Indian agencies. Customize colours, logo, and download PDF.',
      ogImage: 'https://invobills.vercel.app/api/og/templates.svg',
      canonicalUrl: 'https://invobills.vercel.app/templates',
      jsonLd: JSON.stringify(
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Invobill Invoice Templates',
        },
        null,
        2
      ),
      updatedAt: now,
    },
  ];
}

export function buildDefaultSeoGlobal(): SeoGlobalConfig {
  const now = new Date().toISOString();
  return {
    id: 'seo_global',
    robotsTxt: [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /admin/*',
      'Disallow: /api/',
      '',
      'Sitemap: https://invobills.vercel.app/sitemap.xml',
    ].join('\n'),
    redirects: [],
    lastSitemapGeneratedAt: '',
    sitemapUrlCount: 0,
    updatedAt: now,
  };
}

export function buildDefaultNotifications(): NotificationsConfig {
  const now = new Date().toISOString();
  return {
    id: 'notifications',
    banner: {
      enabled: false,
      text: 'New: Instant UPI QR codes & full HSN/SAC GST invoices are now live on Invobill Pro — try free for 7 days.',
      ctaLabel: 'Start 7-Day Trial',
      ctaUrl: '/pricing',
      tone: 'accent',
      dismissible: true,
    },
    emailTemplates: [
      {
        id: 'welcome',
        name: 'Welcome Email',
        subject: 'Welcome to Invobill — Create your first GST invoice in 30 seconds',
        body: 'Hi {{name}},\n\nWelcome to Invobill! Your account ({{email}}) is ready on the {{planName}} plan.\n\nStart creating clean PDF invoices right away at https://invobills.vercel.app.\n\nWarm regards,\nSam · Invobill (Hyderabad, India)',
        variables: ['{{name}}', '{{email}}', '{{planName}}'],
        updatedAt: now,
      },
      {
        id: 'receipt',
        name: 'Payment Receipt Email',
        subject: 'GST Receipt {{receiptNumber}} — Invobill {{planName}} Plan',
        body: 'Hi {{name}},\n\nThank you for upgrading to Invobill {{planName}} ({{billingCycle}}).\n\nReceipt No: {{receiptNumber}}\nAmount Paid: {{amount}} (incl. GST)\nPayment ID: {{paymentId}}\n\nYou can re-download your GST receipt anytime inside your billing settings.\n\nTeam Invobill',
        variables: ['{{name}}', '{{planName}}', '{{billingCycle}}', '{{receiptNumber}}', '{{amount}}', '{{paymentId}}'],
        updatedAt: now,
      },
      {
        id: 'reset',
        name: 'Password Reset Email',
        subject: 'Reset your Invobill password',
        body: 'Hi {{name}},\n\nWe received a request to reset the password for {{email}}.\n\nUse this secure link within 30 minutes: {{resetLink}}\n\nIf you did not request this, you can safely ignore this message.\n\nInvobill Security',
        variables: ['{{name}}', '{{email}}', '{{resetLink}}'],
        updatedAt: now,
      },
    ],
    broadcastHistory: [],
    updatedAt: now,
  };
}

export function buildDefaultOpsSettings(): AdminOpsSettings {
  return {
    id: 'ops_settings',
    demoModeEnabled: false,
    soundNotificationsEnabled: false,
    updatedAt: new Date().toISOString(),
  };
}

export function buildDefaultFeatureFlags(): FeatureFlagsConfig {
  const now = new Date().toISOString();
  return {
    id: 'feature_flags',
    maintenanceMode: false,
    maintenanceTitle: 'Invobill is undergoing scheduled maintenance',
    maintenanceMessage:
      'We are upgrading our PDF export and GST billing servers. Your saved invoices and account data are completely safe — we will be back online shortly.',
    maintenanceEta: 'Back within 15 minutes',
    flags: [
      {
        key: 'upi_qr_generation',
        label: 'UPI QR Code Generation',
        description: 'Allow Pro & Business users to embed scannable UPI QR codes on invoices and PDFs.',
        enabled: true,
        category: 'generator',
      },
      {
        key: 'gst_hsn_sac_codes',
        label: 'Full GST HSN/SAC Tax Tables',
        description: 'Enable CGST/SGST/IGST splits and HSN/SAC column inputs in the invoice studio.',
        enabled: true,
        category: 'generator',
      },
      {
        key: 'free_pdf_watermark',
        label: 'Free Plan PDF Watermark',
        description: 'Stamp subtle "Made with Invobill" footer on PDFs exported by Free users.',
        enabled: true,
        category: 'billing',
      },
      {
        key: 'seven_day_pro_trial',
        label: '7-Day No-Card Pro Trial',
        description: 'Allow authenticated new users to claim a one-time 7-day Pro trial.',
        enabled: true,
        category: 'billing',
      },
      {
        key: 'ai_invoice_copywriter',
        label: 'AI Line-Item & Notes Helper',
        description: 'Enable Gemini-assisted invoice descriptions and polite payment reminder drafts.',
        enabled: true,
        category: 'generator',
      },
      {
        key: 'analytics_consent_banner',
        label: 'First-Party Analytics Consent Banner',
        description: 'Display privacy-friendly analytics consent notice on public site visits.',
        enabled: true,
        category: 'growth',
      },
      {
        key: 'public_testimonials',
        label: 'Public Customer Testimonials',
        description: 'Show owner-approved customer reviews on the landing page.',
        enabled: true,
        category: 'growth',
      },
      {
        key: 'razorpay_subscriptions',
        label: 'Razorpay Auto-Renew Subscriptions',
        description: 'Offer auto-renewing subscriptions alongside one-time UPI/card orders.',
        enabled: true,
        category: 'platform',
      },
    ],
    updatedAt: now,
  };
}

export function buildDefaultTeam(): AdminTeamMemberRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'team_owner',
      name: 'Owner (Super Admin)',
      email: 'uzafa.shop@gmail.com',
      role: 'super_admin',
      active: true,
      addedBy: 'system',
      lastActiveAt: now,
      createdAt: now,
    },
  ];
}

export function generateDemoAdminOpsDataset(): AdminOpsDataset {
  const analyticsEvents: AnalyticsEventRecord[] = [];
  const paths = [
    '/',
    '/gst-invoice-generator',
    '/pricing',
    '/templates',
    '/freelance-invoice-template',
    '/blog/gst-invoicing-guide-india',
    '/upi-qr-invoice-generator',
  ];
  const sources = [
    { utmSource: 'google', utmMedium: 'organic', utmCampaign: 'gst-seo', referrer: 'https://www.google.com/' },
    { utmSource: 'instagram', utmMedium: 'social', utmCampaign: 'reels-launch', referrer: 'https://l.instagram.com/' },
    { utmSource: 'youtube', utmMedium: 'video', utmCampaign: 'freelance-billing-demo', referrer: 'https://www.youtube.com/' },
    { utmSource: 'direct', utmMedium: 'none', utmCampaign: '', referrer: '' },
    { utmSource: 'referral', utmMedium: 'partner', utmCampaign: 'indie-community', referrer: 'https://indiehackers.com/' },
  ];
  const geos = [
    { country: 'India', city: 'Hyderabad', lang: 'en-IN' },
    { country: 'India', city: 'Bengaluru', lang: 'en-IN' },
    { country: 'India', city: 'Mumbai', lang: 'en-IN' },
    { country: 'India', city: 'New Delhi', lang: 'en-IN' },
    { country: 'India', city: 'Pune', lang: 'en-IN' },
    { country: 'India', city: 'Chennai', lang: 'en-IN' },
    { country: 'United Arab Emirates', city: 'Dubai', lang: 'en-AE' },
    { country: 'United Kingdom', city: 'London', lang: 'en-GB' },
    { country: 'Singapore', city: 'Singapore', lang: 'en-SG' },
    { country: 'United States', city: 'Austin', lang: 'en-US' },
  ];
  const devices: Array<{
    device: 'desktop' | 'mobile' | 'tablet';
    browser: string;
    os: string;
    screen: string;
  }> = [
    { device: 'desktop', browser: 'Chrome', os: 'macOS', screen: '1440x900' },
    { device: 'desktop', browser: 'Chrome', os: 'Windows', screen: '1920x1080' },
    { device: 'desktop', browser: 'Safari', os: 'macOS', screen: '1512x982' },
    { device: 'mobile', browser: 'Chrome Mobile', os: 'Android', screen: '390x844' },
    { device: 'mobile', browser: 'Safari Mobile', os: 'iOS', screen: '393x852' },
    { device: 'tablet', browser: 'Safari', os: 'iPadOS', screen: '820x1180' },
  ];

  // Generate 30 days of realistic sessions + funnel events (plus 4 live sessions in last 4 minutes!)
  let eventIdx = 1;
  for (let day = 29; day >= 0; day--) {
    const sessionsForDay = day === 0 ? 11 : 6 + ((day * 7) % 7);
    for (let s = 0; s < sessionsForDay; s++) {
      const seed = day * 31 + s * 17;
      const visitorId = `vis_${100 + (seed % 78)}`;
      const sessionId = `sess_d${day}_${s}`;
      const src = sources[seed % sources.length];
      const geo = geos[seed % geos.length];
      const dev = devices[seed % devices.length];
      const entryPath = paths[seed % paths.length];

      // Make first 4 sessions of day 0 "online right now" (within last 4 minutes)
      const isRealtime = day === 0 && s < 4;
      const baseTs = isRealtime
        ? daysAgoIso(0, 0, s + 1)
        : daysAgoIso(day, (s * 2) % 20, (seed * 3) % 55);

      const makeEvt = (
        eventName: AnalyticsEventRecord['eventName'],
        path: string,
        timeOnPageSec: number,
        offsetSec: number
      ): AnalyticsEventRecord => {
        const ts = new Date(new Date(baseTs).getTime() + offsetSec * 1000).toISOString();
        return {
          id: `evt_seed_${String(eventIdx++).padStart(4, '0')}`,
          sessionId,
          visitorId,
          eventName,
          path,
          referrer: src.referrer,
          utmSource: src.utmSource,
          utmMedium: src.utmMedium,
          utmCampaign: src.utmCampaign,
          device: dev.device,
          browser: dev.browser,
          os: dev.os,
          screenSize: dev.screen,
          country: geo.country,
          city: geo.city,
          language: geo.lang,
          ipHash: `iph_${(seed * 7919).toString(16).padStart(8, '0')}`,
          timeOnPageSec,
          timestamp: ts,
        };
      };

      // Step 1: Landing page view
      analyticsEvents.push(makeEvt('page_view', entryPath, 42 + (seed % 140), 0));

      // ~68% engage beyond bounce
      if (seed % 10 < 7) {
        analyticsEvents.push(makeEvt('cta_clicked', entryPath, 12, 18));
        analyticsEvents.push(makeEvt('invoice_started', '/gst-invoice-generator', 95 + (seed % 90), 25));

        if (seed % 5 === 0) {
          analyticsEvents.push(makeEvt('template_changed', '/gst-invoice-generator', 24, 55));
        }

        // ~48% generate an invoice
        if (seed % 10 < 5) {
          analyticsEvents.push(makeEvt('invoice_generated', '/gst-invoice-generator', 60, 88));

          // ~36% download PDF
          if (seed % 10 < 4) {
            analyticsEvents.push(makeEvt('pdf_downloaded', '/gst-invoice-generator', 15, 110));
          }

          // ~24% visit pricing
          if (seed % 4 === 0) {
            analyticsEvents.push(makeEvt('page_view', '/pricing', 78, 145));
            analyticsEvents.push(makeEvt('pricing_viewed', '/pricing', 78, 146));

            if (seed % 8 === 0) {
              analyticsEvents.push(makeEvt('signup_clicked', '/pricing', 15, 185));
              analyticsEvents.push(makeEvt('checkout_started', '/pricing', 35, 210));
            }
            if (seed % 16 === 0) {
              analyticsEvents.push(makeEvt('subscribed', '/pricing', 10, 260));
            }
          }
        }
      }
    }
  }

  // Managed Subscribers (10 realistic records across trial, active, past_due, cancelled, expired)
  const subscribers: ManagedSubscriberRecord[] = [
    {
      id: 'sub_arjun_mehta',
      userId: 'usr_arjun_mehta',
      name: 'Arjun Mehta',
      email: 'arjun@pixelcraft.in',
      phone: '+91 98480 11223',
      planId: 'business',
      billingCycle: 'annual',
      status: 'active',
      startDate: daysAgoIso(24),
      renewalDate: daysFromNowIso(341),
      amountPaid: 4999,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'google',
      utmMedium: 'organic',
      utmCampaign: 'gst-seo',
      paymentMethod: 'UPI (GPay)',
      convertedFromTrial: true,
      paymentHistory: [
        {
          id: 'pay_01',
          paymentId: 'pay_Q7x9kL2m1A',
          receiptNumber: 'INVB-RCPT-1001',
          date: daysAgoIso(24),
          amount: 4999,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'UPI (GPay)',
        },
      ],
      updatedAt: daysAgoIso(24),
    },
    {
      id: 'sub_sneha_kulkarni',
      userId: 'usr_sneha_kulkarni',
      name: 'Sneha Kulkarni',
      email: 'sneha.design@gmail.com',
      phone: '+91 99001 44510',
      planId: 'pro',
      billingCycle: 'annual',
      status: 'active',
      startDate: daysAgoIso(19),
      renewalDate: daysFromNowIso(346),
      amountPaid: 1199,
      currency: 'INR',
      couponUsed: 'LAUNCH20',
      utmSource: 'instagram',
      utmMedium: 'social',
      utmCampaign: 'reels-launch',
      paymentMethod: 'UPI (PhonePe)',
      convertedFromTrial: true,
      paymentHistory: [
        {
          id: 'pay_02',
          paymentId: 'pay_Q8a2pR4n9B',
          receiptNumber: 'INVB-RCPT-1002',
          date: daysAgoIso(19),
          amount: 1199,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'UPI (PhonePe)',
          couponUsed: 'LAUNCH20',
        },
      ],
      updatedAt: daysAgoIso(19),
    },
    {
      id: 'sub_rohan_verma',
      userId: 'usr_rohan_verma',
      name: 'Rohan Verma',
      email: 'rohan@vermaconsulting.co',
      phone: '+91 98112 78004',
      planId: 'business',
      billingCycle: 'monthly',
      status: 'active',
      startDate: daysAgoIso(12),
      renewalDate: daysFromNowIso(18),
      amountPaid: 499,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'youtube',
      utmMedium: 'video',
      utmCampaign: 'freelance-billing-demo',
      paymentMethod: 'Visa Card',
      convertedFromTrial: false,
      paymentHistory: [
        {
          id: 'pay_03',
          paymentId: 'pay_Q9b5tW7k3C',
          receiptNumber: 'INVB-RCPT-1003',
          date: daysAgoIso(12),
          amount: 499,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'Visa Card',
        },
      ],
      updatedAt: daysAgoIso(12),
    },
    {
      id: 'sub_divya_iyer',
      userId: 'usr_divya_iyer',
      name: 'Divya Iyer',
      email: 'divya@studioiyer.in',
      phone: '+91 97400 88219',
      planId: 'pro',
      billingCycle: 'monthly',
      status: 'active',
      startDate: daysAgoIso(8),
      renewalDate: daysFromNowIso(22),
      amountPaid: 149,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'google',
      utmMedium: 'organic',
      utmCampaign: 'gst-seo',
      paymentMethod: 'UPI (Paytm)',
      convertedFromTrial: true,
      paymentHistory: [
        {
          id: 'pay_04',
          paymentId: 'pay_R1c8mN5q2D',
          receiptNumber: 'INVB-RCPT-1004',
          date: daysAgoIso(8),
          amount: 149,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'UPI (Paytm)',
        },
      ],
      updatedAt: daysAgoIso(8),
    },
    {
      id: 'sub_vikram_nair',
      userId: 'usr_vikram_nair',
      name: 'Vikram Nair',
      email: 'vikram@keraladev.io',
      phone: '+91 94471 30091',
      planId: 'pro',
      billingCycle: 'annual',
      status: 'active',
      startDate: daysAgoIso(4),
      renewalDate: daysFromNowIso(361),
      amountPaid: 1499,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'direct',
      utmMedium: 'none',
      utmCampaign: '',
      paymentMethod: 'Netbanking (HDFC)',
      convertedFromTrial: false,
      paymentHistory: [
        {
          id: 'pay_05',
          paymentId: 'pay_R3d4xP9v7E',
          receiptNumber: 'INVB-RCPT-1005',
          date: daysAgoIso(4),
          amount: 1499,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'Netbanking (HDFC)',
        },
      ],
      updatedAt: daysAgoIso(4),
    },
    {
      id: 'sub_meera_joshi',
      userId: 'usr_meera_joshi',
      name: 'Meera Joshi',
      email: 'meera@joshicreative.com',
      phone: '+91 98201 66412',
      planId: 'pro',
      billingCycle: 'monthly',
      status: 'trial',
      startDate: daysAgoIso(2),
      renewalDate: daysFromNowIso(5),
      amountPaid: 0,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'instagram',
      utmMedium: 'social',
      utmCampaign: 'reels-launch',
      paymentMethod: 'No Card (7-Day Trial)',
      convertedFromTrial: false,
      paymentHistory: [],
      updatedAt: daysAgoIso(2),
    },
    {
      id: 'sub_kabir_singh',
      userId: 'usr_kabir_singh',
      name: 'Kabir Malhotra',
      email: 'kabir@northstarhq.in',
      phone: '+91 98711 55320',
      planId: 'pro',
      billingCycle: 'monthly',
      status: 'trial',
      startDate: daysAgoIso(1),
      renewalDate: daysFromNowIso(6),
      amountPaid: 0,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'google',
      utmMedium: 'organic',
      utmCampaign: 'gst-seo',
      paymentMethod: 'No Card (7-Day Trial)',
      convertedFromTrial: false,
      paymentHistory: [],
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'sub_tanvi_desai',
      userId: 'usr_tanvi_desai',
      name: 'Tanvi Desai',
      email: 'tanvi@desaiarchitects.in',
      phone: '+91 98250 90118',
      planId: 'business',
      billingCycle: 'monthly',
      status: 'past_due',
      startDate: daysAgoIso(32),
      renewalDate: daysAgoIso(2),
      amountPaid: 499,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'referral',
      utmMedium: 'partner',
      utmCampaign: 'indie-community',
      paymentMethod: 'Mastercard',
      convertedFromTrial: true,
      paymentHistory: [
        {
          id: 'pay_06',
          paymentId: 'pay_P4y7kL1r8F',
          receiptNumber: 'INVB-RCPT-1006',
          date: daysAgoIso(32),
          amount: 499,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'Mastercard',
        },
        {
          id: 'pay_07',
          paymentId: 'pay_R6z9wM2s4G',
          receiptNumber: 'FAILED-RETRY',
          date: daysAgoIso(1),
          amount: 499,
          currency: 'INR',
          status: 'failed',
          paymentMethod: 'Mastercard',
        },
      ],
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'sub_aditya_rao',
      userId: 'usr_aditya_rao',
      name: 'Aditya Rao',
      email: 'aditya@raofilms.in',
      phone: '+91 90005 33814',
      planId: 'pro',
      billingCycle: 'monthly',
      status: 'cancelled',
      startDate: daysAgoIso(40),
      renewalDate: daysAgoIso(10),
      amountPaid: 149,
      currency: 'INR',
      couponUsed: 'SAVE50',
      utmSource: 'youtube',
      utmMedium: 'video',
      utmCampaign: 'freelance-billing-demo',
      paymentMethod: 'UPI (GPay)',
      convertedFromTrial: false,
      paymentHistory: [
        {
          id: 'pay_08',
          paymentId: 'pay_P2v1qD8n5H',
          receiptNumber: 'INVB-RCPT-1007',
          date: daysAgoIso(40),
          amount: 99,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'UPI (GPay)',
          couponUsed: 'SAVE50',
        },
      ],
      updatedAt: daysAgoIso(10),
    },
    {
      id: 'sub_oliver_grant',
      userId: 'usr_oliver_grant',
      name: 'Oliver Grant',
      email: 'oliver@grantdigital.co.uk',
      phone: '+44 7700 900412',
      planId: 'pro',
      billingCycle: 'monthly',
      status: 'active',
      startDate: daysAgoIso(0, 5),
      renewalDate: daysFromNowIso(30),
      amountPaid: 149,
      currency: 'INR',
      couponUsed: '',
      utmSource: 'google',
      utmMedium: 'organic',
      utmCampaign: '',
      paymentMethod: 'Visa Card',
      convertedFromTrial: true,
      paymentHistory: [
        {
          id: 'pay_09',
          paymentId: 'pay_R9m4cS6t1J',
          receiptNumber: 'INVB-RCPT-1008',
          date: daysAgoIso(0, 5),
          amount: 149,
          currency: 'INR',
          status: 'captured',
          paymentMethod: 'Visa Card',
        },
      ],
      updatedAt: daysAgoIso(0, 5),
    },
  ];

  // Managed Users (14 signups across free & paid)
  const users: ManagedUserRecord[] = [
    ...subscribers.map((s, idx) => ({
      id: s.userId,
      name: s.name,
      email: s.email,
      phone: s.phone,
      signupDate: daysAgoIso(Math.max(1, 2 + idx * 3)),
      planId: s.planId,
      invoicesThisMonth: s.planId === 'business' ? 62 + idx * 4 : s.planId === 'pro' ? 24 + idx * 3 : 8,
      monthlyLimit: s.planId === 'business' ? -1 : s.planId === 'pro' ? 50 : 15,
      lastLoginAt: daysAgoIso(idx % 4, idx * 2),
      country: s.email.endsWith('.uk') ? 'United Kingdom' : 'India',
      city: s.email.endsWith('.uk') ? 'London' : ['Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi', 'Pune'][idx % 5],
      status: 'active' as const,
      role: 'user' as const,
      loginHistory: [
        {
          id: `lh_${s.userId}_1`,
          timestamp: daysAgoIso(idx % 4, idx * 2),
          ipHash: `iph_u${idx}a92`,
          device: idx % 2 === 0 ? 'Chrome · macOS' : 'Chrome Mobile · Android',
          country: s.email.endsWith('.uk') ? 'United Kingdom' : 'India',
          method: 'Google Sign-In',
        },
        {
          id: `lh_${s.userId}_2`,
          timestamp: daysAgoIso(5 + (idx % 6), 3),
          ipHash: `iph_u${idx}b14`,
          device: 'Chrome · Windows',
          country: s.email.endsWith('.uk') ? 'United Kingdom' : 'India',
          method: 'Google Sign-In',
        },
      ],
      updatedAt: daysAgoIso(idx % 4),
    })),
    {
      id: 'usr_farhan_ali',
      name: 'Farhan Ali',
      email: 'farhan.dev@gmail.com',
      signupDate: daysAgoIso(0, 2),
      planId: 'free',
      invoicesThisMonth: 14,
      monthlyLimit: 15,
      lastLoginAt: daysAgoIso(0, 1),
      country: 'India',
      city: 'Hyderabad',
      status: 'active',
      role: 'user',
      loginHistory: [
        {
          id: 'lh_farhan_1',
          timestamp: daysAgoIso(0, 1),
          ipHash: 'iph_far881',
          device: 'Chrome · macOS',
          country: 'India',
          method: 'Google Sign-In',
        },
      ],
      updatedAt: daysAgoIso(0, 1),
    },
    {
      id: 'usr_nisha_kapoor',
      name: 'Nisha Kapoor',
      email: 'nisha.studio@outlook.com',
      signupDate: daysAgoIso(3),
      planId: 'free',
      invoicesThisMonth: 15,
      monthlyLimit: 15,
      lastLoginAt: daysAgoIso(0, 6),
      country: 'India',
      city: 'Mumbai',
      status: 'active',
      role: 'user',
      loginHistory: [
        {
          id: 'lh_nisha_1',
          timestamp: daysAgoIso(0, 6),
          ipHash: 'iph_nis442',
          device: 'Safari · macOS',
          country: 'India',
          method: 'Google Sign-In',
        },
      ],
      updatedAt: daysAgoIso(0, 6),
    },
    {
      id: 'usr_rahul_bose',
      name: 'Rahul Bose',
      email: 'rahul.bose@freelance.in',
      signupDate: daysAgoIso(9),
      planId: 'free',
      invoicesThisMonth: 6,
      monthlyLimit: 15,
      lastLoginAt: daysAgoIso(2),
      country: 'India',
      city: 'Kolkata',
      status: 'active',
      role: 'user',
      loginHistory: [
        {
          id: 'lh_rahul_1',
          timestamp: daysAgoIso(2),
          ipHash: 'iph_rah991',
          device: 'Chrome · Windows',
          country: 'India',
          method: 'Google Sign-In',
        },
      ],
      updatedAt: daysAgoIso(2),
    },
    {
      id: 'usr_spam_test',
      name: 'Suspicious Bot Account',
      email: 'test.abuse@tempmail.xyz',
      signupDate: daysAgoIso(15),
      planId: 'free',
      invoicesThisMonth: 15,
      monthlyLimit: 15,
      lastLoginAt: daysAgoIso(12),
      country: 'Singapore',
      city: 'Singapore',
      status: 'suspended',
      role: 'user',
      loginHistory: [
        {
          id: 'lh_spam_1',
          timestamp: daysAgoIso(12),
          ipHash: 'iph_bot001',
          device: 'Headless Chrome · Linux',
          country: 'Singapore',
          method: 'Email',
        },
      ],
      updatedAt: daysAgoIso(11),
    },
  ];

  // Saved Generated Invoices (14 realistic invoices)
  const invoices: ManagedInvoiceRecord[] = [
    {
      id: 'inv_seed_01',
      invoiceNumber: 'INV-2026-1041',
      clientName: 'ZestPay Technologies Pvt Ltd',
      clientEmail: 'accounts@zestpay.in',
      businessName: 'PixelCraft Studio',
      userName: 'Arjun Mehta',
      userEmail: 'arjun@pixelcraft.in',
      issueDate: daysAgoIso(0).slice(0, 10),
      dueDate: daysFromNowIso(15).slice(0, 10),
      amount: 82600,
      taxRate: 18,
      currency: '₹',
      status: 'Sent',
      templateStyle: 'gst-pro',
      items: [
        { description: 'Design System & Web App UI', quantity: 1, rate: 55000 },
        { description: 'Responsive Prototyping & Handoff', quantity: 1, rate: 15000 },
      ],
      createdAt: daysAgoIso(0, 1),
    },
    {
      id: 'inv_seed_02',
      invoiceNumber: 'INV-2026-1040',
      clientName: 'Kaveri Foods India',
      clientEmail: 'billing@kaverifoods.in',
      businessName: 'Sneha Design Lab',
      userName: 'Sneha Kulkarni',
      userEmail: 'sneha.design@gmail.com',
      issueDate: daysAgoIso(1).slice(0, 10),
      dueDate: daysFromNowIso(10).slice(0, 10),
      amount: 35400,
      taxRate: 18,
      currency: '₹',
      status: 'Paid',
      templateStyle: 'modern',
      items: [{ description: 'Packaging & Brand Identity Refresh', quantity: 1, rate: 30000 }],
      createdAt: daysAgoIso(1, 3),
    },
    {
      id: 'inv_seed_03',
      invoiceNumber: 'INV-2026-1039',
      clientName: 'FinBridge Advisory',
      clientEmail: 'ap@finbridge.co',
      businessName: 'Verma Consulting LLP',
      userName: 'Rohan Verma',
      userEmail: 'rohan@vermaconsulting.co',
      issueDate: daysAgoIso(2).slice(0, 10),
      dueDate: daysFromNowIso(14).slice(0, 10),
      amount: 118000,
      taxRate: 18,
      currency: '₹',
      status: 'Paid',
      templateStyle: 'agency',
      items: [{ description: 'Q4 Growth & Financial Modeling Retainer', quantity: 1, rate: 100000 }],
      createdAt: daysAgoIso(2, 5),
    },
    {
      id: 'inv_seed_04',
      invoiceNumber: 'INV-2026-1038',
      clientName: 'Deccan Coffee Roasters',
      clientEmail: 'finance@deccancoffee.in',
      businessName: 'Studio Iyer',
      userName: 'Divya Iyer',
      userEmail: 'divya@studioiyer.in',
      issueDate: daysAgoIso(3).slice(0, 10),
      dueDate: daysAgoIso(1).slice(0, 10),
      amount: 21240,
      taxRate: 18,
      currency: '₹',
      status: 'Overdue',
      templateStyle: 'classic',
      items: [{ description: 'Product Photography & Social Reels (12 assets)', quantity: 1, rate: 18000 }],
      createdAt: daysAgoIso(3, 2),
    },
    {
      id: 'inv_seed_05',
      invoiceNumber: 'INV-2026-1037',
      clientName: 'CloudScale SaaS Ltd',
      clientEmail: 'invoices@cloudscale.io',
      businessName: 'KeralaDev Engineering',
      userName: 'Vikram Nair',
      userEmail: 'vikram@keraladev.io',
      issueDate: daysAgoIso(5).slice(0, 10),
      dueDate: daysFromNowIso(25).slice(0, 10),
      amount: 145000,
      taxRate: 0,
      currency: '₹',
      status: 'Paid',
      templateStyle: 'minimal',
      items: [{ description: 'Next.js & Stripe Billing Sprint (Export of Services)', quantity: 1, rate: 145000 }],
      createdAt: daysAgoIso(5, 4),
    },
    {
      id: 'inv_seed_06',
      invoiceNumber: 'INV-2026-1036',
      clientName: 'Veda Wellness Clinic',
      clientEmail: 'desk@vedawellness.in',
      businessName: 'Farhan Web Works',
      userName: 'Farhan Ali',
      userEmail: 'farhan.dev@gmail.com',
      issueDate: daysAgoIso(6).slice(0, 10),
      dueDate: daysFromNowIso(7).slice(0, 10),
      amount: 16500,
      taxRate: 0,
      currency: '₹',
      status: 'Draft',
      templateStyle: 'classic',
      items: [{ description: 'Landing Page Speed Optimization', quantity: 1, rate: 16500 }],
      createdAt: daysAgoIso(6, 1),
    },
    {
      id: 'inv_seed_07',
      invoiceNumber: 'INV-2026-1035',
      clientName: 'Thames Retail Group',
      clientEmail: 'payables@thamesretail.co.uk',
      businessName: 'Grant Digital Studio',
      userName: 'Oliver Grant',
      userEmail: 'oliver@grantdigital.co.uk',
      issueDate: daysAgoIso(7).slice(0, 10),
      dueDate: daysFromNowIso(14).slice(0, 10),
      amount: 1850,
      taxRate: 20,
      currency: '$',
      status: 'Paid',
      templateStyle: 'modern',
      items: [{ description: 'Monthly SEO & Conversion Audit', quantity: 1, rate: 1541.67 }],
      createdAt: daysAgoIso(7, 3),
    },
    {
      id: 'inv_seed_08',
      invoiceNumber: 'INV-2026-1034',
      clientName: 'Indus Architects Guild',
      clientEmail: 'accounts@indusguild.in',
      businessName: 'Desai Architects',
      userName: 'Tanvi Desai',
      userEmail: 'tanvi@desaiarchitects.in',
      issueDate: daysAgoIso(11).slice(0, 10),
      dueDate: daysFromNowIso(4).slice(0, 10),
      amount: 94400,
      taxRate: 18,
      currency: '₹',
      status: 'Sent',
      templateStyle: 'gst-pro',
      items: [{ description: 'Commercial Interior CAD Drawings — Phase 2', quantity: 1, rate: 80000 }],
      createdAt: daysAgoIso(11, 6),
    },
  ];

  // Newsletter Subscribers
  const newsletter: NewsletterSubscriberRecord[] = [
    {
      id: 'nl_01',
      email: 'arjun@pixelcraft.in',
      name: 'Arjun Mehta',
      subscribedAt: daysAgoIso(24),
      sourcePage: '/gst-invoice-generator',
      status: 'subscribed',
      tags: ['pro-user', 'gst'],
      updatedAt: daysAgoIso(24),
    },
    {
      id: 'nl_02',
      email: 'sneha.design@gmail.com',
      name: 'Sneha Kulkarni',
      subscribedAt: daysAgoIso(19),
      sourcePage: '/templates',
      status: 'subscribed',
      tags: ['freelancer'],
      updatedAt: daysAgoIso(19),
    },
    {
      id: 'nl_03',
      email: 'kiran.ca@taxadvisors.in',
      name: 'Kiran Deshmukh',
      subscribedAt: daysAgoIso(14),
      sourcePage: '/blog/gst-invoicing-guide-india',
      status: 'subscribed',
      tags: ['gst', 'blog'],
      updatedAt: daysAgoIso(14),
    },
    {
      id: 'nl_04',
      email: 'ritika.writes@gmail.com',
      name: 'Ritika Sen',
      subscribedAt: daysAgoIso(9),
      sourcePage: '/',
      status: 'subscribed',
      tags: ['homepage'],
      updatedAt: daysAgoIso(9),
    },
    {
      id: 'nl_05',
      email: 'siddharth@hydmedia.in',
      name: 'Siddharth Rao',
      subscribedAt: daysAgoIso(6),
      sourcePage: '/pricing',
      status: 'subscribed',
      tags: ['pricing'],
      updatedAt: daysAgoIso(6),
    },
    {
      id: 'nl_06',
      email: 'anita.bakery@gmail.com',
      name: 'Anita Menon',
      subscribedAt: daysAgoIso(3),
      sourcePage: '/upi-qr-invoice-generator',
      status: 'subscribed',
      tags: ['upi-qr'],
      updatedAt: daysAgoIso(3),
    },
    {
      id: 'nl_07',
      email: 'varun.old@example.com',
      name: 'Varun Patel',
      subscribedAt: daysAgoIso(21),
      sourcePage: '/',
      status: 'unsubscribed',
      tags: ['homepage'],
      updatedAt: daysAgoIso(5),
    },
    {
      id: 'nl_08',
      email: 'farhan.dev@gmail.com',
      name: 'Farhan Ali',
      subscribedAt: daysAgoIso(0, 2),
      sourcePage: '/gst-invoice-generator',
      status: 'subscribed',
      tags: ['gst'],
      updatedAt: daysAgoIso(0, 2),
    },
  ];

  // Feedback & Support Inbox Messages (includes critical ticket for High-Priority Alerts widget!)
  const inbox: SupportInboxMessage[] = [
    {
      id: 'msg_01',
      ticketNumber: 'TKT-1042',
      name: 'Tanvi Desai',
      email: 'tanvi@desaiarchitects.in',
      subject: 'Business monthly auto-renewal card charged twice / showing past due',
      message:
        'Hi team, our HDFC corporate Mastercard showed a renewal attempt this morning and our account still shows past_due. Could you check the Razorpay payment and ensure our 3 team users are not downgraded?',
      status: 'new',
      priority: 'critical',
      tags: ['billing', 'razorpay', 'business-plan'],
      internalNotes: 'Check Razorpay webhook logs for pay_R6z9wM2s4G before extending.',
      replies: [],
      sourcePage: '/pricing',
      createdAt: daysAgoIso(0, 1, 20),
      updatedAt: daysAgoIso(0, 1, 20),
    },
    {
      id: 'msg_02',
      ticketNumber: 'TKT-1041',
      name: 'Arjun Mehta',
      email: 'arjun@pixelcraft.in',
      subject: 'Need GSTIN added on our annual receipt INVB-RCPT-1001',
      message:
        'Love the new GST template! Can you please update our annual Business plan receipt with our Telangana GSTIN 36AABCP1234F1Z5 and resend the PDF?',
      status: 'in_progress',
      priority: 'high',
      tags: ['gst-receipt', 'business-plan'],
      internalNotes: 'Verified GSTIN format; ready to regenerate and resend receipt.',
      replies: [
        {
          id: 'rep_01',
          senderEmail: 'invobills@gmail.com',
          body: 'Hi Arjun, we received your GSTIN and are regenerating receipt INVB-RCPT-1001 right now.',
          sentAt: daysAgoIso(0, 4),
          deliveryStatus: 'logged_local',
        },
      ],
      sourcePage: '/contact',
      createdAt: daysAgoIso(1, 2),
      updatedAt: daysAgoIso(0, 4),
    },
    {
      id: 'msg_03',
      ticketNumber: 'TKT-1040',
      name: 'Nisha Kapoor',
      email: 'nisha.studio@outlook.com',
      subject: 'Feature request: Bulk export monthly invoices as ZIP',
      message:
        'My CA asks for all monthly PDFs at once during GST filing. A one-click ZIP download for the month would make me upgrade to Pro immediately!',
      status: 'new',
      priority: 'normal',
      tags: ['feature-request', 'pdf'],
      internalNotes: 'Logged on Q2 roadmap.',
      replies: [],
      sourcePage: '/templates',
      createdAt: daysAgoIso(2, 6),
      updatedAt: daysAgoIso(2, 6),
    },
    {
      id: 'msg_04',
      ticketNumber: 'TKT-1039',
      name: 'Vikram Nair',
      email: 'vikram@keraladev.io',
      subject: 'UPI QR scanner worked smoothly on GPay & PhonePe',
      message:
        'Just wanted to say thanks — clients are paying 3x faster since we switched to Invobill Pro with UPI QR on the PDF.',
      status: 'resolved',
      priority: 'normal',
      tags: ['feedback', 'upi-qr'],
      internalNotes: 'Asked permission to feature as a testimonial.',
      replies: [
        {
          id: 'rep_02',
          senderEmail: 'uzafa.shop@gmail.com',
          body: 'Thank you so much Vikram! Thrilled to hear UPI QR is speeding up client payouts.',
          sentAt: daysAgoIso(3, 1),
          deliveryStatus: 'logged_local',
        },
      ],
      sourcePage: '/',
      createdAt: daysAgoIso(3, 5),
      updatedAt: daysAgoIso(3, 1),
    },
  ];

  // Admin Login Activity Logs
  const loginLogs: AdminLoginLogRecord[] = [
    {
      id: 'alog_01',
      email: 'uzafa.shop@gmail.com',
      role: 'super_admin',
      method: 'google_oauth',
      ipHash: 'iph_owner_hyd_01',
      userAgent: 'Chrome · macOS',
      status: 'success',
      createdAt: daysAgoIso(0, 0, 5),
    },
    {
      id: 'alog_02',
      email: 'invobills@gmail.com',
      role: 'support',
      method: 'google_oauth',
      ipHash: 'iph_supp_hyd_02',
      userAgent: 'Chrome · Windows',
      status: 'success',
      createdAt: daysAgoIso(0, 2),
    },
    {
      id: 'alog_03',
      email: 'ananya@invobill.app',
      role: 'admin',
      method: 'google_oauth',
      ipHash: 'iph_adm_blr_03',
      userAgent: 'Safari · macOS',
      status: 'success',
      createdAt: daysAgoIso(1, 4),
    },
    {
      id: 'alog_04',
      email: 'unknown-visitor@example.com',
      role: 'unknown',
      method: 'master_pin',
      ipHash: 'iph_ext_sg_99',
      userAgent: 'Firefox · Linux',
      status: 'denied',
      createdAt: daysAgoIso(2, 8),
    },
  ];

  const taggedAnalyticsEvents = analyticsEvents.map((e) => ({ ...e, isDemo: true }));
  const taggedSubscribers = subscribers.map((s) => ({ ...s, isDemo: true }));
  const taggedUsers = users.map((u) => ({ ...u, isDemo: true }));
  const taggedInvoices = invoices.map((i) => ({ ...i, isDemo: true }));
  const taggedNewsletter = newsletter.map((n) => ({ ...n, isDemo: true }));
  const taggedInbox = inbox.map((m) => ({ ...m, isDemo: true }));
  const taggedLoginLogs = loginLogs.map((l) => ({ ...l, isDemo: true }));

  // Pre-aggregate daily counters from demo events (tagged isDemo: true)
  const dayMap = new Map<string, DailyMetricsCounter>();
  for (const ev of taggedAnalyticsEvents) {
    const dateKey = ev.timestamp.slice(0, 10);
    let rec = dayMap.get(dateKey);
    if (!rec) {
      rec = {
        date: dateKey,
        visitors: 0,
        uniqueVisitorIds: [],
        uniqueVisitors: 0,
        pageViews: 0,
        sessions: 0,
        sessionIds: [],
        signups: 0,
        invoicesGenerated: 0,
        pdfsDownloaded: 0,
        newRevenueInr: 0,
        renewingRevenueInr: 0,
        failedPayments: 0,
        updatedAt: ev.timestamp,
        isDemo: true,
      };
      dayMap.set(dateKey, rec);
    }
    if (!rec.uniqueVisitorIds.includes(ev.visitorId)) {
      rec.uniqueVisitorIds.push(ev.visitorId);
      rec.uniqueVisitors = rec.uniqueVisitorIds.length;
    }
    if (!rec.sessionIds.includes(ev.sessionId)) {
      rec.sessionIds.push(ev.sessionId);
      rec.sessions = rec.sessionIds.length;
      rec.visitors = rec.sessions;
    }
    if (ev.eventName === 'page_view') rec.pageViews += 1;
    if (ev.eventName === 'invoice_generated') rec.invoicesGenerated += 1;
    if (ev.eventName === 'pdf_downloaded') rec.pdfsDownloaded += 1;
  }
  for (const u of taggedUsers) {
    const k = u.signupDate.slice(0, 10);
    const rec = dayMap.get(k);
    if (rec) rec.signups += 1;
  }
  for (const s of taggedSubscribers) {
    const k = s.startDate.slice(0, 10);
    const rec = dayMap.get(k);
    if (rec && s.amountPaid > 0) {
      rec.newRevenueInr += s.currency === 'USD' ? s.amountPaid * 84 : s.amountPaid;
    }
  }
  const dailyCounters = Array.from(dayMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  const nowIso = new Date().toISOString();
  const currentMonth = nowIso.slice(0, 7);
  const monthlyCounters: MonthlyMetricsCounter[] = [
    {
      month: currentMonth,
      mrrInr: taggedSubscribers
        .filter((s) => s.status === 'active')
        .reduce((acc, s) => acc + (s.billingCycle === 'annual' ? Math.round(s.amountPaid / 12) : s.amountPaid), 0),
      arrInr:
        taggedSubscribers
          .filter((s) => s.status === 'active')
          .reduce((acc, s) => acc + (s.billingCycle === 'annual' ? Math.round(s.amountPaid / 12) : s.amountPaid), 0) * 12,
      activePaidSubscribers: taggedSubscribers.filter((s) => s.status === 'active').length,
      churnedCount: taggedSubscribers.filter((s) => s.status === 'cancelled' || s.status === 'expired').length,
      trialStarted: taggedSubscribers.filter((s) => s.status === 'trial' || s.convertedFromTrial).length,
      trialConverted: taggedSubscribers.filter((s) => s.convertedFromTrial).length,
      couponDiscountInr: 350,
      newRevenueInr: taggedSubscribers.reduce((acc, s) => acc + s.amountPaid, 0),
      renewingRevenueInr: 0,
      visitors: dailyCounters.reduce((acc, d) => acc + d.visitors, 0),
      pageViews: dailyCounters.reduce((acc, d) => acc + d.pageViews, 0),
      invoicesGenerated: dailyCounters.reduce((acc, d) => acc + d.invoicesGenerated, 0),
      updatedAt: nowIso,
      isDemo: true,
    },
  ];

  // Demo online sessions (within last 45s so they appear only when Demo Mode is enabled)
  const onlineSessions: OnlineSessionRecord[] = [
    {
      sessionId: 'demo_live_1',
      visitorId: 'vis_demo_live_1',
      path: '/gst-invoice-generator',
      country: 'India',
      city: 'Hyderabad',
      device: 'desktop',
      browser: 'Chrome',
      os: 'macOS',
      lastHeartbeatAt: new Date(Date.now() - 12_000).toISOString(),
      isDemo: true,
    },
    {
      sessionId: 'demo_live_2',
      visitorId: 'vis_demo_live_2',
      path: '/pricing',
      country: 'India',
      city: 'Bengaluru',
      device: 'mobile',
      browser: 'Chrome Mobile',
      os: 'Android',
      lastHeartbeatAt: new Date(Date.now() - 28_000).toISOString(),
      isDemo: true,
    },
  ];

  const liveNotifications: AdminLiveNotification[] = [
    {
      id: 'notif_demo_1',
      type: 'paid_subscriber',
      title: 'Demo Subscriber: Oliver Grant',
      description: 'Pro Monthly (₹149 via Visa Card) — Demo Mode record',
      targetTab: 'subscribers',
      createdAt: daysAgoIso(0, 5),
      read: false,
      isDemo: true,
    },
  ];

  return {
    analyticsEvents: taggedAnalyticsEvents,
    dailyCounters,
    monthlyCounters,
    onlineSessions,
    liveNotifications,
    opsSettings: {
      id: 'ops_settings',
      demoModeEnabled: true,
      soundNotificationsEnabled: false,
      updatedAt: nowIso,
    },
    subscribers: taggedSubscribers,
    users: taggedUsers,
    invoices: taggedInvoices,
    newsletter: taggedNewsletter,
    inbox: taggedInbox,
    templates: buildDefaultTemplates(),
    seoPages: buildDefaultSeoPages(),
    seoGlobal: buildDefaultSeoGlobal(),
    notifications: buildDefaultNotifications(),
    featureFlags: buildDefaultFeatureFlags(),
    team: buildDefaultTeam(),
    loginLogs: taggedLoginLogs,
    dataSource: 'firestore',
  };
}

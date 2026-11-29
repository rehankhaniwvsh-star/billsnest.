import { BillingCycle, PlanCurrency, SubscriptionPlanId } from '../types';

export interface PlanEntitlements {
  maxInvoicesPerMonth: number | null; // null = unlimited
  maxClients: number | null;
  maxBusinessProfiles: number;
  maxTeamSeats: number;
  allowedTemplates: Array<'Minimal' | 'Classic' | 'Modern'>;
  customColorsAllowed: boolean;
  logoUploadAllowed: boolean;
  removeWatermarkAllowed: boolean;
  cloudSyncAllowed: boolean;
  emailDispatchAllowed: boolean;
  multiCurrencyAllowed: boolean;
  razorpayCheckoutAllowed: boolean;
  recurringAllowed: boolean;
  csvExportAllowed: boolean;
  upiQrAllowed: boolean;
  aiQueriesPerMonth: number | null; // null = unlimited
}

export interface SubscriptionPlanDefinition {
  id: SubscriptionPlanId;
  name: string;
  audience: string;
  badge?: string;
  pricing: {
    INR: { monthly: number; annual: number };
    USD: { monthly: number; annual: number };
  };
  ctaLabel: string;
  highlights: string[];
  entitlements: PlanEntitlements;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanDefinition[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For solo freelancers & small bills',
    pricing: {
      INR: { monthly: 0, annual: 0 },
      USD: { monthly: 0, annual: 0 },
    },
    ctaLabel: 'Start Free',
    highlights: [
      'Up to 10 invoices / month',
      '2 basic templates (Minimal & Classic)',
      'Logo upload & basic GST invoices',
      'Save up to 5 clients and items',
      '30 days cloud history & re-download',
      'Small "Made with Invobill" PDF footer · Manual sharing',
    ],
    entitlements: {
      maxInvoicesPerMonth: 10,
      maxClients: 5,
      maxBusinessProfiles: 1,
      maxTeamSeats: 1,
      allowedTemplates: ['Minimal', 'Classic'],
      customColorsAllowed: false,
      logoUploadAllowed: true,
      removeWatermarkAllowed: false,
      cloudSyncAllowed: true,
      emailDispatchAllowed: false,
      multiCurrencyAllowed: false,
      razorpayCheckoutAllowed: false,
      recurringAllowed: false,
      csvExportAllowed: false,
      upiQrAllowed: false,
      aiQueriesPerMonth: 3,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    audience: 'For active freelancers & independent creators',
    badge: 'Most Popular',
    pricing: {
      INR: { monthly: 149, annual: 1499 },
      USD: { monthly: 2.99, annual: 29 },
    },
    ctaLabel: 'Upgrade to Pro',
    highlights: [
      'Up to 50 invoices / month (capped)',
      'All templates & no watermark on PDF',
      'Full branding (logo, signature, custom colours)',
      'Full GST invoices with HSN/SAC codes',
      'Unlimited clients, items & cloud history',
      'UPI QR & payment links, WhatsApp/email sharing & email support',
    ],
    entitlements: {
      maxInvoicesPerMonth: 50,
      maxClients: null,
      maxBusinessProfiles: 1,
      maxTeamSeats: 1,
      allowedTemplates: ['Minimal', 'Classic', 'Modern'],
      customColorsAllowed: true,
      logoUploadAllowed: true,
      removeWatermarkAllowed: true,
      cloudSyncAllowed: true,
      emailDispatchAllowed: true,
      multiCurrencyAllowed: true,
      razorpayCheckoutAllowed: true,
      recurringAllowed: true,
      csvExportAllowed: true,
      upiQrAllowed: true,
      aiQueriesPerMonth: 30,
    },
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For studios, shops & growing teams',
    pricing: {
      INR: { monthly: 499, annual: 4999 },
      USD: { monthly: 8.99, annual: 89 },
    },
    ctaLabel: 'Upgrade to Business',
    highlights: [
      'Unlimited invoices / month & unlimited clients',
      'All templates + custom branding, no PDF watermark',
      'Full GST invoices with HSN/SAC codes',
      'Up to 3 businesses & 3 team users (Coming soon)',
      'Advanced recurring invoices, reminders & full reports (Coming soon)',
      'UPI QR & payment links · Priority support',
    ],
    entitlements: {
      maxInvoicesPerMonth: null,
      maxClients: null,
      maxBusinessProfiles: 3,
      maxTeamSeats: 3,
      allowedTemplates: ['Minimal', 'Classic', 'Modern'],
      customColorsAllowed: true,
      logoUploadAllowed: true,
      removeWatermarkAllowed: true,
      cloudSyncAllowed: true,
      emailDispatchAllowed: true,
      multiCurrencyAllowed: true,
      razorpayCheckoutAllowed: true,
      recurringAllowed: true,
      csvExportAllowed: true,
      upiQrAllowed: true,
      aiQueriesPerMonth: null,
    },
  },
];

export interface ComparisonRow {
  label: string;
  free: string;
  pro: string;
  business: string;
}

export const PLAN_COMPARISON_ROWS: ComparisonRow[] = [
  { label: 'Invoices per month', free: 'Up to 10', pro: '50 / month', business: 'Unlimited' },
  { label: 'Templates', free: '2 basic', pro: 'All templates', business: 'All + custom branding' },
  { label: 'Watermark on PDF', free: 'Small "Made with Invobill"', pro: 'No', business: 'No' },
  { label: 'Logo, signature, colours', free: 'Logo only', pro: 'Full', business: 'Full' },
  { label: 'GST invoices', free: 'Basic', pro: 'Full, with HSN/SAC codes', business: 'Full' },
  { label: 'Save clients and items', free: 'Up to 5', pro: 'Unlimited', business: 'Unlimited' },
  { label: 'Cloud history and re-download', free: '30 days', pro: 'Unlimited', business: 'Unlimited' },
  { label: 'Languages (Hindi/English)', free: 'English (Hindi coming soon)', pro: 'English (Hindi coming soon)', business: 'English (Hindi coming soon)' },
  { label: 'Recurring invoices and reminders', free: 'No', pro: 'Basic (Coming soon)', business: 'Advanced (Coming soon)' },
  { label: 'WhatsApp / email sharing', free: 'Manual', pro: 'Yes', business: 'Yes' },
  { label: 'Multiple businesses and team users', free: 'No', pro: '1 business', business: 'Up to 3 businesses, 3 users (Coming soon)' },
  { label: 'Payment links / UPI QR on invoice', free: 'None', pro: 'Yes', business: 'Yes' },
  { label: 'Reports and export', free: 'No', pro: 'Basic (Coming soon)', business: 'Full (Coming soon)' },
  { label: 'Support', free: 'Community / FAQ', pro: 'Email', business: 'Priority' },
];

export function getPlanDefinition(planId?: SubscriptionPlanId): SubscriptionPlanDefinition {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[0];
}

export function getPlanEntitlements(planId?: SubscriptionPlanId): PlanEntitlements {
  return getPlanDefinition(planId).entitlements;
}

export function getPlanAmountInMinorUnits(
  planId: SubscriptionPlanId,
  cycle: BillingCycle,
  currency: PlanCurrency
): number {
  const plan = getPlanDefinition(planId);
  const major = plan.pricing[currency][cycle];
  return Math.round(major * 100);
}

export function formatPlanCurrency(amount: number, currency: PlanCurrency): string {
  if (amount === 0) return currency === 'INR' ? '₹0' : '$0';
  if (currency === 'INR') {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

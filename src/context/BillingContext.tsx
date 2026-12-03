import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { billingApi } from '../services/billingApi';
import {
  DEFAULT_PLAN_RECORDS,
  mapPlanRecordToEntitlements,
  type PlanEntitlements,
} from '../data/subscriptionPlans';
import type {
  EffectiveEntitlements,
  LaunchOfferRecord,
  PlanRecord,
  ReceiptRecord,
} from '../types/billing';
import type { SubscriptionPlanId } from '../types';

interface BillingContextValue {
  plans: PlanRecord[];
  activeLaunchOffer: LaunchOfferRecord | null;
  gstConfig: { rate: number; pricesInclusiveOfGst: boolean };
  entitlements: EffectiveEntitlements;
  legacyEntitlements: PlanEntitlements;
  receipts: ReceiptRecord[];
  loading: boolean;
  refreshBilling: () => Promise<void>;
  authorizeExport: () => Promise<{
    allowed: boolean;
    warning: string | null;
    error?: string;
    entitlements: EffectiveEntitlements;
  }>;
  startFreeTrial: () => Promise<{ success: boolean; message: string }>;
  getPlanById: (id: SubscriptionPlanId) => PlanRecord;
}

function buildFallbackEntitlements(planId: SubscriptionPlanId): EffectiveEntitlements {
  const plan =
    DEFAULT_PLAN_RECORDS.find((p) => p.id === planId) || DEFAULT_PLAN_RECORDS[0];
  return {
    effectivePlanId: plan.id,
    planName: plan.name,
    subscriptionStatus: 'active',
    billingCycle: 'monthly',
    paymentMode: 'one_time',
    trialUsed: false,
    trialEligible: plan.id === 'free',
    trialDays: 7,
    isOverridden: false,
    maxInvoicesPerMonth: plan.limits.maxInvoicesPerMonth,
    invoicesUsedThisMonth: 0,
    usagePercent: 0,
    warning80: false,
    blocked: false,
    limits: { ...plan.limits },
    features: { ...plan.features },
  };
}

const BillingContext = createContext<BillingContextValue | undefined>(undefined);

export const BillingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isAuthReady } = useAuth();
  const [plans, setPlans] = useState<PlanRecord[]>(DEFAULT_PLAN_RECORDS);
  const [activeLaunchOffer, setActiveLaunchOffer] = useState<LaunchOfferRecord | null>(null);
  const [gstConfig, setGstConfig] = useState({ rate: 18, pricesInclusiveOfGst: true });
  const [entitlements, setEntitlements] = useState<EffectiveEntitlements>(() =>
    buildFallbackEntitlements(currentUser?.plan || 'free')
  );
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshBilling = useCallback(async () => {
    try {
      const [publicRes, meRes] = await Promise.all([
        billingApi.fetchPublicPlans(),
        billingApi.fetchMyBilling(),
      ]);
      const resolvedPlans =
        Array.isArray(publicRes.plans) && publicRes.plans.length > 0
          ? publicRes.plans
          : DEFAULT_PLAN_RECORDS;
      setPlans(resolvedPlans);
      setActiveLaunchOffer(publicRes.activeLaunchOffer || null);
      if (publicRes.gst) {
        setGstConfig(publicRes.gst);
      }
      if (meRes.entitlements) {
        const fsPlan = currentUser?.plan;
        const fsActive =
          (fsPlan === 'pro' || fsPlan === 'business') &&
          currentUser?.subscriptionStatus === 'active' &&
          (!currentUser.subscriptionExpiresAt ||
            new Date(currentUser.subscriptionExpiresAt).getTime() > Date.now());

        if (meRes.entitlements.effectivePlanId === 'free' && fsActive && fsPlan) {
          const matchedPlan =
            resolvedPlans.find((p) => p.id === fsPlan) ||
            DEFAULT_PLAN_RECORDS.find((p) => p.id === fsPlan) ||
            DEFAULT_PLAN_RECORDS[0];
          setEntitlements({
            ...meRes.entitlements,
            effectivePlanId: matchedPlan.id,
            planName: matchedPlan.name,
            billingCycle: currentUser?.billingCycle || 'monthly',
            maxInvoicesPerMonth: matchedPlan.limits.maxInvoicesPerMonth,
            limits: { ...matchedPlan.limits },
            features: { ...matchedPlan.features },
          });
        } else {
          setEntitlements(meRes.entitlements);
        }
      }
      setReceipts(Array.isArray(meRes.receipts) ? meRes.receipts : []);
    } catch (err) {
      console.warn('[BillingContext] Falling back to default plans:', err);
      if (currentUser?.plan && currentUser.plan !== 'free') {
        setEntitlements(buildFallbackEntitlements(currentUser.plan));
      }
    } finally {
      setLoading(false);
    }
  }, [
    currentUser?.plan,
    currentUser?.billingCycle,
    currentUser?.subscriptionStatus,
    currentUser?.subscriptionExpiresAt,
  ]);

  useEffect(() => {
    if (!isAuthReady) return;
    refreshBilling();
  }, [isAuthReady, currentUser?.id, currentUser?.plan, refreshBilling]);

  const authorizeExport = useCallback(async () => {
    try {
      const res = await billingApi.authorizeExport();
      if (res.entitlements) {
        setEntitlements(res.entitlements);
      }
      return {
        allowed: res.allowed,
        warning: res.warning,
        entitlements: res.entitlements,
      };
    } catch (err: any) {
      if (err?.payload?.entitlements) {
        setEntitlements(err.payload.entitlements);
      }
      return {
        allowed: false,
        warning: null,
        error: err?.message || 'Monthly invoice limit reached. Please upgrade to continue.',
        entitlements: err?.payload?.entitlements || entitlements,
      };
    }
  }, [entitlements]);

  const startFreeTrial = useCallback(async () => {
    try {
      const res = await billingApi.startProTrial();
      if (res.entitlements) {
        setEntitlements(res.entitlements);
      }
      await refreshBilling();
      return { success: true, message: res.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Unable to activate 7-day Pro trial.' };
    }
  }, [refreshBilling]);

  const getPlanById = useCallback(
    (id: SubscriptionPlanId): PlanRecord =>
      plans.find((p) => p.id === id) ||
      DEFAULT_PLAN_RECORDS.find((p) => p.id === id) ||
      DEFAULT_PLAN_RECORDS[0],
    [plans]
  );

  const activePlanRecord = getPlanById(entitlements.effectivePlanId);
  const legacyEntitlements: PlanEntitlements = {
    ...mapPlanRecordToEntitlements(activePlanRecord),
    maxInvoicesPerMonth:
      entitlements.maxInvoicesPerMonth < 0 ? null : entitlements.maxInvoicesPerMonth,
    upiQrAllowed: entitlements.features.upiQr,
    removeWatermarkAllowed: !entitlements.features.watermark,
    fullGstHsnAllowed: entitlements.features.gstInvoice === 'full',
  };

  return (
    <BillingContext.Provider
      value={{
        plans,
        activeLaunchOffer,
        gstConfig,
        entitlements,
        legacyEntitlements,
        receipts,
        loading,
        refreshBilling,
        authorizeExport,
        startFreeTrial,
        getPlanById,
      }}
    >
      {children}
    </BillingContext.Provider>
  );
};

export function useBilling(): BillingContextValue {
  const ctx = useContext(BillingContext);
  if (!ctx) {
    throw new Error('useBilling must be used within a BillingProvider');
  }
  return ctx;
}

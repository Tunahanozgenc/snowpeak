import type { ShopPlanTier, ShopPublic } from './types.ts';

export type ProFeatureFlag =
  | 'multiLanguage'
  | 'instructors'
  | 'liveShelfInventory'
  | 'qrScanner'
  | 'snowPhysics'
  | 'referrals'
  | 'hotelDelivery'
  | 'pisteBoard';

export const PLAN_TIER_DEFAULTS: Record<ShopPlanTier, Record<ProFeatureFlag, boolean>> = {
  starter: {
    multiLanguage: false,
    instructors: false,
    liveShelfInventory: false,
    qrScanner: false,
    snowPhysics: false,
    referrals: false,
    hotelDelivery: false,
    pisteBoard: false,
  },
  standard: {
    multiLanguage: true,
    instructors: true,
    liveShelfInventory: true,
    qrScanner: false,
    snowPhysics: false,
    referrals: false,
    hotelDelivery: true,
    pisteBoard: true,
  },
  pro: {
    multiLanguage: true,
    instructors: true,
    liveShelfInventory: true,
    qrScanner: true,
    snowPhysics: true,
    referrals: true,
    hotelDelivery: true,
    pisteBoard: true,
  },
};

export function isProFeatureEnabled(
  shop: Pick<ShopPublic, 'features' | 'plan_tier'>,
  flag: ProFeatureFlag
): boolean {
  const explicit = shop.features?.[flag];
  if (typeof explicit === 'boolean') {
    return explicit;
  }
  const tier: ShopPlanTier =
    shop.plan_tier === 'starter' || shop.plan_tier === 'standard' || shop.plan_tier === 'pro'
      ? shop.plan_tier
      : 'pro';
  return PLAN_TIER_DEFAULTS[tier][flag];
}

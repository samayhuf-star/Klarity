// Product IDs follow the iOS bundle id com.samayhuf.klarity (app.json).
// Weekly, monthly, and yearly plans are in the auto-renewable group "Klarity Pro".
// Lifetime is a non-consumable with no trial. ASC products are not created by this repo.
// Live prices and introductory offers come from the store (expo-iap).
export const PRODUCT_IDS = {
  weekly: 'com.samayhuf.klarity.weekly',
  monthly: 'com.samayhuf.klarity.monthly',
  yearly: 'com.samayhuf.klarity.yearly',
  lifetime: 'com.samayhuf.klarity.lifetime',
} as const;

export type ProductId = (typeof PRODUCT_IDS)[keyof typeof PRODUCT_IDS];
export type PlanKind = 'weekly' | 'monthly' | 'yearly' | 'lifetime';

export const SUBSCRIPTION_IDS: ProductId[] = [PRODUCT_IDS.weekly, PRODUCT_IDS.monthly, PRODUCT_IDS.yearly];
export const ALL_PRODUCT_IDS: ProductId[] = [PRODUCT_IDS.weekly, PRODUCT_IDS.monthly, PRODUCT_IDS.yearly, PRODUCT_IDS.lifetime];

export const PLAN_KIND: Record<ProductId, PlanKind> = {
  [PRODUCT_IDS.weekly]: 'weekly',
  [PRODUCT_IDS.monthly]: 'monthly',
  [PRODUCT_IDS.yearly]: 'yearly',
  [PRODUCT_IDS.lifetime]: 'lifetime',
};

/** Free tier: the full pause flow for up to this many apps. */
export const FREE_APP_LIMIT = 3;

export const CONFIG = {
  appName: 'Klarity',
  termsUrl: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
  privacyUrl: 'https://samayhuf-star.github.io/Klarity/privacy.html',
} as const;

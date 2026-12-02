// Product IDs follow the iOS bundle id com.samayhuf.klarity (app.json).
// Weekly $2.99, monthly $5.99, and yearly $29.99 are in the auto-renewable group "Klarity Pro", each with a 7-day free trial.
// Lifetime $39.99 is a non-consumable with no trial. ASC products are not created by this repo.
// Live prices come from the store (expo-iap). FALLBACK_PRICE is display-only until then.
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

/** US list prices, shown only until the store returns a localized display price. */
export const FALLBACK_PRICE: Record<PlanKind, string> = {
  weekly: '$2.99',
  monthly: '$5.99',
  yearly: '$29.99',
  lifetime: '$39.99',
};
export const TRIAL_DAYS = 7;

/** Free tier: the full pause flow for up to this many apps. */
export const FREE_APP_LIMIT = 3;

export const CONFIG = {
  appName: 'Klarity',
  termsUrl: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
  privacyUrl: 'https://samayhuf-star.github.io/Klarity/privacy.html',
} as const;

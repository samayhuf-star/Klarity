import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { ProductOrSubscription, Purchase } from 'expo-iap';

import { ALL_PRODUCT_IDS, PLAN_KIND, PRODUCT_IDS, SUBSCRIPTION_IDS, type PlanKind, type ProductId } from './config';
import { freeTrialDays, type ProductLike } from './introOffer';

type IapModule = typeof import('expo-iap');

let iapModule: IapModule | null = null;
let connected = false;
let plus = false;
let listenersReady = false;
const listeners = new Set<(v: boolean) => void>();

function setPlus(v: boolean) {
  plus = v;
  listeners.forEach((l) => l(v));
}

function isKnownId(id: string): id is ProductId {
  return (ALL_PRODUCT_IDS as string[]).includes(id);
}

/** Load expo-iap only when the native module is present. Missing binaries no-op. */
async function loadIap(): Promise<IapModule | null> {
  if (iapModule) return iapModule;
  try {
    iapModule = await import('expo-iap');
    return iapModule;
  } catch {
    return null;
  }
}

function isCancel(error: unknown): boolean {
  try {
    if (iapModule?.isUserCancelledError(error)) return true;
  } catch {
    // Fall through.
  }
  const e = error as { code?: string; message?: string } | null;
  const text = `${e?.code ?? ''} ${e?.message ?? ''}`.toLowerCase();
  return text.includes('cancel') || text.includes('user-cancelled');
}

function displayPriceOf(item: ProductOrSubscription): string | null {
  const raw = (item as { displayPrice?: unknown }).displayPrice;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

async function introEligible(iap: IapModule, product: ProductOrSubscription | undefined): Promise<boolean> {
  if (!product) return false;
  if (Platform.OS !== 'ios') return true;
  const group = (product as { subscriptionGroupIdIOS?: string | null }).subscriptionGroupIdIOS;
  if (!group) return false;
  try {
    return !!(await iap.isEligibleForIntroOfferIOS(group));
  } catch {
    return false;
  }
}

function offerTokenFor(product: ProductOrSubscription): string | undefined {
  if ('subscriptionOffers' in product && Array.isArray(product.subscriptionOffers)) {
    const token = product.subscriptionOffers.find((offer) => offer.offerTokenAndroid)?.offerTokenAndroid;
    return token ?? undefined;
  }
  return undefined;
}

function ownedFrom(purchases: Purchase[], subs?: { productId: string; isActive?: boolean; isSuspendedAndroid?: boolean | null }[]): ProductId | null {
  for (const purchase of purchases) {
    if (
      isKnownId(purchase.productId) &&
      purchase.productId === PRODUCT_IDS.lifetime &&
      (purchase.purchaseState === 'purchased' || purchase.purchaseState === 'unknown')
    ) {
      return PRODUCT_IDS.lifetime;
    }
  }
  for (const purchase of purchases) {
    if (isKnownId(purchase.productId) && SUBSCRIPTION_IDS.includes(purchase.productId) && purchase.purchaseState !== 'pending') {
      return purchase.productId;
    }
  }
  if (subs) {
    for (const sub of subs) {
      if (isKnownId(sub.productId) && sub.isActive && !sub.isSuspendedAndroid) {
        return sub.productId;
      }
    }
  }
  return null;
}

async function refreshOwnership(): Promise<boolean> {
  if (!connected) return plus;
  const iap = await loadIap();
  if (!iap) return plus;
  try {
    const purchases = await iap.getAvailablePurchases();
    const active = await iap.getActiveSubscriptions([...SUBSCRIPTION_IDS]);
    const owned = ownedFrom(purchases ?? [], active ?? []);
    setPlus(Boolean(owned));
  } catch {
    // Keep the last known state. The free core still works.
  }
  return plus;
}

function attachListeners(iap: IapModule) {
  if (listenersReady) return;
  listenersReady = true;
  iap.purchaseUpdatedListener((purchase: Purchase) => {
    void (async () => {
      try {
        await iap.finishTransaction({ purchase, isConsumable: false });
        if (isKnownId(purchase.productId)) setPlus(true);
      } catch {
        // Restore can finish an unsaved purchase later.
      }
    })();
  });
  iap.purchaseErrorListener((error) => {
    if (isCancel(error)) return;
  });
}

export const purchasesReady = () => connected;

export async function initPurchases() {
  if (connected || Platform.OS === 'web') return;
  try {
    const iap = await loadIap();
    if (!iap) return;
    connected = !!(await iap.initConnection());
    if (!connected) return;
    attachListeners(iap);
    await refreshOwnership();
  } catch {
    connected = false;
  }
}

export function usePlus(): boolean {
  const [v, setV] = useState(plus);
  useEffect(() => {
    listeners.add(setV);
    setV(plus);
    return () => {
      listeners.delete(setV);
    };
  }, []);
  return v;
}

export type OfferPlan = {
  id: ProductId;
  kind: PlanKind;
  price: string | null;
  product: ProductOrSubscription;
  trialDays: number | null;
};

export type Offer = Partial<Record<PlanKind, OfferPlan>>;

export type OfferStatus = 'ok' | 'unavailable';

function planIsPriced(plan: OfferPlan | undefined): boolean {
  return !!plan?.price?.trim();
}

function offerHasPricedPlan(offer: Offer): boolean {
  return ALL_PRODUCT_IDS.some((id) => planIsPriced(offer[PLAN_KIND[id]]));
}

export async function loadOffer(): Promise<Offer> {
  if (Platform.OS === 'web') return {};
  const iap = await loadIap();
  if (!iap) return {};
  if (!connected) {
    try {
      connected = !!(await iap.initConnection());
      if (connected) attachListeners(iap);
    } catch {
      return {};
    }
  }
  if (!connected) return {};
  let lifetime: ProductOrSubscription[] = [];
  let subs: ProductOrSubscription[] = [];
  try {
    lifetime = (await iap.fetchProducts({ skus: [PRODUCT_IDS.lifetime], type: 'in-app' })) ?? [];
  } catch {
    lifetime = [];
  }
  try {
    subs = (await iap.fetchProducts({ skus: [...SUBSCRIPTION_IDS], type: 'subs' })) ?? [];
  } catch {
    subs = [];
  }
  const byId = new Map<string, ProductOrSubscription>();
  for (const item of [...lifetime, ...subs]) {
    if (item?.id) byId.set(item.id, item);
  }
  const offer: Offer = {};
  for (const id of ALL_PRODUCT_IDS) {
    const item = byId.get(id);
    if (!item) continue;
    const kind = PLAN_KIND[id];
    const daysFromOffer = kind === 'lifetime' ? null : freeTrialDays(item as ProductLike);
    const days = daysFromOffer && (await introEligible(iap, item)) ? daysFromOffer : null;
    offer[kind] = {
      id,
      kind,
      price: displayPriceOf(item),
      product: item,
      trialDays: days,
    };
  }
  return offer;
}

/** `'unavailable'` when the store cannot be reached or no plan has a live display price. A product missing `displayPrice` is treated as unavailable. */
export async function loadOfferStatus(offer?: Offer): Promise<OfferStatus> {
  try {
    if (offer) return offerHasPricedPlan(offer) ? 'ok' : 'unavailable';
    if (Platform.OS === 'web') return 'unavailable';
    const iap = await loadIap();
    if (!iap) return 'unavailable';
    const loaded = await loadOffer();
    return offerHasPricedPlan(loaded) ? 'ok' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Returns true when the purchase made the user a Pro member. User cancellation returns false. */
export async function buy(id: ProductId): Promise<boolean> {
  if (!connected) return false;
  const iap = await loadIap();
  if (!iap) return false;
  try {
    if (id === PRODUCT_IDS.lifetime) {
      await iap.requestPurchase({
        request: { apple: { sku: id }, google: { skus: [id] } },
        type: 'in-app',
      });
    } else {
      const offer = await loadOffer();
      const item = Object.values(offer).find((p) => p?.id === id)?.product;
      const offerToken = item ? offerTokenFor(item) : undefined;
      await iap.requestPurchase({
        request: {
          apple: { sku: id },
          google: {
            skus: [id],
            subscriptionOffers: offerToken ? [{ sku: id, offerToken }] : [],
          },
        },
        type: 'subs',
      });
    }
    return await refreshOwnership();
  } catch (err) {
    if (isCancel(err)) return false;
    throw err;
  }
}

export type RestoreResult = 'restored' | 'nothing' | 'unavailable';

export async function restore(): Promise<RestoreResult> {
  try {
    if (Platform.OS === 'web') return 'unavailable';
    if (!connected) {
      await initPurchases();
    }
    if (!connected) return 'unavailable';
    const iap = await loadIap();
    if (!iap) return 'unavailable';
    await iap.restorePurchases();
    const owned = await refreshOwnership();
    return owned ? 'restored' : 'nothing';
  } catch {
    return 'unavailable';
  }
}

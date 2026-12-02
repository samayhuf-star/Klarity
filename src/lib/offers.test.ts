import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PRODUCT_IDS, FALLBACK_PRICE, PRODUCT_IDS, SUBSCRIPTION_IDS, TRIAL_DAYS } from './config.ts';
import { formatPlanLine, freeTrialDays } from './introOffer.ts';
import { pickOneSignalAppId, resolveOneSignalAppId } from './oneSignalAppId.ts';

test('four Klarity Pro plans use the catalog fallback prices', () => {
  assert.equal(TRIAL_DAYS, 7);
  assert.equal(FALLBACK_PRICE.weekly, '$2.99');
  assert.equal(FALLBACK_PRICE.monthly, '$5.99');
  assert.equal(FALLBACK_PRICE.yearly, '$29.99');
  assert.equal(FALLBACK_PRICE.lifetime, '$39.99');
  assert.deepEqual(ALL_PRODUCT_IDS, [
    PRODUCT_IDS.weekly,
    PRODUCT_IDS.monthly,
    PRODUCT_IDS.yearly,
    PRODUCT_IDS.lifetime,
  ]);
  assert.deepEqual(SUBSCRIPTION_IDS, [PRODUCT_IDS.weekly, PRODUCT_IDS.monthly, PRODUCT_IDS.yearly]);
  assert.equal(PRODUCT_IDS.weekly, 'com.samayhuf.klarity.weekly');
});

test('plan cards state a 7-day trial for subscriptions and none for lifetime', () => {
  assert.equal(
    formatPlanLine({ kind: 'weekly', price: FALLBACK_PRICE.weekly, trialDays: TRIAL_DAYS }),
    '7 days free, then $2.99/week, cancel anytime',
  );
  assert.equal(
    formatPlanLine({ kind: 'monthly', price: FALLBACK_PRICE.monthly, trialDays: TRIAL_DAYS }),
    '7 days free, then $5.99/month, cancel anytime',
  );
  assert.equal(
    formatPlanLine({ kind: 'yearly', price: FALLBACK_PRICE.yearly, trialDays: TRIAL_DAYS }),
    '7 days free, then $29.99/year, cancel anytime',
  );
  assert.equal(
    formatPlanLine({ kind: 'lifetime', price: FALLBACK_PRICE.lifetime, trialDays: TRIAL_DAYS }),
    '$39.99 one-time purchase. Yours forever, no trial, no renewal.',
  );
  assert.equal(
    formatPlanLine({ kind: 'monthly', price: '$5.99', trialDays: null }),
    '$5.99/month, cancel anytime',
  );
});

test('store intro offers of 7 days or 1 week count as a 7-day trial', () => {
  assert.equal(
    freeTrialDays({
      subscriptionOffers: [{ type: 'introductory', paymentMode: 'free-trial', period: { unit: 'day', value: 7 }, periodCount: 1 }],
    }),
    7,
  );
  assert.equal(
    freeTrialDays({
      introductoryPricePaymentModeIOS: 'free-trial',
      introductoryPriceSubscriptionPeriodIOS: 'week',
      introductoryPriceNumberOfPeriodsIOS: '1',
    }),
    7,
  );
  assert.equal(freeTrialDays({ introductoryPricePaymentModeIOS: 'pay-as-you-go' }), null);
});

const ONESIGNAL_APP_ID = '10965344-0a21-4522-8c0e-78cf9361bf5d';

test('Klarity OneSignal App ID is set in app config and the production EAS env', () => {
  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
  assert.equal(app.expo.extra.oneSignalAppId, ONESIGNAL_APP_ID);
  assert.equal(eas.build.production.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, ONESIGNAL_APP_ID);
  assert.equal(resolveOneSignalAppId(ONESIGNAL_APP_ID), ONESIGNAL_APP_ID);
  assert.equal(pickOneSignalAppId(undefined, app.expo.extra.oneSignalAppId), ONESIGNAL_APP_ID);
});

test('OneSignal App ID no-ops when missing or PENDING', () => {
  assert.equal(resolveOneSignalAppId(undefined), null);
  assert.equal(resolveOneSignalAppId('  '), null);
  assert.equal(resolveOneSignalAppId('PENDING'), null);
  assert.equal(resolveOneSignalAppId(' pending '), null);
  assert.equal(resolveOneSignalAppId('  abc-123  '), 'abc-123');
  assert.equal(pickOneSignalAppId(undefined, undefined), null);
  assert.equal(pickOneSignalAppId('', 'PENDING'), null);
  assert.equal(pickOneSignalAppId('PENDING', 'real-from-config'), null);
  assert.equal(pickOneSignalAppId('  from-env  ', 'from-config'), 'from-env');
  assert.equal(pickOneSignalAppId(undefined, ' from-config '), 'from-config');
});

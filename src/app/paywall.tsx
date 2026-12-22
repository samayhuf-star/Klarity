import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, C, Card, H1, P, Screen } from '@/components/ui';
import { CONFIG, PRODUCT_IDS, type PlanKind } from '@/lib/config';
import { formatPlanLine } from '@/lib/introOffer';
import { buy, loadOffer, loadOfferStatus, restore, usePlus, type Offer } from '@/lib/purchases';

const PLANS: PlanKind[] = ['yearly', 'monthly', 'weekly', 'lifetime'];
const TITLE: Record<PlanKind, string> = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly', lifetime: 'Lifetime' };

type PaywallPhase = 'loading' | 'ready' | 'unavailable';

const STORE_UNAVAILABLE = "Couldn't reach the App Store… Check your internet connection and try again.";

function priced(offer: Offer, kind: PlanKind): boolean {
  return !!offer[kind]?.price?.trim();
}

function pricedPlans(offer: Offer): PlanKind[] {
  return PLANS.filter((k) => priced(offer, k));
}

/** Store display price and intro-offer eligibility only. Never a hardcoded fallback. */
function planLine(kind: PlanKind, offer: Offer, phase: PaywallPhase): string {
  if (phase === 'loading') return 'Loading price…';
  const plan = offer[kind];
  const live = plan?.price?.trim();
  if (!live) return 'Unavailable right now';
  const trialDays = kind === 'lifetime' ? null : plan?.trialDays ?? null;
  return formatPlanLine({ kind, price: live, trialDays });
}

function renewalCopy(pick: PlanKind, offer: Offer, phase: PaywallPhase): string {
  const trialDays = phase === 'ready' && pick !== 'lifetime' ? offer[pick]?.trialDays ?? null : null;
  const charge = trialDays
    ? `Payment is charged to your Apple ID when you confirm, or when the ${trialDays}-day free trial ends.`
    : 'Payment is charged to your Apple ID when you confirm.';
  return `${charge} Weekly, monthly, and yearly subscriptions renew automatically at the same price unless cancelled at least 24 hours before the end of the current period. Manage or cancel anytime in your Apple ID settings. Lifetime is a single payment.`;
}

export default function Paywall() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const insets = useSafeAreaInsets();
  const plus = usePlus();
  const [offer, setOffer] = useState<Offer>({});
  const [phase, setPhase] = useState<PaywallPhase>('loading');
  const [pick, setPick] = useState<PlanKind>('yearly');
  const [busy, setBusy] = useState(false);

  const loadPrices = useCallback(async () => {
    setPhase('loading');
    try {
      const next = await loadOffer();
      setOffer(next);
      const status = await loadOfferStatus(next);
      const available = pricedPlans(next);
      if (status === 'unavailable' || available.length === 0) {
        setPhase('unavailable');
        return;
      }
      setPhase('ready');
      setPick((current) => (priced(next, current) ? current : available[0]));
    } catch {
      setOffer({});
      setPhase('unavailable');
    }
  }, []);

  useEffect(() => {
    void loadPrices();
  }, [loadPrices]);

  const close = () => {
    if (from === 'onboarding') router.replace('/setup');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  useEffect(() => {
    if (plus) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plus]);

  const purchase = async () => {
    if (phase !== 'ready') {
      await loadPrices();
      return;
    }
    const plan = offer[pick];
    if (!plan?.price?.trim()) {
      Alert.alert('App Store unavailable', "Prices couldn't be loaded. Check your connection and try again.");
      return;
    }
    setBusy(true);
    try {
      await buy(PRODUCT_IDS[pick]);
    } catch {
      Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async () => {
    setBusy(true);
    try {
      const result = await restore();
      if (result === 'unavailable') {
        Alert.alert("Couldn't reach the App Store", STORE_UNAVAILABLE);
      } else {
        Alert.alert(
          result === 'restored' ? 'Restored' : 'Nothing to restore',
          result === 'restored' ? 'Klarity Pro is active.' : 'No Klarity Pro purchase was found for this Apple ID.',
        );
      }
    } catch {
      Alert.alert("Couldn't reach the App Store", STORE_UNAVAILABLE);
    } finally {
      setBusy(false);
    }
  };

  const available = pricedPlans(offer);
  const partial = phase === 'ready' && available.length < PLANS.length;
  const sel = offer[pick];
  const trialDays = pick === 'lifetime' ? null : sel?.trialDays ?? null;
  const selectedPriced = priced(offer, pick);
  const cta =
    phase === 'unavailable' || (phase === 'ready' && !selectedPriced)
      ? 'Retry loading prices'
      : pick === 'lifetime'
        ? 'Unlock Pro forever'
        : trialDays
          ? `Start ${trialDays}-day free trial`
          : 'Subscribe';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} testID="paywall-screen">
      <Pressable
        testID="paywall-close"
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={close}
        hitSlop={12}
        style={{ position: 'absolute', top: insets.top + 8, right: 16, zIndex: 2, width: 40, height: 40, borderRadius: 20, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: C.fg, fontSize: 20 }}>✕</Text>
      </Pressable>
      <Screen>
        <H1>Klarity Pro</H1>
        <P dim>The pause stays free for up to 3 apps. Pro adds more room to build calmer habits.</P>
        <Card style={{ marginTop: 14 }}>
          <P>• Pause as many apps as you like, plus any app by URL scheme</P>
          <P>• Scheduled focus blocks and Strict mode</P>
          <P>• 30-day insights history</P>
        </Card>

        {PLANS.map((k) => {
          const disabled = phase !== 'ready' || !priced(offer, k);
          return (
            <Pressable
              key={k}
              testID={`paywall-plan-${k}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: pick === k, disabled }}
              accessibilityLabel={`${TITLE[k]}. ${planLine(k, offer, phase)}`}
              disabled={disabled}
              onPress={() => setPick(k)}
              style={{
                backgroundColor: C.card,
                borderWidth: 2,
                borderColor: pick === k ? C.acc : C.line,
                borderRadius: 14,
                padding: 14,
                marginBottom: 10,
                opacity: disabled && phase === 'ready' ? 0.45 : 1,
              }}
            >
              <Text style={{ color: C.fg, fontSize: 17, fontWeight: '600' }}>{TITLE[k]}</Text>
              <Text style={{ color: C.mut, fontSize: 15, marginTop: 4 }}>{planLine(k, offer, phase)}</Text>
            </Pressable>
          );
        })}

        {phase === 'loading' ? (
          <View style={{ alignItems: 'center', marginVertical: 14 }}>
            <ActivityIndicator color={C.acc} />
            <P dim style={{ marginTop: 8 }}>Loading prices from the App Store…</P>
          </View>
        ) : null}

        {phase === 'unavailable' ? (
          <View style={{ marginBottom: 10 }}>
            <P>{"Couldn't reach the App Store"}</P>
            <View style={{ height: 8 }} />
            <Button testID="paywall-retry" label="Retry" kind="ghost" disabled={busy} onPress={() => void loadPrices()} />
          </View>
        ) : null}

        {partial ? (
          <View style={{ marginBottom: 10 }}>
            <Button testID="paywall-retry-partial" label="Retry" kind="ghost" disabled={busy} onPress={() => void loadPrices()} />
          </View>
        ) : null}

        {busy ? (
          <ActivityIndicator color={C.acc} style={{ marginVertical: 14 }} />
        ) : phase === 'loading' ? null : (
          <Button testID="paywall-buy" label={cta} onPress={purchase} />
        )}
        <View style={{ height: 8 }} />
        <Button testID="paywall-restore" label="Restore purchases" kind="ghost" disabled={busy} onPress={doRestore} />

        <P dim style={{ fontSize: 12, lineHeight: 17, marginTop: 14 }}>
          {renewalCopy(pick, offer, phase)}
        </P>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 10 }}>
          <Text testID="paywall-terms" accessibilityRole="link" style={{ color: C.acc, fontSize: 13 }} onPress={() => Linking.openURL(CONFIG.termsUrl).catch(() => {})}>
            Terms of Use
          </Text>
          <Text testID="paywall-privacy" accessibilityRole="link" style={{ color: C.acc, fontSize: 13 }} onPress={() => Linking.openURL(CONFIG.privacyUrl).catch(() => {})}>
            Privacy Policy
          </Text>
        </View>
      </Screen>
    </View>
  );
}

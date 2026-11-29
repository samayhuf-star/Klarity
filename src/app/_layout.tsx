import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '@/lib/store';
import { C } from '@/components/ui';
import { initPurchases } from '@/lib/purchases';
import { applyPushConsent } from '@/lib/push';
import { SHIELD_URL_PREFIX } from '@/lib/screentime';

/** Starts OneSignal in consent-required mode once the saved choice is loaded. */
function PushGate() {
  const { state, ready } = useStore();
  useEffect(() => {
    if (ready) applyPushConsent(state.pushTips);
  }, [ready, state.pushTips]);
  return null;
}

/** The Screen Time shield's "Take a breath" button opens device-activity://; send it to the pause. */
function ShieldLink() {
  const { ready } = useStore();
  const url = Linking.useURL();
  useEffect(() => {
    if (ready && url && url.startsWith(SHIELD_URL_PREFIX)) {
      router.push({ pathname: '/pause/[id]', params: { id: 'shield', src: 'shield' } });
    }
  }, [ready, url]);
  return null;
}

export default function RootLayout() {
  useEffect(() => {
    void initPurchases();
  }, []);
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <PushGate />
        <ShieldLink />
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="pause/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        </Stack>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

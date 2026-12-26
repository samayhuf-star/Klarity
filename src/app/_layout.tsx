import { useEffect, useRef } from 'react';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider } from '@/lib/store';
import { C } from '@/components/ui';
import { initOneSignal } from '@/lib/onesignal';
import { initPurchases } from '@/lib/purchases';
import { BannerSlot, initAds, maybeShowInterstitial } from '@/lib/ads';

export default function RootLayout() {
  const pathname = usePathname();
  const prevPath = useRef(pathname);
  useEffect(() => {
    void initAds();
    void initPurchases();
    void initOneSignal();
  }, []);

  // Natural pause: leaving a screen. Capped inside maybeShowInterstitial (every 3rd change, 2 min gap).
  useEffect(() => {
    if (prevPath.current !== pathname) {
      prevPath.current = pathname;
      maybeShowInterstitial();
    }
  }, [pathname]);

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="pause/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        </Stack>
        <BannerSlot />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

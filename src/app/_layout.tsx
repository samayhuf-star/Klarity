import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider } from '@/lib/store';
import { C } from '@/components/ui';
import { AppErrorBoundary } from '@/components/ErrorBoundary';
import { initOneSignal } from '@/lib/onesignal';
import { initPurchases } from '@/lib/purchases';

export { ErrorBoundary } from '@/components/ErrorBoundary';

export default function RootLayout() {
  useEffect(() => {
    void initPurchases();
    void initOneSignal();
  }, []);
  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <StoreProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="pause/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
          </Stack>
        </StoreProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

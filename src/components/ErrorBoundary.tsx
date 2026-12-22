import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { C } from '@/components/ui';

export function ErrorFallback({ retry }: { error?: Error; retry: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text accessibilityRole="header" style={{ color: C.fg, fontSize: 22, fontWeight: '700', marginBottom: 8, textAlign: 'center' }}>
        Something went wrong
      </Text>
      <Text style={{ color: C.mut, fontSize: 16, lineHeight: 22, textAlign: 'center', marginBottom: 20 }}>
        Klarity hit an unexpected error. Your rules are still on this iPhone.
      </Text>
      <Pressable
        testID="error-try-again"
        accessibilityRole="button"
        accessibilityLabel="Try again"
        onPress={retry}
        style={{ backgroundColor: C.acc, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 20, minHeight: 48, justifyContent: 'center' }}
      >
        <Text style={{ color: '#08201A', fontSize: 16, fontWeight: '600' }}>Try again</Text>
      </Pressable>
    </View>
  );
}

type BoundaryState = { error: Error | null };

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  retry = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} retry={this.retry} />;
    }
    return this.props.children;
  }
}

/** Expo Router route-level boundary. Export this from a layout or screen. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback error={error} retry={() => void retry()} />;
}

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// "Midnight wellness" design system (REBUILD_PLAN.md section 4).
export const C = {
  bg: '#070C0B',
  elevated: '#101817',
  card: '#16201E',
  line: '#2A3B36',
  fg: '#F2F6F4',
  mut: '#8FA39C',
  acc: '#6EE0C4',
  accText: '#06241C',
  accDim: '#1C3A33',
  sage: '#3E7A6C',
  warn: '#E8B15A',
  gold: '#E8C47C',
  bad: '#E8765F',
};

export function Screen({ children, scroll = true, pad = true }: { children: React.ReactNode; scroll?: boolean; pad?: boolean }) {
  const insets = useSafeAreaInsets();
  const inner = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: pad ? 20 : 0 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.bg }, inner]}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={inner} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export const H1 = ({ children }: { children: React.ReactNode }) => (
  <Text accessibilityRole="header" style={s.h1}>{children}</Text>
);
export const H2 = ({ children }: { children: React.ReactNode }) => (
  <Text accessibilityRole="header" style={s.h2}>{children}</Text>
);
export const P = ({ children, dim, style }: { children: React.ReactNode; dim?: boolean; style?: object }) => (
  <Text style={[s.p, dim && { color: C.mut }, style]}>{children}</Text>
);

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  label, onPress, kind = 'primary', disabled, hint, testID,
}: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; hint?: string; testID?: string }) {
  const bg = kind === 'primary' ? C.acc : kind === 'danger' ? C.bad : 'transparent';
  const color = kind === 'ghost' ? C.fg : C.accText;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: kind === 'ghost' ? C.line : bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={[s.btnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, disabled, testID }: { label: string; on: boolean; onPress: () => void; disabled?: boolean; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled: !!disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[s.chip, on && { backgroundColor: C.accDim, borderColor: C.acc }, disabled && { opacity: 0.4 }]}
    >
      <Text style={{ color: on ? C.fg : C.mut, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Stepper({
  label, value, min, max, step = 1, onChange, fmt, disabled,
}: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string; disabled?: boolean }) {
  const dec = () => onChange(Math.max(min, value - step));
  const inc = () => onChange(Math.min(max, value + step));
  return (
    <View style={s.stepper}>
      <Text style={[s.p, { flex: 1 }]}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} disabled={disabled} onPress={dec} style={[s.sq, disabled && { opacity: 0.4 }]}>
        <Text style={s.sqText}>−</Text>
      </Pressable>
      <Text accessibilityLabel={`${label} ${fmt ? fmt(value) : value}`} style={[s.p, { minWidth: 64, textAlign: 'center' }]}>{fmt ? fmt(value) : value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} disabled={disabled} onPress={inc} style={[s.sq, disabled && { opacity: 0.4 }]}>
        <Text style={s.sqText}>+</Text>
      </Pressable>
    </View>
  );
}

export function Bar({ value, max, color = C.acc }: { value: number; max: number; color?: string }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max, now: value }} style={{ height: 8, backgroundColor: C.line, borderRadius: 4, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: 8, backgroundColor: color }} />
    </View>
  );
}

/** Large single-choice / multi-choice option row used by onboarding questions. */
export function Choice({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.choice, on && { borderColor: C.acc, backgroundColor: C.accDim }, pressed && { opacity: 0.85 }]}
    >
      <Text style={{ color: C.fg, fontSize: 17, flex: 1 }}>{label}</Text>
      <View style={[s.dot, on && { backgroundColor: C.acc, borderColor: C.acc }]} />
    </Pressable>
  );
}

/** Onboarding progress dots. */
export function Dots({ n, at }: { n: number; at: number }) {
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: n, now: at + 1 }} style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: 18 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: i === at ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i <= at ? C.acc : C.line }} />
      ))}
    </View>
  );
}

/** Signature mint ring with a big number inside (Today progress, welcome motif). */
export function Ring({ size = 168, value, label, warn }: { size?: number; value: string; label?: string; warn?: boolean }) {
  const col = warn ? C.warn : C.acc;
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size }}>
      <View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 10, borderColor: C.accDim }} />
      <View style={{ position: 'absolute', width: size - 26, height: size - 26, borderRadius: (size - 26) / 2, borderWidth: 2, borderColor: col, opacity: 0.9 }} />
      <Text style={{ color: C.fg, fontSize: size / 4.2, fontWeight: '700' }}>{value}</Text>
      {!!label && <Text style={{ color: C.mut, fontSize: 13, marginTop: 2 }}>{label}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 10, minHeight: 56 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.line },
  h1: { color: C.fg, fontSize: 32, fontWeight: '700', marginBottom: 6, letterSpacing: -0.3 },
  h2: { color: C.fg, fontSize: 19, fontWeight: '600', marginTop: 20, marginBottom: 8 },
  p: { color: C.fg, fontSize: 16, lineHeight: 22 },
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 22, padding: 16, marginBottom: 12 },
  btn: { borderWidth: 1, borderRadius: 28, paddingVertical: 15, paddingHorizontal: 18, alignItems: 'center', minHeight: 52, justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600' },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 99, paddingVertical: 8, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  sq: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' },
  sqText: { color: C.fg, fontSize: 22 },
});
